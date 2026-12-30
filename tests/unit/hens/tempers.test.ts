import { beforeAll, describe, expect, it } from 'vitest';
import {
  FARMER_START,
  frighten,
  isFrightened,
  shortenWalks,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  FRIGHT_SPEED,
  HEADING_HELD_SECONDS,
  HEN_LENGTH,
  HEN_SPEED_LIMIT,
  KEEP_APART,
  KIND_MIX,
  MODE_SECONDS,
  PECK_AT_LEAST_EVERY_SECONDS,
  YARD,
} from '../../../src/logic/hens/rules';
import { walkTowards, type Spot } from '../../../src/logic/hens/steering';
import { MANNERS, type Temper } from '../../../src/logic/hens/tempers';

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
  const lives = (hens: FlockHen[], farmer: Spot, rate: number, seconds: number, seed: number) => {
    const random = seeded(seed);
    const seen = [hens];
    for (let frame = 0; frame < rate * seconds; frame++) {
      seen.push(stepFlock(seen.at(-1)!, farmer, 1 / rate, random, temper));
    }
    return seen;
  };

  const kindOf = (run: number) => KIND_MIX[1 + (run % 4)]!;
  const ahead = (run: number, distance: number, aside: number) => ({
    x: distance * Math.sin(run + aside),
    z: distance * Math.cos(run + aside),
  });
  const walker = (run: number) => lone({ kind: kindOf(run), heading: run });
  const atFence = (run: number) => lone({ kind: kindOf(run), x: 3.2, heading: Math.PI / 2 });
  const fenceIn = ([hen]: FlockHen[]) => (YARD.width - HEN_LENGTH) / 2 - Math.abs(hen!.x) < 0.35;
  const near = (other: (hens: FlockHen[]) => Spot) => (hens: FlockHen[]) =>
    apart(hens[0]!, other(hens)) < 1;

  it.each([
    {
      where: 'reaching the fence',
      seconds: 2.5,
      set: (run: number) => ({ hens: [atFence(run)], farmer: FAR_AWAY }),
      met: () => fenceIn,
    },
    {
      where: 'through stops and pecks',
      seconds: 20,
      set: (run: number) => ({ hens: [{ ...atFence(run), left: 3, due: 6 }], farmer: FAR_AWAY }),
      met:
        () =>
        ([hen]: FlockHen[]) =>
          hen!.mode === 'peck',
    },
    {
      where: 'past a standing hen',
      seconds: 2.5,
      set: (run: number) => ({
        hens: [walker(run), lone({ ...ahead(run, 1.2, 0.2), id: 1, mode: 'peck' })],
        farmer: FAR_AWAY,
      }),
      met: () => near((hens) => hens[1]!),
    },
    {
      where: 'towards a walking hen',
      seconds: 2.5,
      set: (run: number) => ({
        hens: [walker(run), lone({ ...ahead(run, 1.6, 0), id: 1, heading: run + Math.PI })],
        farmer: FAR_AWAY,
      }),
      met: () => near((hens) => hens[1]!),
    },
    {
      where: 'round a standing farmer',
      seconds: 2.5,
      set: (run: number) => ({ hens: [walker(run)], farmer: ahead(run, 1.2, 0.2) }),
      met: (farmer: Spot) => near(() => farmer),
    },
  ])('goes the same way at any frame rate, $where', ({ seconds, set, met }) => {
    let meetings = 0;
    for (let run = 1; run <= 24; run++) {
      const { hens, farmer } = set(run);
      const [slow, ...others] = [4, 30, 60, 120].map((rate) =>
        lives(hens, farmer, rate, seconds, run),
      );
      if (slow!.some(met(farmer))) meetings++;
      for (const seen of others) {
        for (const [at, hen] of seen.at(-1)!.entries()) {
          expect(apart(hen, slow!.at(-1)![at]!)).toBeLessThan(0.05);
        }
      }
    }
    expect(meetings).toBeGreaterThan(12);
  });

  it('goes the same way at any frame rate in a full yard', () => {
    const hens = startingFlock(30, seeded(1));
    const ends = [4, 30, 60, 120].map((rate) => lives(hens, FARMER_START, rate, 10, 2).at(-1)!);
    for (const end of ends) {
      for (const [at, hen] of end.entries()) expect(apart(hen, ends[0]![at]!)).toBeLessThan(0.05);
    }
  });

  it.each([
    { when: 1, rates: [4, 30, 60, 120] },
    { when: 0.75, rates: [4, 60, 120] },
  ])(
    'runs from a scare at $when seconds the same way at any frame rate, but where rounding grows',
    ({ when, rates }) => {
      const runners: number[] = [];
      const same = SEEDS.slice(0, 6).filter((seed) => {
        const start = startingFlock(30, seeded(seed));
        const ends = rates.map((rate) => {
          const calm = lives(start, FARMER_START, rate, when, seed + 1).at(-1)!;
          const scared = frighten(calm, { from: calm[0]!, within: 3 }, seeded(seed + 2));
          runners.push(scared.filter(isFrightened).length);
          return lives(scared, FARMER_START, rate, 4, seed + 3).at(-1)!;
        });
        expect(ends.flat().some(isFrightened)).toBe(false);
        return ends.every((end) => end.every((hen, at) => apart(hen, ends[0]![at]!) < 0.05));
      });
      expect(middle(runners)).toBeGreaterThan(2);
      expect(same.length).toBeGreaterThanOrEqual(4);
    },
    30_000,
  );

  it('runs on from where a scare finds her between two decisions', () => {
    const [walking] = lives([lone({})], FAR_AWAY, 120, 1 / 60, 1).at(-1)!;
    const scared = frighten([walking!], { from: { x: 0, z: 1 }, within: 3 }, seeded(1));
    const seen = lives(scared, FAR_AWAY, 120, 0.5, 1);
    for (const [at, [hen]] of seen.slice(1).entries()) {
      expect(apart(hen!, seen[at]![0]!)).toBeCloseTo(FRIGHT_SPEED / 120);
    }
  });

  it('moves in every frame of a fast screen, not only when she decides', () => {
    const seen = lives([lone({})], FAR_AWAY, 120, 0.25, 1);
    for (const [at, [hen]] of seen.slice(1).entries()) {
      expect(hen!.walked).toBeGreaterThan(seen[at]![0]!.walked);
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
    expect(calmed[0]!.bound).toBeUndefined();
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

it('leaves a flock where it is and its walks no longer than calm ones when the temper changes', () => {
  const longestCalmWalk = Math.max(...KIND_MIX.map((kind) => MODE_SECONDS[kind].walk[1]));
  let longest = 0;
  for (const seed of SEEDS) {
    const wild = [...played('wild', 6, seed, 10)].at(-1)!.hens;
    longest = Math.max(longest, ...wild.map(({ left }) => left));
    const shortened = shortenWalks(wild, seeded(seed));
    for (const hen of shortened) {
      const { x, z, mode, left } = wild[hen.id]!;
      expect(hen).toMatchObject({ x, z, mode });
      expect(hen.left).toBeLessThanOrEqual(Math.min(left, longestCalmWalk));
    }
    for (const temper of TEMPERS) {
      for (const hen of stepFlock(shortened, FAR_AWAY, 1 / RATE, seeded(seed), temper)) {
        expect(apart(hen, wild[hen.id]!)).toBeLessThanOrEqual(HEN_SPEED_LIMIT / RATE);
      }
    }
  }
  expect(longest).toBeGreaterThan(longestCalmWalk);
});

it('gives a wild walk a lively pace as soon as the choice is lively', () => {
  const [slowest, fastest] = MANNERS.lively.onTheWay!.pace;
  const wild = lone({ pace: MANNERS.wild.onTheWay!.pace[1], turnIn: 1, left: 9 });
  const shortened = shortenWalks([wild], seeded(1));
  const [lively] = stepFlock(shortened, FAR_AWAY, 1 / RATE, seeded(1), 'lively');
  expect(lively!.pace).toBeGreaterThanOrEqual(slowest);
  expect(lively!.pace).toBeLessThanOrEqual(fastest);
});
