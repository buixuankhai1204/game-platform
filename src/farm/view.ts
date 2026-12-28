import {
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { CAMERA_FOV_DEGREES, frame, type Point3, type ViewSide } from '../logic/hens/framing';
import {
  FENCE_HEIGHT,
  FENCE_POST_WIDTH,
  FULL_PIXEL_RATIO,
  HUD_BAR_PX,
  YARD,
} from '../logic/hens/rules';

export interface View {
  resize(): void;
  draw(): void;
  side(): ViewSide;
  toScreen(point: Point3): { x: number; y: number };
}

const POSTS_APART = 1.2;
const RAIL = { thickness: 0.06, depth: 0.1, heights: [0.35, 0.8] };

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

  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, 1, 0.5, 500);
  let side: ViewSide = 'short';

  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = container;
      if (width === 0 || height === 0) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, FULL_PIXEL_RATIO));
      renderer.setSize(width, height, false);
      const framing = frame(width, height, HUD_BAR_PX);
      side = framing.side;
      camera.aspect = width / height;
      camera.position.copy(framing.position);
      camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    draw: () => renderer.render(scene, camera),
    side: () => side,
    toScreen(point) {
      const projected = new Vector3(point.x, point.y, point.z).project(camera);
      return {
        x: ((projected.x + 1) / 2) * container.clientWidth,
        y: ((1 - projected.y) / 2) * container.clientHeight,
      };
    },
  };
}
