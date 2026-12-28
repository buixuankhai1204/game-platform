import {
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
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
import {
  FENCE_HEIGHT,
  FENCE_POST_WIDTH,
  FULL_PIXEL_RATIO,
  MOST_HENS,
  YARD,
} from '../logic/hens/rules';
import type { Hen } from '../logic/hens/flock';
import { drawnHen, followed, HOP, hopHeight, type DrawnHen, type Walker } from '../logic/hens/gait';
import type { Marks } from '../logic/hens/picking';
import type { Spot } from '../logic/hens/steering';
import { createFarmer } from './farmer-model';
import { createHenFlock } from './hen-model';

export interface View {
  resize(): void;
  animate(frame: (milliseconds: number) => void): void;
  draw(farmer: Spot, hens: readonly Hen[], marks: Marks): void;
  hop(id: number): void;
  step(seconds: number): void;
  reset(): void;
  lift(id: number): number;
  side(): ViewSide;
  toScreen(point: Point3): { x: number; y: number };
  toGround(pixel: { x: number; y: number }): Spot | null;
}

export const HEN_MIDDLE_HEIGHT = 0.36;

const POSTS_APART = 1.2;
const RAIL = { thickness: 0.06, depth: 0.1, heights: [0.35, 0.8] };
const RING_HEIGHT = 0.02;

function ground(width: number, length: number, color: number, y: number): Mesh {
  const mesh = new Mesh(new PlaneGeometry(width, length), new MeshLambertMaterial({ color }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function fence(): InstancedMesh {
  const x = YARD.width / 2;
  const z = YARD.length / 2;
  const sides = [
    { from: [-x, -z], to: [x, -z] },
    { from: [x, -z], to: [x, z] },
    { from: [x, z], to: [-x, z] },
    { from: [-x, z], to: [-x, -z] },
  ] as const;
  const parts: Object3D[] = [];
  const part = (px: number, py: number, pz: number, sx: number, sy: number, sz: number) => {
    const box = new Object3D();
    box.position.set(px, py, pz);
    box.scale.set(sx, sy, sz);
    box.updateMatrix();
    parts.push(box);
  };

  for (const { from, to } of sides) {
    const dx = to[0] - from[0];
    const dz = to[1] - from[1];
    const length = Math.hypot(dx, dz);
    const posts = Math.ceil(length / POSTS_APART);
    for (let i = 0; i < posts; i++) {
      const along = i / posts;
      part(
        from[0] + dx * along,
        FENCE_HEIGHT / 2,
        from[1] + dz * along,
        FENCE_POST_WIDTH,
        FENCE_HEIGHT,
        FENCE_POST_WIDTH,
      );
    }
    for (const height of RAIL.heights) {
      part(
        from[0] + dx / 2,
        FENCE_HEIGHT * height,
        from[1] + dz / 2,
        dx === 0 ? RAIL.thickness : length,
        RAIL.depth,
        dz === 0 ? RAIL.thickness : length,
      );
    }
  }

  const mesh = new InstancedMesh(
    new BoxGeometry(),
    new MeshLambertMaterial({ color: 0x8a5a33 }),
    parts.length,
  );
  parts.forEach((box, i) => mesh.setMatrixAt(i, box.matrix));
  return mesh;
}

function ring(inner: number, outer: number, color: number) {
  const mesh = new InstancedMesh(
    new RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color }),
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

export function createView(container: HTMLElement): View | null {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context });
  container.append(canvas);

  const scene = new Scene();
  scene.background = new Color(0x9fd0f0);
  const sun = new DirectionalLight(0xfff2d8, 2);
  sun.position.set(4, 10, 6);
  scene.add(
    new HemisphereLight(0xdcefff, 0x6b7a45, 1.6),
    sun,
    ground(200, 200, 0x55803a, -0.02),
    ground(YARD.width, YARD.length, 0xa8b95c, 0),
    fence(),
  );
  const hens = createHenFlock();
  const farmer = createFarmer();
  const white = ring(0.46, 0.56, 0xffffff);
  const red = ring(0.4, 0.64, 0xd81e1e);
  const yellow = ring(0.46, 0.56, 0xffd21f);
  scene.add(hens.object, farmer.object, white.mesh, red.mesh, yellow.mesh);
  const hops = new Map<number, number>();
  const lift = (id: number) => hopHeight(hops.get(id));
  let drawn = new Map<number, DrawnHen>();
  let walker: Walker | undefined;
  let flockDrawn: readonly Hen[] = [];
  let unseen = 0;
  const raycaster = new Raycaster();
  const floor = new Plane(new Vector3(0, 1, 0), 0);

  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, 1, 0.5, 500);
  let side: ViewSide = 'short';

  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = container;
      if (width === 0 || height === 0) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, FULL_PIXEL_RATIO));
      renderer.setSize(width, height, false);
      const framing = frame(width, height, keptClear(width, height));
      side = framing.side;
      camera.aspect = width / height;
      camera.position.copy(framing.position);
      camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (walker?.walked === 0) walker = undefined;
    },
    animate: (frame) => renderer.setAnimationLoop(frame),
    draw(at, flock, marks) {
      const facing = side === 'short' ? 0 : Math.PI / 2;
      walker = followed(walker ?? { ...at, heading: facing, walked: 0, effort: 0 }, at, unseen);
      if (flock !== flockDrawn) {
        drawn = new Map(flock.map((hen) => [hen.id, drawnHen(drawn.get(hen.id), hen, unseen)]));
      }
      flockDrawn = flock;
      unseen = 0;
      farmer.show(walker);
      hens.show(flock.map(({ id }) => ({ ...drawn.get(id)!, sincePick: hops.get(id) })));
      white.show(flock, [marks.white]);
      red.show(flock, [marks.red]);
      yellow.show(flock, marks.yellow);
      renderer.render(scene, camera);
    },
    hop: (id) => hops.set(id, 0),
    step(seconds) {
      unseen += seconds;
      for (const [id, time] of hops) {
        if (time + seconds < HOP.seconds) hops.set(id, time + seconds);
        else hops.delete(id);
      }
    },
    reset() {
      hops.clear();
      walker = undefined;
      drawn.clear();
      flockDrawn = [];
    },
    lift,
    side: () => side,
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
