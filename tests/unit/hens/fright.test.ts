import { describe, expect, it } from 'vitest';
import {
  frighten,
  isFrightened,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  FARMER_ROOM,
  FRIGHT_SPEED,
  FRIGHT_TURN,
  HEN_LENGTH,
  KEEP_APART,
  PECK_AT_LEAST_EVERY_SECONDS,
  YARD,
} from '../../../src/logic/hens/rules';
import type { Spot } from '../../../src/logic/hens/steering';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FRAME = 1 / 30;
const STONE_REACH = 3;
const CLOSEST = 0.4;
const FAR_CORNER: Spot = { x: 4, z: 6.5 };
const EDGE = { x: (YARD.width - HEN_LENGTH) / 2, z: (YARD.length - HEN_LENGTH) / 2 };
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const outside = (hen: Spot) => Math.max(Math.abs(hen.x) - EDGE.x, Math.abs(hen.z) - EDGE.z);
const turnBetween = (a: number, b: number) => Math.acos(Math.min(Math.cos(a - b), 1));

function resting(hen: Partial<FlockHen> = {}): FlockHen {
  const standing = { id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'peck' } as const;
  return { ...standing, walked: 0, left: 20, due: 20, held: 0, ...hen };
}

function advance(
  hens: readonly FlockHen[],
  seconds: number,
  rate = 30,
  farmer = FAR_CORNER,
  random = seeded(1),
) {
  let now = [...hens];
  for (let frame = 0; frame < Math.round(seconds * rate); frame++) {
    now = stepFlock(now, farmer, 1 / rate, random);
  }
  return now;
}

function wholeRun(hens: readonly FlockHen[], farmer = FAR_CORNER) {
  const seen = [[...hens]];
  while (seen.at(-1)!.some(isFrightened) && seen.length < 100) {
    seen.push(stepFlock(seen.at(-1)!, farmer, FRAME, seeded(1)));
  }
  return seen;
}

describe('a scare', () => {
  it('makes a hen at 2.9 metres run away and leaves one at 3.1 alone', () => {
    const scare = { from: { x: 0, z: 0 }, within: STONE_REACH };
    for (const seed of SEEDS) {
      const hens = [resting({ x: 2.9 }), resting({ id: 1, x: -3.1 })];
      const scared = frighten(hens, scare, seeded(seed));
      expect(scared.map(isFrightened)).toEqual([true, false]);
      const [near, far] = advance(scared, 0.3);
      expect(apart(near!, scare.from)).toBeGreaterThan(3.4);
      expect(far).toMatchObject({ x: -3.1, z: 0, mode: 'peck' });
    }
  });

  it('sends hens its own way when it has one, give or take 40 degrees', () => {
    const way = -2;
    for (const seed of SEEDS) {
      const scared = frighten(
        [resting({ x: 1 })],
        { from: { x: 0, z: 0 }, within: 9, way },
        seeded(seed),
      );
      const [hen] = advance(scared, FRAME);
      const went = Math.atan2(hen!.x - 1, hen!.z);
      expect(turnBetween(went, way)).toBeLessThanOrEqual(FRIGHT_TURN + 1e-9);
    }
  });

  it('does not frighten a running hen again', () => {
    const scare = { from: { x: 0, z: -1 }, within: STONE_REACH };
    const running = advance(frighten([resting()], scare, seeded(1)), 0.2);
    const again = frighten(running, { from: { x: 0, z: 2 }, within: STONE_REACH }, () => {
      throw new Error('no random number is needed');
    });
    expect(again).toEqual(running);
  });

  it('leaves the flock it was given as it was', () => {
    const hens = startingFlock(5, seeded(1));
    const before = structuredClone(hens);
    frighten(hens, { from: hens[0]!, within: STONE_REACH }, seeded(2));
    expect(hens).toEqual(before);
  });
});

