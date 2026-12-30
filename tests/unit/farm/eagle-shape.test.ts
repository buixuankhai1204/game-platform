import {
  Box3,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Triangle,
  Vector3,
} from 'three';
import { expect, it } from 'vitest';
import { createEagleShape, GLIDING, type EaglePose } from '../../../src/farm/eagle-shape';
import { BIRD_WINGS } from '../../../src/logic/hens/crossings';

const DROPS = { drawn: 1, tail: 0 };
const LANDS = { drawn: -1, tail: 1, feet: 1 };

const { shape, pose } = createEagleShape();
const eagle = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));

function posed(change: Partial<EaglePose> = {}) {
  pose({ ...GLIDING, ...change });
  return shape.getAttribute('position');
}

function size(change: Partial<EaglePose> = {}) {
  return new Box3().setFromBufferAttribute(posed(change) as never).getSize(new Vector3());
}

it('is as wide, as short and as light as a golden eagle in this yard may be', () => {
  const { x: wide, z: long } = size();
  expect(Math.abs(wide - BIRD_WINGS)).toBeLessThan(0.05);
  expect(long / wide).toBeGreaterThan(0.4);
  expect(long / wide).toBeLessThan(0.5);
  expect(shape.index!.count / 3).toBeLessThanOrEqual(8000);
});

it('is much narrower with its wings drawn in, and fans its tail when it throws them open', () => {
  expect(size(DROPS).x).toBeLessThan(size().x * 0.65);
  expect(size(LANDS).x).toBeGreaterThan(size().x * 0.95);
});

it.each([
  ['glides', {}],
  ['drops', DROPS],
  ['is half drawn in', { drawn: 0.5 }],
  ['throws its wings open', LANDS],
] as const)('has no gap between body, wing and feathers when it %s', (_, change) => {
  ready(change);
  const half = shape.boundingBox!.max.x;
  for (let x = 0; x < half * 0.55; x += 0.03) {
    const hits = Array.from({ length: 27 }, (_, i) => 0.3 - i * 0.015).filter((z) => {
      return seenFromAbove(x, z) !== undefined;
    });
    const span = hits[0]! - hits.at(-1)!;
    expect(hits.length, `${x} m from the middle`).toBe(Math.round(span / 0.015) + 1);
  }
});

const DOWN = new Vector3(0, -1, 0);

function seenFromAbove(x: number, z: number) {
  const [hit] = new Raycaster(new Vector3(x, 2, z), DOWN).intersectObject(eagle);
  return hit;
}

function brightnessAt(x: number, z: number): number | null {
  const hit = seenFromAbove(x, z);
  if (!hit) return null;
  const colors = shape.getAttribute('color');
  const { a, b, c } = hit.face!;
  const corners = [a, b, c].map((i) => new Vector3().fromBufferAttribute(colors, i));
  const place = shape.getAttribute('position');
  const [from, to, last] = [a, b, c].map((i) => new Vector3().fromBufferAttribute(place, i));
  const {
    x: red,
    y: green,
    z: blue,
  } = Triangle.getInterpolation(
    hit.point,
    from!,
    to!,
    last!,
    corners[0]!,
    corners[1]!,
    corners[2]!,
    new Vector3(),
  )!;
  return red + green + blue;
}

const ready = (change: Partial<EaglePose> = {}) => {
  posed(change);
  shape.computeBoundingSphere();
  shape.computeBoundingBox();
};

it('spreads its outer feathers as five to seven fingers with open air between them', () => {
  ready();
  const [wristX, wristZ, reach] = [0.4, 0.145, 0.42];
  let fingers = 0;
  let inside = false;
  for (let degrees = -20; degrees < 70; degrees += 0.5) {
    const way = (degrees * Math.PI) / 180;
    const hit = seenFromAbove(wristX + reach * Math.cos(way), wristZ - reach * Math.sin(way));
    if (hit && !inside) fingers++;
    inside = hit !== undefined;
  }
  expect(fingers).toBeGreaterThanOrEqual(5);
  expect(fingers).toBeLessThanOrEqual(7);
});

const heightOf = (change: Partial<EaglePose>, far: number) => {
  const place = posed(change);
  let [sum, count] = [0, 0];
  for (let i = 0; i < place.count; i++) {
    if (Math.abs(place.getX(i)) < far) continue;
    sum += place.getY(i);
    count++;
  }
  return sum / count;
};

