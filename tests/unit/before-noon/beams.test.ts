import { describe, expect, it } from 'vitest';
import {
  CELLS,
  PATCH_REACH,
  shareLeft,
  strike,
  wholeBall,
  type Beam,
  type Snow,
} from '../../../src/logic/before-noon/ball';
import {
  announce,
  LEFTMOST,
  PATCH_PASSES_BEFORE_STRIKE_MS,
  RIGHTMOST,
  TOP_SPEED,
  type Announcement,
  type NumberedPatch,
} from '../../../src/logic/before-noon/beams';
import { morningAt } from '../../../src/logic/before-noon/morning';

const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1);
const TIMES_MS = [0, 30_000, 60_000, 160_000];
const MIDDLE_X = (LEFTMOST + RIGHTMOST) / 2;
const LOWEST = () => 0;
const HIGHEST = () => 1 - Number.EPSILON / 2;

function seeded(seed: number): () => number {
  let state = seed * 7_919_317;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

const anyPlace = (random: () => number) => LEFTMOST + (RIGHTMOST - LEFTMOST) * random();

const torn = (random: () => number): Snow => {
  const middle = CELLS.findIndex(({ x, y }) => x === 0 && y === 0);
  return CELLS.map((_, index) => index === middle || random() < 0.4);
};

interface Scene {
  ballX: number;
  ms: number;
  snow: Snow;
  random: () => number;
}

function everyScene(check: (scene: Scene) => string[]): string[] {
  return SEEDS.flatMap((seed) => {
    const random = seeded(seed);
    return TIMES_MS.flatMap((ms) =>
      [LEFTMOST, MIDDLE_X, RIGHTMOST, anyPlace(random)].flatMap((ballX) => {
        const snow = random() < 0.5 ? wholeBall() : torn(random);
        return check({ ballX, ms, snow, random }).map(
          (fault) => `${fault}: ${seed} ${ms} ${ballX}`,
        );
      }),
    );
  });
}

function faultsOfWay(way: number, from: number, reach: number, { beams }: Announcement): string[] {
  const faults: string[] = [];
  if (Math.abs(way - from) > reach + 1e-9) faults.push('out of reach');
  if (way < LEFTMOST || way > RIGHTMOST) faults.push('off the slope');
  if (shareLeft(strike(wholeBall(), way, beams)) < 1) faults.push('hit');
  const isClose = ({ x, angle, halfWidth }: Beam) =>
    Math.abs((way - x) * Math.cos(angle)) < 75 + halfWidth + 6 - 1e-9;
  if (beams.some(isClose)) faults.push('too close');
  return faults;
}

const reachIn = (ms: number) => (TOP_SPEED * ms) / 1000;

const announcedOverPatch = ({ ballX, ms, snow, random }: Scene, number: number) => {
  const patch: NumberedPatch = { x: anyPlace(random), number };
  return { patch, announcement: announce({ x: ballX, snow }, patch, morningAt(ms), random) };
};

const crossesLineAt = ({ beams }: Announcement, x: number) => Math.abs(beams[0]!.x - x) < 1e-9;

describe('the way out', () => {
  it('leaves a whole ball whole, 0.4 of the announced time away at most', () => {
    const faults = everyScene(({ ballX, ms, snow, random }) => {
      const morning = morningAt(ms);
      const announcement = announce({ x: ballX, snow }, null, morning, random);
      expect(announcement.waysOut).toHaveLength(1);
      const reach = reachIn(0.4 * morning.announceMs);
      return faultsOfWay(announcement.waysOut[0]!, ballX, reach, announcement);
    });
    expect(faults).toEqual([]);
  });

  it('is there for a ball on the patch too, in the time between the patch and the strike', () => {
    const reach = reachIn(PATCH_PASSES_BEFORE_STRIKE_MS) - PATCH_REACH;
    const faults = everyScene((scene) =>
      [1, 4].flatMap((number) => {
        const { patch, announcement } = announcedOverPatch(scene, number);
        expect(announcement.waysOut).toHaveLength(2);
        const [fromBall, fromPatch] = announcement.waysOut as [number, number];
        const near = reachIn(0.4 * morningAt(scene.ms).announceMs);
        return [
          ...faultsOfWay(fromBall, scene.ballX, near, announcement),
          ...faultsOfWay(fromPatch, patch.x, Math.min(280, reach), announcement),
        ];
      }),
    );
    expect(faults).toEqual([]);
  });
});

describe('the first beam', () => {
  it('takes snow from a ball that never moves at every strike, until too little is left', () => {
    for (const seed of SEEDS) {
      const random = seeded(seed);
      const ballX = anyPlace(random);
      let snow = wholeBall();
      for (let strikes = 0; shareLeft(snow) >= 0.2; strikes++) {
        const morning = morningAt(strikes * 2000);
        const { beams } = announce({ x: ballX, snow }, null, morning, random);
        const after = strike(snow, ballX, beams);
        expect(shareLeft(after)).toBeLessThan(shareLeft(snow));
        snow = after;
      }
    }
  });

  it('covers three patches in a row, and is aimed at the ball at the fourth', () => {
    const faults = everyScene((scene) =>
      [1, 2, 3, 4, 5, 8].flatMap((number) => {
        const { patch, announcement } = announcedOverPatch(scene, number);
        if (number % 4 !== 0) return crossesLineAt(announcement, patch.x) ? [] : ['patch missed'];
        const after = strike(scene.snow, scene.ballX, announcement.beams.slice(0, 1));
        return shareLeft(after) < shareLeft(scene.snow) ? [] : ['ball missed'];
      }),
    );
    expect(faults).toEqual([]);
  });

  it.each([
    ['lowest', LOWEST],
    ['highest', HIGHEST],
  ])('exists and leaves a way out when every random number is the %s', (_, random) => {
    for (const ms of TIMES_MS)
      for (const x of [LEFTMOST, MIDDLE_X, RIGHTMOST])
        for (const patch of [null, { x: LEFTMOST, number: 1 }, { x: RIGHTMOST, number: 4 }]) {
          const { beams, waysOut } = announce(
            { x, snow: wholeBall() },
            patch,
            morningAt(ms),
            random,
          );
          expect(beams.length).toBeGreaterThanOrEqual(1);
          for (const way of waysOut) expect(strike(wholeBall(), way, beams)).toEqual(wholeBall());
        }
  });
});

it('at noon draws one to three beams, no steeper than allowed and apart from each other', () => {
  const noon = morningAt(60_000);
  const counts = new Set<number>();
  for (const seed of SEEDS) {
    const { beams } = announce({ x: MIDDLE_X, snow: wholeBall() }, null, noon, seeded(seed));
    counts.add(beams.length);
    beams.forEach((beam, index) => {
      expect(Math.abs(beam.angle)).toBeLessThanOrEqual(noon.steepest);
      for (const other of beams.slice(index + 1)) {
        const areApart =
          Math.abs(beam.x - other.x) > 72 || Math.abs(beam.angle - other.angle) > 0.5;
        expect(areApart).toBe(true);
      }
    });
  }
  expect([...counts].sort()).toEqual([1, 2, 3]);
});
