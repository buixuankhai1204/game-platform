import { beforeAll, describe, expect, it } from 'vitest';
import {
  FARMER_START,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  HEADING_HELD_SECONDS,
  HEN_LENGTH,
  HEN_SPEED_LIMIT,
  KEEP_APART,
  KIND_MIX,
  PECK_AT_LEAST_EVERY_SECONDS,
  YARD,
} from '../../../src/logic/hens/rules';
import { walkTowards, type Spot } from '../../../src/logic/hens/steering';
import type { Temper } from '../../../src/logic/hens/tempers';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const middle = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;

const TEMPERS: Temper[] = ['calm', 'lively', 'wild'];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const RATE = 30;
const FAR_CORNER = { x: 4, z: 6.5 };
const FAR_AWAY = { x: 99, z: 99 };
const NEVER_CLOSER = 0.4;

function* played(temper: Temper, count: number, seed: number, seconds: number) {
  const random = seeded(seed);
  let hens = startingFlock(count, random);
  let farmer = FARMER_START;
  for (let frame = 1; frame <= seconds * RATE; frame++) {
    const time = frame / RATE;
    const target = { x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) };
    farmer = walkTowards(farmer, target, 1 / RATE, hens);
    const before = hens;
    hens = stepFlock(hens, farmer, 1 / RATE, random, temper);
    yield { time, before, hens };
  }
}

function wandering(temper: Temper, seed: number) {
  const walks: number[] = [];
  const misses: number[] = [];
  const setOut = new Map<number, number>();
  const guesses: (Spot | undefined)[][] = [];
  for (const { before, hens } of played(temper, 6, seed, 120)) {
    const due = guesses.length >= 2 * RATE ? guesses.shift() : undefined;
    guesses.push(
      hens.map((hen, at) => {
        const was = before[at]!;
        const guess = due?.[at];
        if (guess) misses.push(apart(hen, guess));
        if (hen.mode === 'walk' && was.mode !== 'walk') setOut.set(at, was.walked);
        const from = setOut.get(at);
        if (hen.mode !== 'walk' && was.mode === 'walk' && from !== undefined) {
          walks.push(hen.walked - from);
        }
        if (hen.mode !== 'walk') return undefined;
        const ahead = 2 * RATE;
        return { x: hen.x + (hen.x - was.x) * ahead, z: hen.z + (hen.z - was.z) * ahead };
      }),
    );
  }
  return { walks, misses };
}

describe('six hens without a surprise', () => {
  const measured = (temper: Temper) => {
    const runs = SEEDS.map((seed) => wandering(temper, seed));
    return {
      walk: middle(runs.flatMap(({ walks }) => walks)),
      miss: middle(runs.flatMap(({ misses }) => misses)),
    };
  };
  let calm: ReturnType<typeof measured>;
  beforeAll(() => {
    calm = measured('calm');
  });

  it('walk 2 to 3 metres between two stops when calm', () => {
    expect(calm.walk).toBeGreaterThanOrEqual(2);
    expect(calm.walk).toBeLessThanOrEqual(3);
  });

  it.each([
    ['lively', 4, 1.3],
    ['wild', 6.5, 1.9],
  ] as const)('walk further and are harder to foresee when %s', (temper, walk, times) => {
    const found = measured(temper);
    expect(found.walk).toBeGreaterThanOrEqual(walk);
    expect(found.miss).toBeGreaterThanOrEqual(times * calm.miss);
  });
});

