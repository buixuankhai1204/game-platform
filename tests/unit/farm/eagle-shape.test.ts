import { Box3, Color, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import {
  createEagleShape,
  eaglePose,
  GLIDING,
  type EaglePose,
} from '../../../src/farm/eagle-shape';

const FRAME = 1 / 60;
const LONG_FLIGHT = [1, 1.1, 1.1, 1];
const SHORT_FLIGHT = [0.05, 0.7, 0.7, 0.05];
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

const lasting = (stages: number[]) => stages.reduce((sum, seconds) => sum + seconds, 0);

function flown(stages: number[], seconds: number) {
  let left = seconds;
  const stage = stages.findIndex((lasts) => (left -= lasts) < 0);
  return eaglePose(stage < 0 ? 1 : (stage + 1 + left / stages[stage]!) / 4, seconds);
}

const drawn = (now: EaglePose) => posed(now).array.slice();

function farthestMove(before: ArrayLike<number>, after: ArrayLike<number>) {
  let farthest = 0;
  for (let i = 0; i < before.length; i += 3) {
    const x = after[i]! - before[i]!;
    const y = after[i + 1]! - before[i + 1]!;
    const z = after[i + 2]! - before[i + 2]!;
    farthest = Math.max(farthest, x * x + y * y + z * z);
  }
  return Math.sqrt(farthest);
}

it('is as wide, as short and as light as a golden eagle in this yard may be', () => {
  const { x: wide, z: long } = size();
  expect(wide).toBeGreaterThan(1.75);
  expect(wide).toBeLessThan(1.85);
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
  posed(change);
  shape.computeBoundingSphere();
  shape.computeBoundingBox();
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const half = shape.boundingBox!.max.x;
  for (let x = 0; x < half * 0.55; x += 0.03) {
    const hits = Array.from({ length: 27 }, (_, i) => 0.3 - i * 0.015).filter((z) => {
      ray.set(new Vector3(x, 2, z), down);
      return ray.intersectObject(eagle).length > 0;
    });
    const span = hits[0]! - hits.at(-1)!;
    expect(hits.length, `${x} m from the middle`).toBe(Math.round(span / 0.015) + 1);
  }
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

it.each([
  ['long', LONG_FLIGHT],
  ['short', SHORT_FLIGHT],
])('moves without a jump and is never stiff for half a second on a %s flight', (_, stages) => {
  const frames = Array.from({ length: Math.floor(lasting(stages) / FRAME) }, (_, i) =>
    drawn(flown(stages, i * FRAME)),
  );
  for (let i = 1; i < frames.length; i++) {
    expect(farthestMove(frames[i - 1]!, frames[i]!), `frame ${i}`).toBeLessThan(0.21);
  }
  for (let i = 0; i + 30 < frames.length; i += 6) {
    const moves = [10, 20, 30].map((later) => farthestMove(frames[i]!, frames[i + later]!));
    expect(Math.max(...moves), `half a second from frame ${i}`).toBeGreaterThan(0.02);
  }
});

it('holds the poses of the way along still in the first and last stage, which can be over at once', () => {
  expect(eaglePose(0, 1)).toEqual(eaglePose(0.25, 1));
  expect(eaglePose(0.75, 1)).toEqual(eaglePose(1, 1));
});

it('draws in to drop, reaches out at the lowest point, then beats its wings and glides', () => {
  const [glide, drop, lowest, away] = [0.1, 0.38, 0.5, 0.95].map((along) => eaglePose(along, 0));
  expect(Math.abs(glide!.drawn)).toBeLessThan(0.1);
  expect(drop!.drawn).toBeGreaterThan(0.8);
  expect(drop!.tilt).toBeLessThan(-15);
  expect(drop!.tail).toBeLessThan(0.15);
  expect(lowest!.drawn).toBeLessThan(-0.6);
  expect(lowest!.feet).toBe(1);
  expect(lowest!.tail).toBeGreaterThan(0.85);
  expect(lowest!.tilt).toBeGreaterThan(15);
  expect(away!.feet).toBe(0);
  const climb = Array.from({ length: 60 }, (_, i) => eaglePose(0.55 + i / 300, 0).raised);
  expect(Math.max(...climb.slice(20))).toBeGreaterThan(25);
  expect(Math.min(...climb)).toBeLessThan(-15);
});
