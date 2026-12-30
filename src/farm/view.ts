import {
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  CAMERA_FOV_DEGREES,
  frame,
  keptClear,
  type Point3,
  type ViewSide,
} from '../logic/hens/framing';
import { MOST_HENS } from '../logic/hens/rules';
import type { Light } from '../logic/hens/daylight';
import type { FlockHen, Hen } from '../logic/hens/flock';
import { drawnHen, followed, HOP, hopHeight, type DrawnHen, type Walker } from '../logic/hens/gait';
import type { Marks } from '../logic/hens/picking';
import type { Spot } from '../logic/hens/steering';
import { startledByStone, type Surprise } from '../logic/hens/surprises';
import { createFarmer } from './farmer-model';
import { createFeathers, FLOATING_FEATHERS, STARTLED_FEATHERS } from './feathers';
import { createHenFlock } from './hen-model';
import { createNature } from './nature';
import { createScenery, type Picture } from './scenery';
import { createSpots } from './spots';
import { createSurprises } from './surprises';
import type { Wind } from './sway';

export interface View {
  load(progress: (share: number) => void): Promise<void>;
  resize(): void;
  picture(picture: Picture): void;
  light(light: Light): void;
  lit(): Light;
  animate(frame: (milliseconds: number) => void): void;
  draw(
    farmer: Spot,
    hens: readonly FlockHen[],
    marks: Marks,
    surprise: Surprise | null,
    wind: Wind,
  ): void;
  waitUntilDrawn(): void;
  hop(id: number): void;
  step(seconds: number): void;
  reset(): void;
  lift(id: number): number;
  feathers(): number;
  side(): ViewSide;
  shadows(): boolean;
  toScreen(point: Point3): { x: number; y: number };
  toGround(pixel: { x: number; y: number }): Spot | null;
}

export const HEN_MIDDLE_HEIGHT = 0.36;

const RING_HEIGHT = 0.02;

function ring(inner: number, outer: number, color: number) {
  const mesh = new InstancedMesh(
    new RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color, toneMapped: false }),
    MOST_HENS,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  const place = new Object3D();
  return {
    mesh,
    show(hens: readonly Hen[], ids: readonly (number | null)[]) {
      const under = hens.filter((hen) => ids.includes(hen.id));
      mesh.count = under.length;
      under.forEach(({ x, z }, i) => {
        place.position.set(x, RING_HEIGHT, z);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createView(container: HTMLElement, first: Picture): View | null {
  const canvas = document.createElement('canvas');
  let picture = first;
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context });
  container.append(canvas);

  const scene = new Scene();
  const scenery = createScenery(renderer, scene);
  const hens = createHenFlock();
  const farmer = createFarmer();
  const feathers = createFeathers();
  const spots = createSpots();
  const surprises = createSurprises();
  const nature = createNature();
  const white = ring(0.46, 0.56, 0xffffff);
  const red = ring(0.4, 0.64, 0xd81e1e);
  const yellow = ring(0.46, 0.56, 0xffd21f);
  const rings = [white.mesh, red.mesh, yellow.mesh];
  scene.add(
    spots.mesh,
    hens.object,
    farmer.object,
    ...rings,
    feathers.mesh,
    surprises.object,
    nature.object,
  );
  scenery.shadowed(hens.object, farmer.object);
  const hops = new Map<number, number>();
  const lift = (id: number) => hopHeight(hops.get(id));
  let drawn = new Map<number, DrawnHen>();
  let walker: Walker | undefined;
  let flockDrawn: readonly FlockHen[] = [];
  let unseen = 0;
  const raycaster = new Raycaster();
  const floor = new Plane(new Vector3(0, 1, 0), 0);

  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, 1, 0.5, 500);
  let side: ViewSide = 'short';
  let lit: Light;

  function dressed(next: Picture) {
    scenery.picture(next);
    nature.picture(next);
    spots.mesh.visible = next === 'lighter';
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    dressed(picture);
    renderer.setSize(width, height, false);
    const framing = frame(width, height, keptClear(width, height));
    side = framing.side;
    camera.aspect = width / height;
    camera.position.copy(framing.position);
    camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (walker?.walked === 0) walker = undefined;
  }

  function prepareLighter() {
    dressed('lighter');
    renderer.render(scene, camera);
    dressed(picture);
    renderer.render(scene, camera);
  }

  return {
    load: (progress) => scenery.load(progress),
    resize,
    picture(next) {
      picture = next;
      resize();
    },
    light(light) {
      lit = light;
      scenery.light(light);
      farmer.light(light);
    },
    lit: () => lit,
    animate: (frame) => renderer.setAnimationLoop(frame),
    draw(at, flock, marks, surprise, wind) {
      const facing = side === 'short' ? 0 : Math.PI / 2;
      walker = followed(walker ?? { ...at, heading: facing, walked: 0, effort: 0 }, at, unseen);
      if (flock !== flockDrawn) {
        drawn = new Map(flock.map((hen) => [hen.id, drawnHen(drawn.get(hen.id), hen, unseen)]));
      }
      for (const hen of startledByStone(flockDrawn, flock, surprise)) {
        feathers.burst(hen, STARTLED_FEATHERS, FLOATING_FEATHERS);
      }
      flockDrawn = flock;
      unseen = 0;
      farmer.show(walker);
      const looks = flock.map(({ id }) => ({ ...drawn.get(id)!, sincePick: hops.get(id) }));
      hens.show(looks);
      spots.show(looks, walker);
      white.show(flock, [marks.white]);
      red.show(flock, [marks.red]);
      yellow.show(flock, marks.yellow);
      surprises.show(surprise, picture);
      nature.blow(wind);
      renderer.render(scene, camera);
    },
    waitUntilDrawn() {
      surprises.warm(() => {
        if (picture === 'full') prepareLighter();
        else renderer.render(scene, camera);
      });
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, new Uint8Array(4));
    },
    hop(id) {
      hops.set(id, 0);
      const hen = flockDrawn.find((one) => one.id === id);
      if (hen) feathers.burst(hen);
    },
    step(seconds) {
      unseen += seconds;
      feathers.step(seconds);
      for (const [id, time] of hops) {
        if (time + seconds < HOP.seconds) hops.set(id, time + seconds);
        else hops.delete(id);
      }
    },
    reset() {
      hops.clear();
      feathers.clear();
      walker = undefined;
      drawn.clear();
      flockDrawn = [];
    },
    lift,
    feathers: () => feathers.mesh.count,
    side: () => side,
    shadows: () => scenery.shadows(),
    toScreen(point) {
      const projected = new Vector3(point.x, point.y, point.z).project(camera);
      return {
        x: ((projected.x + 1) / 2) * container.clientWidth,
        y: ((1 - projected.y) / 2) * container.clientHeight,
      };
    },
    toGround({ x, y }) {
      const { clientWidth: width, clientHeight: height } = container;
      raycaster.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = raycaster.ray.intersectPlane(floor, new Vector3());
      return hit && { x: hit.x, z: hit.z };
    },
  };
}
