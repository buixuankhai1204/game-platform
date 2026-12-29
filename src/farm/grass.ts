import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import type { Plant } from '../logic/hens/planting';
import type { Planting } from './nature';
import { bending, rootedEach, type Sway } from './sway';

const BLADES = 4;
const BLADE_WIDTH = 0.8;
const FOOT = new Color(0x4c6426);
const TIP = new Color(0xa6b85c);
const LIGHTER_SHARE = 0.5;
const TURN = 2.4;

const LEVELS = [
  { up: 0, out: 0.12, width: 1 },
  { up: 0.55, out: 0.4, width: 0.75 },
  { up: 1, out: 0.95, width: 0 },
];

function tuftGeometry(): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let blade = 0; blade < BLADES; blade++) {
    const angle = (blade / BLADES) * 2 * Math.PI;
    const height = 1 - 0.12 * (blade % 3);
    const first = positions.length / 3;
    for (const { up, out, width } of LEVELS) {
      const color = FOOT.clone().lerp(TIP, up).toArray();
      for (const side of [-1, 1]) {
        const half = (side * width * BLADE_WIDTH) / 2;
        positions.push(
          Math.cos(angle) * out - Math.sin(angle) * half,
          up * height,
          Math.sin(angle) * out + Math.cos(angle) * half,
        );
        colors.push(...color);
      }
    }
    for (const [a, b, c] of [
      [0, 1, 2],
      [1, 3, 2],
      [2, 3, 4],
    ] as const) {
      indices.push(first + a, first + b, first + c, first + a, first + c, first + b);
    }
  }
  const upwards = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(upwards, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return bending(geometry, 1, (share) => ({ lean: share ** 1.5, flutter: share }));
}

function tufts(plants: readonly Plant[], material: MeshLambertMaterial): InstancedMesh {
  const mesh = new InstancedMesh(rootedEach(tuftGeometry(), plants), material, plants.length);
  const place = new Object3D();
  plants.forEach(({ x, z, height, radius }, i) => {
    place.position.set(x, 0, z);
    place.rotation.y = i * TURN;
    place.scale.set(radius, height, radius);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function createGrass(
  outside: readonly Plant[],
  inside: readonly Plant[],
  sway: Sway,
): Planting {
  const material = sway.look(new MeshLambertMaterial({ vertexColors: true }));
  const patches = [outside, inside].map((plants) => ({ plants, mesh: tufts(plants, material) }));
  const object = new Group();
  object.add(...patches.map(({ mesh }) => mesh));
  return {
    object,
    picture(picture) {
      const share = picture === 'full' ? 1 : LIGHTER_SHARE;
      for (const { plants, mesh } of patches) mesh.count = Math.ceil(plants.length * share);
    },
  };
}
