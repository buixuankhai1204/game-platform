import { describe, expect, it } from 'vitest';
import {
  begunBird,
  begunGust,
  BIRD_ALONG,
  birdAlong,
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
import { plantGarden } from '../../../src/logic/hens/planting';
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
const WIDEST_WINGS = 1.8;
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

  const chosenOf = new Map<Surprise, Spot>();
  const flights = Array.from({ length: 200 }, (_, seed) => {
    const random = seeded(seed + 1);
    const along = (random() * 2 - 1) * EDGE.z;
    const across = (random() * 2 - 1) * EDGE.x;
    const [right, near] = [random() < 0.5 ? 1 : -1, random() < 0.5 ? 1 : -1];
    const hens = [
      startingFlock(5, random),
      [{ x: right * EDGE.x, z: near * EDGE.z }],
      [{ x: right * EDGE.x, z: along }],
      [{ x: across, z: near * EDGE.z }],
    ][seed % 4]!;
    const chances = [random(), random(), random()];
    const over = hens[Math.floor(chances[0]! * hens.length)]!;
    const bird = begunBird(hens, () => chances.shift()!);
    chosenOf.set(bird, over);
    return bird;
  });
  const PER_SECOND = 60;
  const pathOf = (bird: Surprise) =>
    Array.from({ length: Math.floor(crossingSeconds(bird) * PER_SECOND) + 1 }, (_, i) => ({
      ...crossingPlace(after(bird, i / PER_SECOND)),
      seconds: i / PER_SECOND,
      along: birdAlong(after(bird, i / PER_SECOND)),
    }));
  const paths = flights.map(pathOf);
  const speeds = (path: (typeof paths)[number]) =>
    path.slice(1).map((place, i) => apart(place, path[i]!) * PER_SECOND);
  const lowestOf = (path: (typeof paths)[number]) =>
    path.reduce((low, place) => (place.y < low.y ? place : low));

  it('flies straight over the hen it chose, from and to 3 metres outside the fence, 5 metres up', () => {
    for (const bird of flights) {
      const start = crossingPlace(bird);
      const end = crossingPlace(after(bird, crossingSeconds(bird)));
      const over = chosenOf.get(bird)!;
      for (const place of [start, end]) {
        expect(outsideFence(place)).toBeCloseTo(3);
        expect(place.y).toBeCloseTo(5);
      }
      const flown = apart(start, end);
      expect((end.x - start.x) / flown).toBeCloseTo(Math.sin(bird.way));
      expect((end.z - start.z) / flown).toBeCloseTo(Math.cos(bird.way));
      expect(apart(start, over) + apart(over, end)).toBeCloseTo(flown);
    }
  });

  it('chooses any of the hens, and many ways over a hen in the middle', () => {
    const hens = [-3, -1, 0, 2, 4].map((x) => ({ x, z: x }));
    const begun = Array.from({ length: 200 }, (_, seed) => begunBird(hens, seeded(seed + 1)));
    const over = begun.map(({ from, way }) => {
      const aside = hens.map((hen) =>
        Math.abs((hen.x - from.x) * Math.cos(way) - (hen.z - from.z) * Math.sin(way)),
      );
      return aside.indexOf(Math.min(...aside));
    });
    expect(new Set(over).size).toBe(5);
    const quarters = begun.map(({ way }) => Math.floor((way / (Math.PI / 2)) % 4));
    expect(new Set(quarters).size).toBe(4);
  });

  it('comes down to 2.2 metres within 3 metres of her, 2 metres inside the fence, and up again', () => {
    for (const [i, path] of paths.entries()) {
      const low = lowestOf(path);
      expect(low.y).toBeGreaterThanOrEqual(2.2);
      expect(low.y).toBeLessThan(2.21);
      expect(outsideFence(low)).toBeLessThan(-2 + 8 / PER_SECOND);
      expect(apart(low, chosenOf.get(flights[i]!)!)).toBeLessThan(3 + 8 / PER_SECOND);
      for (const [at, place] of path.slice(1).entries()) {
        const climbs = place.y - path[at]!.y;
        if (place.seconds <= low.seconds) expect(climbs).toBeLessThanOrEqual(1e-9);
        else expect(climbs).toBeGreaterThanOrEqual(-1e-9);
        expect(place.y).toBeLessThanOrEqual(5);
      }
    }
  });

  it('flies at 4 to 8 metres a second, fastest just before its lowest point, without a jolt', () => {
    for (const path of paths) {
      const flown = speeds(path);
      expect(Math.min(...flown)).toBeGreaterThanOrEqual(4);
      expect(Math.max(...flown)).toBeLessThanOrEqual(8);
      expect(Math.max(...flown)).toBeGreaterThan(7);
      expect(flown[0]).toBeLessThan(5);
      expect(flown.at(-1)).toBeLessThan(5);
      const early = lowestOf(path).seconds - flown.indexOf(Math.max(...flown)) / PER_SECOND;
      expect(early).toBeGreaterThan(0);
      expect(early).toBeLessThan(0.25);
      const climbs = path.slice(1).map((place, i) => (place.y - path[i]!.y) * PER_SECOND);
      for (const speed of [flown, climbs]) {
        for (const [i, now] of speed.slice(1).entries()) {
          expect(Math.abs(now - speed[i]!)).toBeLessThan(1);
        }
      }
    }
  });

  it('is at least 3.3 metres up where it is more than 1.2 metres outside the fence', () => {
    const outside = paths.flat().filter((place) => outsideFence(place) > 1.2);
    expect(outside.length).toBeGreaterThan(1000);
    expect(Math.min(...outside.map(({ y }) => y))).toBeGreaterThanOrEqual(3.3);
  });

  it('keeps its whole wings above every tree', () => {
    const { trees } = plantGarden();
    const crownAt = ({ x, z }: Spot) =>
      Math.max(
        ...trees.map((tree) => {
          const aside = apart(tree, { x, z });
          return aside > tree.radius
            ? 0
            : tree.height - tree.radius + Math.sqrt(tree.radius ** 2 - aside ** 2);
        }),
      );
    const room = flights.flatMap((bird, i) =>
      paths[i]!.flatMap(({ x, y, z }) =>
        [-1, -0.5, 0, 0.5, 1].map((share) => {
          const aside = (share * WIDEST_WINGS) / 2;
          return (
            y - crownAt({ x: x + Math.cos(bird.way) * aside, z: z - Math.sin(bird.way) * aside })
          );
        }),
      ),
    );
    expect(room.reduce((least, each) => Math.min(least, each))).toBeGreaterThan(0.2);
  });

  it('says how far along it is, from 0 over its lowest point to 1', () => {
    for (const [i, path] of paths.entries()) {
      expect(path[0]!.along).toBe(0);
      expect(birdAlong(after(flights[i]!, crossingSeconds(flights[i]!)))).toBe(1);
      const low = lowestOf(path);
      expect(Math.abs(low.along - BIRD_ALONG.lowest)).toBeLessThan(0.02);
      for (const [at, { along, y }] of path.slice(1).entries()) {
        expect(along).toBeGreaterThan(path[at]!.along);
        if (along < BIRD_ALONG.drops || along > BIRD_ALONG.climbed) expect(y).toBeCloseTo(5);
      }
    }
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
    const reached = (hen: Spot) => {
      const first = hen.z - Math.sqrt(BIRD_COMES_WITHIN ** 2 - hen.x ** 2);
      let seconds = 0;
      while (crossingPlace(after(bird, seconds)).z < first) seconds += 0.001;
      return seconds - 0.001;
    };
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
  for (const end of ends) {
    expect(apart(end, ends[0]!)).toBeLessThan(0.05);
    expect(end.y).toBeCloseTo(ends[0]!.y);
  }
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
