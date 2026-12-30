import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import { MOST_HENS } from '../logic/hens/rules';
import type { Spot } from '../logic/hens/steering';

export const FEATHER_SECONDS = 0.55;
export const FLOATING_SECONDS = { least: 2.4, most: 3.2 };

export const PICKED_FEATHERS = 18;
export const STARTLED_FEATHERS = 10;
export const FLOATING_FEATHERS = 3;

const FLOATS_EVERY = 3;
const MOST_FEATHERS = PICKED_FEATHERS + MOST_HENS * STARTLED_FEATHERS;
const LENGTH = 0.25;
const WIDTH = 0.09;
const DRAG = 4.5;
const FALL = 1.3;
const FROM_HEIGHT = 0.45;
const FLOAT = { out: 0.35, up: 2.2, sinks: 0.65, sways: 0.12, swaySpeed: 7, lies: 0.02 };
const TINTS = [0xecc07c, 0x82320f, 0xcf9c5a, 0x86481f, 0x5e2a12].map((tint) => new Color(tint));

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
    colors.push(0.8, 0.8, 0.8, 1.15, 1.15, 1.15, 0.8, 0.8, 0.8);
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
  tint: Color;
  floats: boolean;
  lasts: number;
}

interface Burst {
  origin: Spot;
  age: number;
  feathers: Feather[];
}

function thrown(i: number, count: number, floating: number, random: () => number): Feather {
  const angle = ((i + random() * 0.8) / count) * 2 * Math.PI;
  const speed = 2.8 + 2.6 * random();
  const floats = i % FLOATS_EVERY === 0 && i < floating * FLOATS_EVERY;
  const { least, most } = FLOATING_SECONDS;
  return {
    out: { x: Math.cos(angle) * speed, z: Math.sin(angle) * speed },
    up: 2.2 + 3 * random(),
    turn: random() * 2 * Math.PI,
    spin: (random() < 0.5 ? -1 : 1) * (5 + 7 * random()),
    size: 0.75 + 0.5 * random(),
    tint: TINTS[i % TINTS.length]!,
    floats,
    lasts: floats ? least + (most - least) * random() : FEATHER_SECONDS,
  };
}

const travelled = (age: number) => (1 - Math.exp(-DRAG * age)) / DRAG;

function flung(place: Object3D, origin: Spot, { out, up, turn, spin, size }: Feather, age: number) {
  const along = age / FEATHER_SECONDS;
  const went = travelled(age);
  place.position.set(
    origin.x + out.x * went,
    FROM_HEIGHT + up * went - FALL * age * age,
    origin.z + out.z * went,
  );
  place.rotation.set(0.9 * Math.sin(turn + spin * age), turn + spin * age * 0.4, spin * age);
  place.scale.setScalar(size * Math.min(1, 0.4 + along * 6) * Math.min(1, (1 - along) / 0.4));
}

function floated(place: Object3D, origin: Spot, { out, turn, size, lasts }: Feather, age: number) {
  const went = travelled(age);
  const height = FROM_HEIGHT + FLOAT.up * went - FLOAT.sinks * age;
  const airborne = Math.min(Math.max((height - FLOAT.lies) / 0.25, 0), 1);
  const landed = (FROM_HEIGHT + FLOAT.up / DRAG - FLOAT.lies) / FLOAT.sinks;
  const swinging = FLOAT.swaySpeed * Math.min(age, landed);
  const aside = FLOAT.sways * Math.sin(swinging);
  place.position.set(
    origin.x + out.x * FLOAT.out * went + aside * Math.cos(turn),
    Math.max(height, FLOAT.lies),
    origin.z + out.z * FLOAT.out * went - aside * Math.sin(turn),
  );
  place.rotation.set(0, turn, 0.7 * Math.cos(swinging) * airborne);
  const grown = Math.min(1, 0.4 + age * 10) * Math.min(1, (lasts - age) / 0.2);
  place.scale.setScalar(size * grown);
}

export function createFeathers(random: () => number = Math.random) {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const mesh = new InstancedMesh(featherGeometry(), material, MOST_FEATHERS);
  for (let i = 0; i < MOST_FEATHERS; i++) mesh.setColorAt(i, TINTS[i % TINTS.length]!);
  mesh.frustumCulled = false;
  mesh.count = 0;

  const place = new Object3D();
  let bursts: Burst[] = [];

  const show = () => {
    let shown = 0;
    for (const { origin, age, feathers } of bursts) {
      for (const feather of feathers) {
        if (feather.floats) floated(place, origin, feather, age);
        else flung(place, origin, feather, age);
        place.updateMatrix();
        mesh.setMatrixAt(shown, place.matrix);
        mesh.setColorAt(shown, feather.tint);
        shown += 1;
      }
    }
    mesh.count = shown;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };
  const flying = () => bursts.reduce((sum, { feathers }) => sum + feathers.length, 0);

  return {
    mesh,
    burst({ x, z }: Spot, count = PICKED_FEATHERS, floating = 0) {
      const feathers = Array.from({ length: count }, (_, i) => thrown(i, count, floating, random));
      bursts.push({ origin: { x, z }, age: 0, feathers });
      while (flying() > MOST_FEATHERS) bursts.shift();
      show();
    },
    step(seconds: number) {
      if (bursts.length === 0) return;
      bursts = bursts
        .map(({ origin, age, feathers }) => {
          const older = age + seconds;
          return { origin, age: older, feathers: feathers.filter(({ lasts }) => older < lasts) };
        })
        .filter(({ feathers }) => feathers.length > 0);
      show();
    },
    clear() {
      bursts = [];
      mesh.count = 0;
    },
  };
}
