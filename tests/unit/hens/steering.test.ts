import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { startingFlock } from '../../../src/logic/hens/flock';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { FARMER_ROOM, MOST_HENS, YARD } from '../../../src/logic/hens/rules';
import {
  FARMER_HALF_WIDTH,
  steps,
  type Spot,
  turned,
  walk,
  walkTowards,
} from '../../../src/logic/hens/steering';

const middle = { x: 0, z: 0 };

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the farmer', () => {
  it.each([4, 30, 120])('walks 3 metres in a second at %i frames per second', (rate) => {
    let [byKey, byFinger] = [middle, middle];
    for (const step of Array.from({ length: rate }, () => steps(1 / rate)).flat()) {
      byKey = walk(byKey, { x: 1, z: -1 }, step);
      byFinger = walkTowards(byFinger, { x: 0, z: 5 }, step);
    }
    expect(Math.hypot(byKey.x, byKey.z)).toBeCloseTo(3);
    expect(byFinger.z).toBeCloseTo(3);
  });

  it('stops at the fence, and on a finger without stepping past it', () => {
    const x = YARD.width / 2 - FARMER_HALF_WIDTH;
    const z = YARD.length / 2 - FARMER_HALF_WIDTH;
    expect(walk(middle, { x: 1, z: 1 }, 60)).toEqual({ x, z });
    expect(walk(middle, { x: -1, z: -1 }, 60)).toEqual({ x: -x, z: -z });
    expect(walkTowards(middle, { x: 50, z: 0 }, 60)).toEqual({ x, z: 0 });
    expect(walkTowards(middle, { x: 0.05, z: 0 }, 1 / 30)).toEqual({ x: 0.05, z: 0 });
  });
});