describe.each(TEMPERS)('a %s flock', (temper) => {
  describe.each([6, 15, 30])('of %i hens', (count) => {
    it.each(SEEDS)('stays fenced, apart, slow enough and pecking, seed %i', (seed) => {
      const crowded = new Map<number, number>();
      const pecked = new Map<number, number>();
      const worst = { gap: Infinity, crowded: 0, speed: 0, unpecked: 0, outside: 0 };
      for (const { time, before, hens } of played(temper, count, seed, 60)) {
        for (const [at, hen] of hens.entries()) {
          if (hen.mode === 'peck') pecked.set(at, time);
          worst.unpecked = Math.max(worst.unpecked, time - (pecked.get(at) ?? 0));
          worst.speed = Math.max(worst.speed, apart(hen, before[at]!) * RATE);
          worst.outside = Math.max(
            worst.outside,
            Math.abs(hen.x) - (YARD.width - HEN_LENGTH) / 2,
            Math.abs(hen.z) - (YARD.length - HEN_LENGTH) / 2,
          );
          for (let to = at + 1; to < count; to++) {
            const gap = apart(hen, hens[to]!);
            const pair = at * count + to;
            crowded.set(pair, gap < KEEP_APART ? (crowded.get(pair) ?? 0) + 1 / RATE : 0);
            worst.gap = Math.min(worst.gap, gap);
            worst.crowded = Math.max(worst.crowded, crowded.get(pair)!);
          }
        }
      }
      expect(worst.gap).toBeGreaterThan(NEVER_CLOSER);
      expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
      expect(worst.speed).toBeLessThan(HEN_SPEED_LIMIT);
      expect(worst.unpecked).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
      expect(worst.outside).toBeLessThanOrEqual(1e-9);
    });
  });
});

function lone(hen: Partial<FlockHen>): FlockHen {
  const walking = { id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'walk' } as const;
  return { ...walking, walked: 0, left: 10, due: 10, held: 0, ...hen };
}

