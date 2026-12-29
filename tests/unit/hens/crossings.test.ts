import { describe, expect, it } from 'vitest';
import {
  begunBird,
  begunGust,
  crossingPlace,
  crossingScares,
  crossingSeconds,
} from '../../../src/logic/hens/crossings';
import {
  frighten,
  isFrightened,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  FRIGHT_TURN,
  HEN_LENGTH,
  KEEP_APART,
  YARD,
} from '../../../src/logic/hens/rules';
import { steps, type Spot } from '../../../src/logic/hens/steering';
import type { Surprise } from '../../../src/logic/hens/surprises';
import { WIND_WAY } from '../../../src/logic/hens/wind';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP = 1 / 30;
const CLOSEST = 0.4;
const BIRD_COMES_WITHIN = 2;
const COUNTS = [6, 15, 30];
const SEEDS = [1, 2, 3, 4, 5, 6];
const EDGE = { x: (YARD.width - HEN_LENGTH) / 2, z: (YARD.length - HEN_LENGTH) / 2 };
const FAR_CORNER: Spot = { x: 4, z: 6.5 };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const after = (surprise: Surprise, seconds: number): Surprise => ({
  ...surprise,
  seconds: surprise.seconds + seconds,
});
const resting = (hen: Partial<FlockHen>): FlockHen => ({
  ...{ id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'peck', walked: 0 },
  ...{ left: 20, due: 20, held: 0 },
  ...hen,
});

describe('a gust', () => {
  it.each(COUNTS)('makes none of %i hens run before 1 second, and all of them then', (count) => {
    for (const seed of SEEDS) {
      const random = seeded(seed);
      let hens = startingFlock(count, random);
      let gust = begunGust();
      let blownAt = 0;
      while (gust.seconds < crossingSeconds(gust)) {
        const next = after(gust, STEP);
        const scares = crossingScares(gust.seconds, next);
        for (const scare of scares) hens = frighten(hens, scare, random);
        if (scares.length > 0) {
          expect(blownAt).toBe(0);
          blownAt = next.seconds;
          expect(hens.every(isFrightened)).toBe(true);
        } else if (blownAt === 0) {
          expect(hens.some(isFrightened)).toBe(false);
        }
        hens = stepFlock(hens, FAR_CORNER, STEP, random);
        gust = next;
      }
      expect(blownAt).toBeGreaterThanOrEqual(1);
      expect(blownAt).toBeLessThan(1 + STEP + 1e-9);
    }
  });

  it('sends a hen with room off within 40 degrees of the wind', () => {
    const [scare] = crossingScares(0.99, after(begunGust(), 1));
    for (const seed of SEEDS) {
      const scared = frighten([resting({})], scare!, seeded(seed));
      const [hen] = stepFlock(scared, FAR_CORNER, STEP, seeded(seed));
      const along = (hen!.x * WIND_WAY.x + hen!.z * WIND_WAY.z) / Math.hypot(hen!.x, hen!.z);
      expect(Math.acos(Math.min(along, 1))).toBeLessThanOrEqual(FRIGHT_TURN + 1e-6);
    }
  });

  it('crosses the whole yard with the wind', () => {
    const gust = begunGust();
    const ends = [0, crossingSeconds(gust)].map((seconds) => crossingPlace(after(gust, seconds)));
    const downwind = ends.map(({ x, z }) => x * WIND_WAY.x + z * WIND_WAY.z);
    expect(downwind[0]).toBeLessThan(-YARD.width / 2);
    expect(downwind[1]).toBeGreaterThan(YARD.width / 2);
  });
});