describe('a frightened hen', () => {
  const behind = { from: { x: 0, z: -1 }, within: STONE_REACH };

  it.each(SEEDS)('runs 2.6 metres a second for 1 to 2 seconds, turning, seed %i', (seed) => {
    const seen = wholeRun(frighten([resting({ z: -2 })], { ...behind, way: 0 }, seeded(seed)));
    const seconds = (seen.length - 1) * FRAME;
    expect(seconds).toBeGreaterThanOrEqual(1 - FRAME);
    expect(seconds).toBeLessThanOrEqual(2 + FRAME);
    let sinceTurn = 0;
    for (const [at, [hen]] of seen.slice(1).entries()) {
      const last = seen[at]![0]!;
      expect(apart(hen!, last) / FRAME).toBeCloseTo(FRIGHT_SPEED);
      expect(hen!.walked - last.walked).toBeCloseTo(apart(hen!, last));
      sinceTurn = hen!.heading === last.heading ? sinceTurn + FRAME : 0;
      expect(sinceTurn).toBeLessThan(0.4 + 1e-9);
    }
  });

  it('ends elsewhere with other random numbers', () => {
    const ends = SEEDS.slice(0, 2).map(
      (seed) => wholeRun(frighten([resting()], behind, seeded(seed))).at(-1)![0]!,
    );
    expect(apart(ends[0]!, ends[1]!)).toBeGreaterThan(0.5);
  });

  it('stands a moment after her run, then wanders on', () => {
    const [over] = wholeRun(frighten([resting()], behind, seeded(3))).at(-1)!;
    expect(over!.mode).toBe('stand');
    expect(advance([over!], 0.3)[0]).toMatchObject({ x: over!.x, z: over!.z, mode: 'stand' });
    const later = advance([over!], 4)[0]!;
    expect(isFrightened(later)).toBe(false);
    expect(later.walked).toBeGreaterThan(over!.walked);
  });

  it.each(SEEDS)('stays inside the fence, also in a corner, seed %i', (seed) => {
    for (const from of [
      { x: 3, z: -5.5 },
      { x: 4, z: -4 },
      { x: 2, z: -6 },
    ]) {
      const seen = wholeRun(
        frighten([resting({ x: 3.8, z: -6.2 })], { from, within: STONE_REACH }, seeded(seed)),
      );
      expect(Math.max(...seen.map(([hen]) => outside(hen!)))).toBeLessThanOrEqual(1e-9);
      expect(seen.at(-1)![0]!.walked).toBeGreaterThan(1);
    }
  });

  it('stands while no way is free, and runs once one is', () => {
    const ring = Array.from({ length: 6 }, (_, at) => {
      const angle = (at * Math.PI) / 3;
      const place = { x: 0.71 * Math.sin(angle), z: 0.71 * Math.cos(angle) };
      return resting({ id: at + 1, ...place });
    });
    const [scared] = frighten([resting()], { ...behind, way: 0 }, seeded(1));
    const boxed = advance([scared!, ...ring], 0.3);
    expect(boxed[0]).toMatchObject({ x: 0, z: 0, walked: 0 });
    expect(isFrightened(boxed[0]!)).toBe(true);
    const [freed] = advance([boxed[0]!, ...boxed.filter((hen) => hen.z < -0.1)], 0.3);
    expect(freed!.walked).toBeGreaterThan(0.5);
  });

  it('runs round the farmer, not into him', () => {
    const farmer = { x: 0, z: 1 };
    for (const seed of SEEDS) {
      const seen = wholeRun(frighten([resting()], { ...behind, way: 0 }, seeded(seed)), farmer);
      const nearest = Math.min(...seen.map(([hen]) => apart(hen!, farmer)));
      expect(nearest).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
      expect(seen.at(-1)![0]!.walked).toBeGreaterThan(1);
    }
  });
});

describe('a run at 4, 30 and 120 frames per second', () => {
  const inTheWay = [
    resting({ id: 1, x: -1.5, z: 1.5 }),
    resting({ id: 2, z: 2.2 }),
    resting({ id: 3, x: 1.5, z: 1.5 }),
  ];
  const crowd = [
    resting(),
    resting({ id: 1, x: 0.8 }),
    resting({ id: 2, x: -0.8, z: 0.3 }),
    resting({ id: 3, z: 1.2 }),
  ];
  it.each([
    ['in the open', [resting({ z: -2 })], FAR_CORNER],
    ['along a fence', [resting({ x: 3.5, z: 6 })], { x: -4, z: -6.5 }],
    ['past hens and farmer', [resting(), ...inTheWay], { x: 0.8, z: 0.6 }],
    ['of four together', crowd, FAR_CORNER],
  ])('%s ends in the same place', (_, hens, farmer) => {
    for (const seed of SEEDS) {
      const [first] = hens;
      const from = { x: first!.x - 0.5, z: first!.z - 0.5 };
      const reached = hens === crowd ? STONE_REACH : 1;
      const scared = frighten(hens, { from, within: reached }, seeded(seed));
      for (const seconds of [0.5, 1, 2]) {
        const ends = [4, 30, 120].map((rate) => advance(scared, seconds, rate, farmer));
        for (const end of ends) {
          for (const [at, hen] of end.entries()) {
            if (!isFrightened(scared[at]!)) continue;
            expect(apart(hen, ends[0]![at]!)).toBeLessThan(0.05);
          }
        }
      }
    }
  });
});

function watchScares(count: number, seed: number, rate: number, seconds: number) {
  const random = seeded(seed);
  let hens = startingFlock(count, random);
  const crowded = new Map<string, number>();
  const pecked = hens.map(() => 0);
  const worst = { gap: Infinity, crowded: 0, outside: -Infinity, unpecked: 0, unmoved: 0 };
  for (let frame = 1; frame <= seconds * rate; frame++) {
    const time = frame / rate;
    if (frame % (3 * rate) === 0) {
      const near = hens[Math.floor(random() * count)]!;
      const from = { x: near.x + random() - 0.5, z: near.z + random() - 0.5 };
      hens = frighten(hens, { from, within: STONE_REACH }, random);
      if (!hens.some(isFrightened)) worst.unmoved++;
    }
    const farmer = { x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) };
    hens = stepFlock(hens, farmer, 1 / rate, random);
    for (const [at, hen] of hens.entries()) {
      worst.outside = Math.max(worst.outside, outside(hen));
      if (hen.mode === 'peck') pecked[at] = time;
      worst.unpecked = Math.max(worst.unpecked, time - pecked[at]!);
      for (const other of hens.slice(at + 1)) {
        const pair = `${hen.id}-${other.id}`;
        const gap = apart(hen, other);
        const lasted = gap < KEEP_APART ? (crowded.get(pair) ?? 0) + 1 / rate : 0;
        crowded.set(pair, lasted);
        worst.crowded = Math.max(worst.crowded, lasted);
        worst.gap = Math.min(worst.gap, gap);
      }
    }
  }
  return worst;
}

describe.each([6, 15, 30])('a flock of %i with a stone every 3 seconds', (count) => {
  it.each(SEEDS)('never mixes two hens up in 60 seconds, seed %i', (seed) => {
    const worst = watchScares(count, seed, 30, 60);
    expect(worst.gap).toBeGreaterThanOrEqual(CLOSEST);
    expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
    expect(worst.outside).toBeLessThanOrEqual(1e-9);
    expect(worst.unpecked).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
    expect(worst.unmoved).toBe(0);
  });
});