describe.each(['lively', 'wild'] as const)('a %s hen', (temper) => {
  const stretch = (hen: FlockHen, rate: number, seed: number) => {
    const random = seeded(seed);
    let hens = [hen];
    let turns = 0;
    for (let frame = 0; frame < rate * 6 && hens[0]!.mode === 'walk'; frame++) {
      const { heading } = hens[0]!;
      hens = stepFlock(hens, FAR_CORNER, 1 / rate, random, temper);
      if (hens[0]!.heading !== heading) turns++;
    }
    return { end: hens[0]!, turns };
  };

  it.each([
    ['her walk is over', { left: 3.7 }],
    ['she is hungry', { left: 10, due: 3.71 }],
  ])('ends a stretch with turns in the same place at any frame rate, when %s', (_, until) => {
    for (const seed of SEEDS) {
      const hen = lone({ ...until, kind: 'dawdler' });
      const runs = [4, 30, 120].map((rate) => stretch(hen, rate, seed));
      for (const { end, turns } of runs) {
        expect(apart(end, runs[0]!.end)).toBeLessThan(0.05);
        expect(end.walked).toBeCloseTo(runs[0]!.end.walked, 4);
        expect(end.mode).toBe('peck');
        expect(turns).toBeGreaterThanOrEqual(2);
      }
    }
  });

  const lives = (hens: FlockHen[], rate: number, seconds: number, seed: number) => {
    const random = seeded(seed);
    let now = hens;
    let nearestFence = Infinity;
    for (let frame = 0; frame < rate * seconds; frame++) {
      now = stepFlock(now, FAR_AWAY, 1 / rate, random, temper);
      const { x, z } = now[0]!;
      const room = [
        (YARD.width - HEN_LENGTH) / 2 - Math.abs(x),
        (YARD.length - HEN_LENGTH) / 2 - Math.abs(z),
      ];
      nearestFence = Math.min(nearestFence, ...room);
    }
    return { end: now[0]!, nearestFence };
  };

  it.each(SEEDS)('lives the same way along the fence at any frame rate, seed %i', (seed) => {
    for (let run = 0; run < 12; run++) {
      const kind = KIND_MIX[1 + (run % 4)]!;
      const hen = lone({ kind, x: 3.2, heading: Math.PI / 2, left: 3, due: 6 });
      const runs = [4, 30, 120].map((rate) => lives([hen], rate, 40, seed * 100 + run));
      for (const { end, nearestFence } of runs) {
        expect(nearestFence).toBeLessThan(0.35);
        expect(apart(end, runs[0]!.end)).toBeLessThan(0.05);
      }
    }
  });

  it('comes out of a corner the same way at any frame rate', () => {
    const corner = { x: 4.09, z: 6.58, heading: Math.PI / 4, held: HEADING_HELD_SECONDS };
    const hen = lone({ ...corner, kind: 'sprinter', pace: 1, turnIn: 5 });
    const ends = [4, 30, 120].map((rate) => lives([hen], rate, 0.5, 1).end);
    for (const end of ends) expect(apart(end, ends[0]!)).toBeLessThan(0.001);
  });

  it('turns aside from a standing hen at the same place at any frame rate', () => {
    for (let z = 1.6; z < 1.9; z += 0.05) {
      const walker = lone({ kind: 'sprinter', pace: 1, turnIn: 5 });
      const hens = [walker, lone({ id: 1, x: 0.1, z, mode: 'peck' })];
      const ends = [4, 30, 120].map((rate) => lives(hens, rate, 0.5, 1).end);
      for (const end of ends) {
        expect(end.heading).not.toBe(0);
        expect(apart(end, ends[0]!)).toBeLessThan(0.001);
      }
    }
  });

  it('sets out beside the fence the same way at any frame rate', () => {
    const beside = lone({ kind: 'sprinter', x: 3.839, mode: 'stand', left: 0.11 });
    const ends = [4, 30, 120].map((rate) => {
      let hens = [beside];
      for (let frame = 0; frame < rate / 2; frame++) {
        hens = stepFlock(hens, FAR_AWAY, 1 / rate, () => 0.25, temper);
      }
      return hens[0]!;
    });
    for (const end of ends) {
      expect(end.walked).toBeGreaterThan(0);
      expect(apart(end, ends[0]!)).toBeLessThan(0.001);
    }
  });

  it('sets out where she has room, not into the fence beside her', () => {
    let looks = 0;
    const fenceThenYard = () => (looks++ % 2 === 0 ? 0.25 : 0.75);
    const beside = lone({ x: 4, mode: 'stand', left: 0.01 });
    const [hen] = stepFlock([beside], FARMER_START, 1 / RATE, fenceThenYard, temper);
    expect(hen!.mode).toBe('walk');
    expect(Math.sin(hen!.heading)).toBeCloseTo(-1);
  });

  it('stops for less time than a calm one', () => {
    const stopFor = (of: Temper) =>
      stepFlock([lone({ left: 0.01 })], FAR_CORNER, 1 / RATE, () => 0.5, of)[0]!;
    expect(stopFor(temper).mode).toBe('peck');
    expect(stopFor(temper).left).toBeLessThan(0.7 * stopFor('calm').left);
  });

  it('puts off a turn while another hen is too close', () => {
    const leaving = { heading: Math.PI / 2, held: 1 / 60, pace: 1, turnIn: 0.01 };
    const hens = [lone(leaving), lone({ id: 1, x: -0.6, mode: 'peck' })];
    const [hen] = stepFlock(hens, FAR_CORNER, 1 / RATE, () => 0.9, temper);
    expect(hen!.heading).toBeCloseTo(Math.PI / 2);
  });

  it('walks as a calm one from the moment the flock is calm', () => {
    const [restless] = stepFlock([lone({})], FAR_CORNER, 1, seeded(1), temper);
    const calmed = stepFlock([restless!], FAR_CORNER, 0.25, seeded(2));
    const { pace, turnIn, ...calm } = restless!;
    expect([pace, turnIn]).not.toContain(undefined);
    expect(calmed).toEqual(stepFlock([calm], FAR_CORNER, 0.25, seeded(2)));
  });

  it('stops before she walks into a hen who comes at her', () => {
    const held = HEADING_HELD_SECONDS;
    let hens = [
      lone({ heading: Math.PI / 2, held, pace: 3, turnIn: 5 }),
      lone({ id: 1, x: 0.8, heading: -Math.PI / 2, held, pace: 3, turnIn: 5 }),
    ];
    for (let frame = 0; frame < RATE; frame++) {
      hens = stepFlock(hens, FAR_CORNER, 1 / RATE, seeded(1), temper);
      expect(apart(hens[0]!, hens[1]!)).toBeGreaterThanOrEqual(KEEP_APART);
    }
  });
});
