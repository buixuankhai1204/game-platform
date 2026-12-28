import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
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
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  HEN_LENGTH,
  MOST_HENS,
  YARD,
} from '../logic/hens/rules';
import type { Hen } from '../logic/hens/flock';
import type { Marks } from '../logic/hens/picking';
import type { Spot } from '../logic/hens/steering';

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

export const HEN_MIDDLE_HEIGHT = 0.3;

const POSTS_APART = 1.2;
const RAIL = { thickness: 0.06, depth: 0.1, heights: [0.35, 0.8] };
const HOP = { seconds: 0.5, height: 0.5 };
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

export function createHenDrawing() {
  const body = new SphereGeometry(HEN_LENGTH / 2)
    .scale(0.75, 0.7, 1)
    .translate(0, HEN_MIDDLE_HEIGHT, 0);
  const head = new SphereGeometry(0.14).translate(0, 0.62, 0.3);
  const brown = new MeshLambertMaterial({ color: 0xa0522d });
  const mesh = new InstancedMesh(mergeGeometries([body, head]), brown, MOST_HENS);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const place = new Object3D();
  return {
    mesh,
    show(hens: readonly Hen[], lift: (id: number) => number = () => 0) {
      mesh.count = hens.length;
      hens.forEach(({ id, x, z }, i) => {
        place.position.set(x, lift(id), z);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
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

function farmerShape(): Object3D {
  const body = new Mesh(
    new CapsuleGeometry(0.3, 0.6, 6, 16),
    new MeshLambertMaterial({ color: 0x2f5fb3 }),
  );
  body.position.y = 0.6;
  const hat = new Mesh(
    new ConeGeometry(0.42, 0.3, 16),
    new MeshLambertMaterial({ color: 0xf0d264 }),
  );
  hat.position.y = 1.35;
  return new Object3D().add(body, hat);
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
  const hens = createHenDrawing();
  const farmer = farmerShape();
  const white = ring(0.46, 0.56, 0xffffff);
  const red = ring(0.4, 0.64, 0xd81e1e);
  const yellow = ring(0.46, 0.56, 0xffd21f);
  scene.add(hens.mesh, farmer, white.mesh, red.mesh, yellow.mesh);
  const hops = new Map<number, number>();
  const lift = (id: number) => HOP.height * Math.sin((Math.PI * (hops.get(id) ?? 0)) / HOP.seconds);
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
    },
    animate: (frame) => renderer.setAnimationLoop(frame),
    draw(at, flock, marks) {
      farmer.position.set(at.x, 0, at.z);
      hens.show(flock, lift);
      white.show(flock, [marks.white]);
      red.show(flock, [marks.red]);
      yellow.show(flock, marks.yellow);
      renderer.render(scene, camera);
    },
    hop: (id) => hops.set(id, 0),
    step(seconds) {
      for (const [id, time] of hops) {
        if (time + seconds < HOP.seconds) hops.set(id, time + seconds);
        else hops.delete(id);
      }
    },
    reset: () => hops.clear(),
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
