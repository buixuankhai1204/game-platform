import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import type { Spot } from '../logic/hens/steering';

export const FEATHER_SECONDS = 0.55;

const COUNT = 18;
const LENGTH = 0.48;
const WIDTH = 0.2;
const DRAG = 4.5;
const FALL = 1.3;
const FROM_HEIGHT = 0.45;
const TINTS = [0xfff3dc, 0xf0d9b0, 0xd08a4a, 0xffffff, 0xffe2a8];

function featherGeometry(): BufferGeometry {
  const segments = 6;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const along = i / segments;
    const z = (along - 0.5) * LENGTH;
    const half = (WIDTH / 2) * Math.sin(Math.PI * (0.08 + 0.92 * along) ** 0.8);
    const bend = 0.05 * along * along;
    positions.push(-half, bend + half * 0.3, z, 0, bend, z, half, bend + half * 0.3, z);
    colors.push(0.8, 0.8, 0.8, 1.35, 1.35, 1.35, 0.8, 0.8, 0.8);
    if (i === segments) continue;
    for (const side of [0, 1]) {
      const a = i * 3 + side;
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface Feather {
  out: { x: number; z: number };
  up: number;
  turn: number;
  spin: number;
  size: number;
}

function thrown(i: number, random: () => number): Feather {
  const angle = ((i + random() * 0.8) / COUNT) * 2 * Math.PI;
  const speed = 2.8 + 2.6 * random();
  return {
    out: { x: Math.cos(angle) * speed, z: Math.sin(angle) * speed },
    up: 2.2 + 3 * random(),
    turn: random() * 2 * Math.PI,
    spin: (random() < 0.5 ? -1 : 1) * (5 + 7 * random()),
    size: 0.75 + 0.5 * random(),
  };
}

export function createFeathers(random: () => number = Math.random) {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const mesh = new InstancedMesh(featherGeometry(), material, COUNT);
  const tint = new Color();
  for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, tint.set(TINTS[i % TINTS.length]!));
  mesh.frustumCulled = false;
  mesh.count = 0;

  const place = new Object3D();
  let feathers: Feather[] = [];
  let origin: Spot = { x: 0, z: 0 };
  let age = 0;

  const clear = () => {
    feathers = [];
    mesh.count = 0;
  };
  const show = () => {
    const travelled = (1 - Math.exp(-DRAG * age)) / DRAG;
    const along = age / FEATHER_SECONDS;
    const grown = Math.min(1, 0.4 + along * 6) * Math.min(1, (1 - along) / 0.4);
    feathers.forEach(({ out, up, turn, spin, size }, i) => {
      place.position.set(
        origin.x + out.x * travelled,
        FROM_HEIGHT + up * travelled - FALL * age * age,
        origin.z + out.z * travelled,
      );
      place.rotation.set(0.9 * Math.sin(turn + spin * age), turn + spin * age * 0.4, spin * age);
      place.scale.setScalar(size * grown);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.count = feathers.length;
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    mesh,
    burst(at: Spot) {
      origin = { x: at.x, z: at.z };
      age = 0;
      feathers = Array.from({ length: COUNT }, (_, i) => thrown(i, random));
      show();
    },
    step(seconds: number) {
      if (feathers.length === 0) return;
      age += seconds;
      if (age >= FEATHER_SECONDS) clear();
      else show();
    },
    clear,
  };
}