describe('a hen in the way', () => {
  const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
  const STEP = 1 / 30;
  const path = (from: Spot, hens: Spot[], stride: (at: Spot) => Spot, seconds = 2) => {
    const seen = [from];
    for (let frame = 0; frame < seconds / STEP; frame++) seen.push(stride(seen.at(-1)!));
    for (const at of seen) {
      for (const hen of hens) expect(apart(at, hen)).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
    }
    return seen;
  };

  it('is walked round by key, without slowing down', () => {
    const hens = [{ x: 1, z: 0 }];
    const seen = path(middle, hens, (at) => walk(at, { x: 1, z: 0 }, STEP, hens));
    expect(seen.at(-1)!.x).toBeGreaterThan(3);
    for (let frame = 1; frame <= 30; frame++) {
      expect(apart(seen[frame]!, seen[frame - 1]!)).toBeGreaterThan(0.08);
    }
  });

  it('is walked round to a finger behind her', () => {
    const hens = [{ x: 1, z: 0 }];
    const finger = { x: 2.5, z: 0 };
    const seen = path(middle, hens, (at) => walkTowards(at, finger, STEP, hens));
    expect(seen.at(-1)).toEqual(finger);
  });

  it('stops him beside her when the finger is on her, and there he stays', () => {
    const hens = [{ x: 1, z: 0.1 }];
    const seen = path(middle, hens, (at) => walkTowards(at, hens[0]!, STEP, hens));
    expect(apart(seen.at(-1)!, hens[0]!)).toBeLessThan(FARMER_ROOM + 0.1);
    expect(seen.at(-1)).toEqual(seen.at(-10));
  });

  const limit = {
    x: YARD.width / 2 - FARMER_HALF_WIDTH,
    z: YARD.length / 2 - FARMER_HALF_WIDTH,
  };

  it.each([
    ['right', { x: limit.x - 0.1, z: 1 }, { x: limit.x, z: 0 }, { x: 0, z: 1 }],
    ['left', { x: 0.1 - limit.x, z: 1 }, { x: -limit.x, z: 0 }, { x: 0, z: 1 }],
    ['far', { x: 1, z: 0.1 - limit.z }, { x: 2, z: -limit.z }, { x: -1, z: 0 }],
    ['near', { x: 1, z: limit.z - 0.1 }, { x: 0, z: limit.z }, { x: 1, z: 0 }],
  ])('is walked round when she stands at the %s fence', (_, hen, from, direction) => {
    const hens = [hen];
    const seen = path(from, hens, (at) => walk(at, direction, STEP, hens));
    for (const { x, z } of seen) {
      expect(Math.abs(x)).toBeLessThanOrEqual(limit.x);
      expect(Math.abs(z)).toBeLessThanOrEqual(limit.z);
    }
    const along = (at: Spot) => at.x * direction.x + at.z * direction.z;
    expect(along(seen.at(-1)!)).toBeGreaterThan(along(hen) + 1);
  });

  it('does not send him back and forth with a finger beside a walking hen', () => {
    let at = { x: -1, z: 0 };
    let last = { x: 0, z: 0 };
    let turnedBack = 0;
    for (let frame = 1; frame <= 120; frame++) {
      const hens = [{ x: 0, z: -0.6 + (0.5 * frame) / 60 }];
      const next = walkTowards(at, { x: 0.2, z: -0.3 }, 1 / 60, hens);
      const step = { x: next.x - at.x, z: next.z - at.z };
      if (step.x * last.x + step.z * last.z < 0) turnedBack++;
      if (Math.hypot(step.x, step.z) > 0) last = step;
      at = next;
    }
    expect(turnedBack).toBeLessThan(3);
  });

  it('does not send him back and forth with a finger beside a hen at the fence', () => {
    const hen = { x: 0, z: -6.5 };
    const seen = path({ x: 0.05, z: -6 }, [hen], (at) =>
      walkTowards(at, { x: -0.1, z: -6.75 }, STEP, [hen]),
    );
    const backed = seen.slice(1).filter((at, frame) => at.z > seen[frame]!.z);
    expect(backed).toEqual([]);
  });

  it.each([
    ['a walking hen just inside the fence', 0.8, 0.35, 0],
    ['a standing hen just inside the fence', 0, 0.35, 0],
    ['a standing hen in the open yard', 0, 2.5, 2.45],
  ])('is passed in one curve when it is %s', (_, speed, inside, his) => {
    let hen = { x: limit.x - inside, z: -3 };
    let last = 0;
    let [least, most, swings] = [0, 0, 0];
    let at = { x: limit.x - his, z: -6 };
    for (let frame = 0; frame < 240 && at.z < limit.z - 0.1; frame++) {
      const next = walk(at, { x: 0, z: 1 }, 1 / 60, [hen]);
      expect(apart(next, hen)).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
      const aside = Math.atan2(next.x - at.x, next.z - at.z);
      if (Math.abs(aside - last) > Math.PI / 7) swings++;
      [least, most] = [Math.min(least, aside), Math.max(most, aside)];
      [at, last] = [next, aside];
      hen = { ...hen, z: hen.z + speed / 60 };
    }
    expect(at.z).toBeGreaterThan(hen.z + 1);
    expect(swings).toBeLessThanOrEqual(1);
    expect(Math.max(-least, most)).toBeLessThan(Math.PI / 4);
  });

  it('takes him the same way among standing hens at 30 and at 120 frames per second', () => {
    const random = seeded(307);
    const hens = startingFlock(MOST_HENS, random);
    const direction = { x: Math.sin(random() * 7), z: Math.cos(random() * 7) };
    const [slow, fast] = [30, 120].map((rate) => {
      let at = middle;
      for (let frame = 0; frame < rate * 2; frame++) at = walk(at, direction, 1 / rate, hens);
      return at;
    });
    expect(apart(slow!, fast!)).toBeLessThan(0.2);
  });

  it('does not hold him when he is already against her and walks away', () => {
    const away = walk(middle, { x: -1, z: 0 }, STEP, [{ x: 0.2, z: 0 }]);
    expect(away.x).toBeCloseTo(-3 * STEP);
  });

  it('does not keep him from walking where she is not', () => {
    const to = walk(middle, { x: 1, z: 0 }, STEP, [{ x: -2, z: 0 }]);
    expect(to).toEqual({ x: 3 * STEP, z: 0 });
  });
});

it('cuts a frame into steps of at most 1/30 s, and counts at most 250 ms of it', () => {
  expect(Math.max(...steps(2))).toBeLessThanOrEqual(1 / 30);
  expect(steps(2).reduce((sum, s) => sum + s, 0)).toBeCloseTo(0.25);
  expect(steps(-1)).toEqual([]);
});

it.each([
  [375, 667],
  [1440, 900],
])('turns the arrows to match the screen in a %i by %i window', (width, height) => {
  const framing = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(framing.position);
  camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
  camera.updateMatrixWorld();
  const start = new Vector3().project(camera);
  for (const angle of [0, 0.5, 1, 1.5]) {
    const [x, y] = [Math.round(Math.cos(angle * Math.PI)), Math.round(Math.sin(angle * Math.PI))];
    const to = turned({ x, y }, framing.side);
    const seen = new Vector3(to.x, 0, to.z).project(camera).sub(start);
    const [across, down] = [seen.x * width, -seen.y * height];
    expect(across / Math.hypot(across, down)).toBeCloseTo(x);
    expect(down / Math.hypot(across, down)).toBeCloseTo(y);
  }
});