it('bends its finger tips up, lifts whole wings, and lifts only the hands', () => {
  const tips = heightOf({}, 0.8);
  expect(heightOf({ curl: 0.6 }, 0.8)).toBeGreaterThan(tips + 0.03);
  expect(heightOf({ raised: 30 }, 0.7)).toBeGreaterThan(tips + 0.2);
  expect(heightOf({ hand: 30 }, 0.7)).toBeGreaterThan(tips + 0.08);
});

it('shows the light the upper side of both wings', () => {
  for (const change of [{}, DROPS, LANDS]) {
    ready(change);
    const normals = shape.getAttribute('normal');
    for (const x of [0.15, 0.22, 0.3]) {
      for (const side of [1, -1]) {
        const { a, normal } = seenFromAbove(side * x, 0.05)!.face!;
        const lit = new Vector3()
          .fromBufferAttribute(normals, a)
          .multiplyScalar(Math.sign(normal.y));
        expect(lit.y, `at ${side * x}`).toBeGreaterThan(0.5);
      }
    }
  }
});

const barred = () => {
  const uvs = shape.getAttribute('uv');
  return Array.from({ length: uvs.count }, (_, i) => i).filter(
    (i) => uvs.getX(i) > 0.25 && uvs.getX(i) < 0.5,
  );
};

const beak = () => {
  const colors = shape.getAttribute('color');
  const painted = new Color(0x25231f);
  return Array.from({ length: colors.count }, (_, i) => i).filter((i) => {
    const { r, g, b } = new Color().fromBufferAttribute(colors, i);
    return Math.abs(r - painted.r) + Math.abs(g - painted.g) + Math.abs(b - painted.b) < 1e-5;
  });
};

function middleOf(corners: number[], change: Partial<EaglePose>) {
  const place = posed(change);
  const sum = new Vector3();
  for (const i of corners) sum.add(new Vector3().fromBufferAttribute(place, i));
  return sum.divideScalar(corners.length);
}

it('spreads the barred feathers of its tail wide to land, and closes them to drop', () => {
  const width = (change: Partial<EaglePose>) => {
    const place = posed(change);
    const across = barred().map((i) => place.getX(i));
    return Math.max(...across) - Math.min(...across);
  };
  expect(width(LANDS)).toBeGreaterThan(width(DROPS) * 2);
});

it('looks aside with its gaze, and nods with its tilt', () => {
  const ahead = middleOf(beak(), {});
  const [right, left] = [middleOf(beak(), { gaze: 20 }), middleOf(beak(), { gaze: -20 })];
  expect(Math.abs(right.x - left.x)).toBeGreaterThan(0.04);
  expect(Math.sign(right.x - ahead.x)).toBe(-Math.sign(left.x - ahead.x));
  const [down, up] = [middleOf(beak(), { tilt: -28 }), middleOf(beak(), { tilt: 26 })];
  expect(Math.abs(down.y - up.y)).toBeGreaterThan(0.03);
  expect(Math.sign(down.y - ahead.y)).toBe(-Math.sign(up.y - ahead.y));
});

it('has no band of feathers much brighter than those around it', () => {
  ready();
  let most = 0;
  for (let x = 0.16; x < 0.45; x += 0.02) {
    const chord = Array.from({ length: 30 }, (_, i) => brightnessAt(x, 0.16 - i * 0.01)).filter(
      (value) => value !== null,
    );
    const around = [...chord].sort((a, b) => a - b)[Math.floor(chord.length * 0.7)]!;
    most = Math.max(most, Math.max(...chord) / around);
  }
  expect(most).toBeLessThan(2);
});

it('has no feather brighter than its nape', () => {
  const colors = shape.getAttribute('color');
  const place = posed();
  const brightness = (i: number) =>
    new Color().fromBufferAttribute(colors, i).getHSL({ h: 0, s: 0, l: 0 }).l;
  const all = Array.from({ length: place.count }, (_, i) => i);
  const nape = all.filter((i) => {
    const [x, z] = [place.getX(i), place.getZ(i)];
    return Math.abs(x) < 0.05 && z > 0.16 && z < 0.23;
  });
  const wings = all.filter((i) => Math.abs(place.getX(i)) > 0.12);
  expect(Math.max(...wings.map(brightness))).toBeLessThan(Math.max(...nape.map(brightness)));
});