describe('a bird', () => {
  const outsideFence = ({ x, z }: Spot) =>
    Math.max(Math.abs(x) - YARD.width / 2, Math.abs(z) - YARD.length / 2);

  it('flies straight over a hen, from and to 3 metres outside the fence, at 5 metres a second', () => {
    const chosen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const random = seeded(seed);
      const hens = startingFlock(5, random);
      const bird = begunBird(hens, random);
      const lasts = crossingSeconds(bird);
      const start = crossingPlace(bird);
      const end = crossingPlace(after(bird, lasts));
      expect(outsideFence(start)).toBeCloseTo(3);
      expect(outsideFence(end)).toBeCloseTo(3);
      expect(apart(start, end) / lasts).toBeCloseTo(5);
      expect(apart(start, crossingPlace(after(bird, 1)))).toBeCloseTo(5);
      expect(Math.atan2(Math.sin(bird.way), Math.cos(bird.way))).toBeCloseTo(
        Math.atan2(end.x - start.x, end.z - start.z),
      );
      const aside = hens.map((hen) =>
        Math.abs((hen.x - start.x) * Math.cos(bird.way) - (hen.z - start.z) * Math.sin(bird.way)),
      );
      expect(Math.min(...aside)).toBeCloseTo(0);
      chosen.add(aside.indexOf(Math.min(...aside)));
    }
    expect(chosen.size).toBe(5);
  });

  it.each([0, 1, -1.5, 1.9])(
    'sends a hen %f metres aside to the same place at 4, 30 and 120 frames per second',
    (x) => {
      const bird: Surprise = {
        ...{ kind: 'bird', seconds: 0, way: 0 },
        ...{ from: { x: 0, z: -10 }, to: { x: 0, z: 10 } },
      };
      const ends = [4, 30, 120].map((rate) => {
        const random = seeded(5);
        let hens = [resting({ x })];
        let now = bird;
        for (let frame = 0; frame < 5 * rate; frame++) {
          for (const step of steps(1 / rate)) {
            const next = after(now, step);
            for (const scare of crossingScares(now.seconds, next)) {
              hens = frighten(hens, scare, random);
            }
            hens = stepFlock(hens, FAR_CORNER, step, random);
            now = next;
          }
        }
        return hens[0]!;
      });
      for (const end of ends) {
        expect(isFrightened(end)).toBe(false);
        expect(end.walked).toBeGreaterThan(2);
        expect(apart(end, ends[0]!)).toBeLessThan(0.05);
      }
    },
  );

  it('frightens each hen as it reaches her, and none it does not come near', () => {
    const bird: Surprise = {
      kind: 'bird',
      seconds: 0,
      from: { x: 0, z: -10 },
      to: { x: 0, z: 10 },
      way: 0,
    };
    let hens = [
      resting({ x: 0.5, z: -4 }),
      resting({ id: 1, x: -1.9, z: 3 }),
      resting({ id: 2, x: 2.1, z: 3 }),
      resting({ id: 3, x: -3, z: -4 }),
    ];
    const ranAt = new Map<number, number>();
    for (let seconds = STEP; seconds < crossingSeconds(bird); seconds += STEP) {
      for (const scare of crossingScares(seconds - STEP, after(bird, seconds))) {
        hens = frighten(hens, scare, seeded(1));
      }
      for (const { id } of hens.filter(isFrightened)) {
        if (!ranAt.has(id)) ranAt.set(id, seconds);
      }
    }
    expect([...ranAt.keys()]).toEqual([0, 1]);
    const reached = (hen: Spot) =>
      (10 + hen.z - Math.sqrt(BIRD_COMES_WITHIN ** 2 - hen.x ** 2)) / 5;
    for (const [id, at] of ranAt) {
      expect(at).toBeGreaterThanOrEqual(reached(hens[id]!) - 1e-9);
      expect(at).toBeLessThan(reached(hens[id]!) + STEP + 1e-9);
    }
  });
});

it.each(['gust', 'bird'] as const)('a %s is in the same place however time is cut', (kind) => {
  const begun = kind === 'gust' ? begunGust() : begunBird([{ x: 1, z: 2 }], seeded(1));
  const ends = [4, 30, 120].map((rate) => {
    let now = begun;
    for (let i = 0; i < rate; i++) now = after(now, 1 / rate);
    return crossingPlace(now);
  });
  for (const end of ends) expect(apart(end, ends[0]!)).toBeLessThan(0.05);
});

const SHORTEST_PAUSE_IN_A_ROUND = 8;

function watchCrossings(kind: 'gust' | 'bird', count: number, seed: number, seconds: number) {
  const random = seeded(seed);
  let hens = startingFlock(count, random);
  let going: Surprise | null = null;
  let pause = 0;
  const crowded = new Map<string, number>();
  const worst = { gap: Infinity, crowded: 0, outside: -Infinity, came: 0 };
  for (let time = STEP; time <= seconds; time += STEP) {
    pause -= STEP;
    if (!going && pause <= 0) {
      going = kind === 'gust' ? begunGust() : begunBird(hens, random);
      worst.came++;
    }
    if (going) {
      const next = after(going, STEP);
      for (const scare of crossingScares(going.seconds, next)) hens = frighten(hens, scare, random);
      going = next.seconds < crossingSeconds(next) ? next : null;
      if (!going) pause = SHORTEST_PAUSE_IN_A_ROUND;
    }
    const farmer = { x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) };
    hens = stepFlock(hens, farmer, STEP, random);
    for (const [at, hen] of hens.entries()) {
      const out = Math.max(Math.abs(hen.x) - EDGE.x, Math.abs(hen.z) - EDGE.z);
      worst.outside = Math.max(worst.outside, out);
      for (const other of hens.slice(at + 1)) {
        const pair = `${hen.id}-${other.id}`;
        const gap = apart(hen, other);
        const lasted = gap < KEEP_APART ? (crowded.get(pair) ?? 0) + STEP : 0;
        crowded.set(pair, lasted);
        worst.crowded = Math.max(worst.crowded, lasted);
        worst.gap = Math.min(worst.gap, gap);
      }
    }
  }
  return worst;
}

describe.each(['gust', 'bird'] as const)('one %s after another', (kind) => {
  describe.each(COUNTS)('over %i hens', (count) => {
    it.each(SEEDS)('never mixes two hens up in 60 seconds, seed %i', (seed) => {
      const worst = watchCrossings(kind, count, seed, 60);
      expect(worst.came).toBeGreaterThan(4);
      expect(worst.gap).toBeGreaterThanOrEqual(CLOSEST);
      expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
      expect(worst.outside).toBeLessThanOrEqual(1e-9);
    });
  });
});
