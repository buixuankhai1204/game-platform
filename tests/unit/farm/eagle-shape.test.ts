import { Box3, Color, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import {
  createEagleShape,
  eaglePose,
  GLIDING,
  type EaglePose,
} from '../../../src/farm/eagle-shape';

const FRAME = 1 / 60;
const FLIGHT_SECONDS = 3.2;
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

const flown = (seconds: number) => eaglePose(seconds / FLIGHT_SECONDS, seconds);

function farthestMove(from: EaglePose, to: EaglePose) {
  const before = posed(from).array.slice();
  const after = posed(to).array;
  let farthest = 0;
  for (let i = 0; i < before.length; i += 3) {
    const [x, y, z] = [
      after[i]! - before[i]!,
      after[i + 1]! - before[i + 1]!,
      after[i + 2]! - before[i + 2]!,
    ];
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

it('moves from pose to pose without a jump and is never stiff for half a second', () => {
  for (let seconds = 0; seconds < FLIGHT_SECONDS; seconds += FRAME) {
    expect(farthestMove(flown(seconds), flown(seconds + FRAME))).toBeLessThan(0.19);
  }
  for (let seconds = 0; seconds < FLIGHT_SECONDS - 0.5; seconds += 0.1) {
    const moves = [0.15, 0.3, 0.5].map((later) =>
      farthestMove(flown(seconds), flown(seconds + later)),
    );
    expect(Math.max(...moves)).toBeGreaterThan(0.02);
  }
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
