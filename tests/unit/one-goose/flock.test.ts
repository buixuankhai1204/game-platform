import { describe, expect, it } from 'vitest';
import {
  beginFlight,
  geeseAfter,
  hasGapBehind,
  LOWEST_PLACE,
  msToCloud,
  NO_RETURN_TICKS,
  tick,
  TICK_MS,
  type Flight,
  type Flock,
  type Wind,
} from '../../../src/logic/one-goose/flight';
import { FIRST_PLACE, nextFlock, plainFlock } from '../../../src/logic/one-goose/flock';
import { levelAfter } from '../../../src/logic/one-goose/level';
import {
  flySteadily,
  gapForSteadyFlyer,
  steadyFlyerHolds,
} from '../../../src/logic/one-goose/steady';
import { seeded } from './seeded';

const WINDS: readonly Wind[] = ['headwind', 'calm', 'tailwind'];
const EVERY_FIFTH = Array.from({ length: 13 }, (_, step) => step * 5);
const EVERY_NUMBER = Array.from({ length: 61 }, (_, joined) => joined);

function flocksAfter(joined: number, seeds: number): Flock[] {
  return Array.from({ length: seeds }, (_, seed) =>
    nextFlock(joined, seeded(seed * 7919 + joined)),
  );
}

function gapsOf(geese: readonly number[]): [number, number][] {
  return geese.flatMap((ahead, goose): [number, number][] =>
    hasGapBehind(geese, goose) ? [[ahead, geese[goose + 1] ?? NaN]] : [],
  );
}

function standings(flock: Flock): (readonly number[])[] {
  const ends = flock.falls.map(({ signAtMs, way }) => signAtMs + 900 + (way / 110) * 1000 + 1);
  return [flock.geese, ...ends.map((ms) => geeseAfter(flock, ms))];
}

function joinsWithTimeLeft(flock: Flock): boolean {
  const gap = gapForSteadyFlyer(flock);
  if (gap === null) return false;
  const { end, y, cloud } = flySteadily(flock, gap);
  return end === 'joined' && msToCloud(y, cloud, flock.level.cloudSpeed) >= 600;
}

function flownAsDesigned(flock: Flock, gap: number): Flight {
  const seen: Flight[] = [beginFlight(flock)];
  let held = false;
  let changedAt = 0;
  for (let now = 0; ; now++) {
    const flight = seen[now] as Flight;
    if (flight.end) return flight;
    const ms = now * TICK_MS;
    if (ms >= 800 && ms - changedAt >= 100 - 1e-6) {
      const holds = steadyFlyerHolds(seen[now - 150 / TICK_MS] as Flight, flock, gap);
      if (holds !== held) changedAt = ms;
      held = holds;
    }
    seen.push(tick(flight, flock, held));
  }
}

function furthestIn(flock: Flock, held: boolean): number {
  let flight: Flight = beginFlight(flock);
  let furthest = 0;
  while (!flight.end) {
    flight = tick(flight, flock, held);
    furthest = Math.max(furthest, flight.wayIn);
  }
  return furthest;
}

describe.each(EVERY_FIFTH)('200 flocks after %i joined', (joined) => {
  it('can be joined steadily in time, and keep their gaps in view', () => {
    for (const flock of flocksAfter(joined, 200)) {
      expect(joinsWithTimeLeft(flock)).toBe(true);
      const before = gapsOf(flock.geese).length;
      expect(before).toBeGreaterThan(0);
      for (const geese of standings(flock)) {
        const gaps = gapsOf(geese);
        expect(gaps).toHaveLength(before);
        expect(Math.min(...gaps.flat())).toBeGreaterThanOrEqual(FIRST_PLACE);
        expect(Math.max(...gaps.flat())).toBeLessThanOrEqual(LOWEST_PLACE);
      }
    }
  });
});

describe('a flock', () => {
  const late = flocksAfter(20, 200);

  it('has closed places or gaps, and never a gap beside the start', () => {
    for (const { geese, start } of late) {
      const widths = geese.slice(1).map((goose, index) => goose - (geese[index] ?? NaN));
      const others = widths.filter((width) => width < 80 - 1e-6 || width > 100 + 1e-6);
      for (const width of others) expect(width).toBeCloseTo(220);
      expect(geese.filter((goose) => Math.abs(goose - start) < 45.1)).toHaveLength(2);
      expect(geese[0]).toBeLessThanOrEqual(-300);
      expect(geese[geese.length - 1]).toBeGreaterThanOrEqual(1634);
    }
  });

  it('starts anywhere from 600 to 860, with up to two closed places before the first gap', () => {
    const starts = late.map(({ start }) => start);
    expect(Math.min(...starts)).toBeGreaterThanOrEqual(600);
    expect(Math.min(...starts)).toBeLessThan(610);
    expect(Math.max(...starts)).toBeGreaterThan(850);
    expect(Math.max(...starts)).toBeLessThanOrEqual(860);
    const closedBefore = late.flatMap(({ geese, start }) => {
      const firstBehind = geese.findIndex((goose) => goose > start);
      const gap = geese.findIndex((_, goose) => goose >= firstBehind && hasGapBehind(geese, goose));
      return gap < 0 ? [] : [gap - firstBehind];
    });
    expect(new Set(closedBefore)).toEqual(new Set([0, 1, 2]));
  });

  it('has one gap ahead and one behind up to the sixth, later one to three in all', () => {
    for (const { geese, start } of flocksAfter(5, 40)) {
      expect(gapsOf(geese).map(([ahead]) => ahead > start)).toEqual([false, true]);
    }
    expect(new Set(late.map(({ geese }) => gapsOf(geese).length))).toEqual(new Set([1, 2, 3]));
  });

  it('tires geese one after the other, the first 500 to 1400 ms after it came', () => {
    for (const { falls } of late) {
      const [first, second] = falls;
      if (first) expect(first.signAtMs).toBeGreaterThanOrEqual(500);
      if (first) expect(first.signAtMs).toBeLessThanOrEqual(1400);
      if (!first || !second) continue;
      const rest = second.signAtMs - (first.signAtMs + 900 + (first.way / 110) * 1000);
      expect(rest).toBeGreaterThanOrEqual(300 - 1e-6);
      expect(rest).toBeLessThanOrEqual(1000 + 1e-6);
    }
    expect(late.filter(({ falls }) => falls.length === 2).length).toBeGreaterThan(100);
  });

  it('comes in calm air up to the fourth and in every wind later', () => {
    const windsAfter = (joined: number) => new Set(flocksAfter(joined, 60).map(({ wind }) => wind));
    expect(windsAfter(3)).toEqual(new Set(['calm']));
    expect(windsAfter(4)).toEqual(new Set(WINDS));
  });
});

describe('the steady flyer', () => {
  it('sees 150 ms late, waits for 800 ms and keeps a button for 100 ms', () => {
    for (const flock of [...flocksAfter(5, 200), ...flocksAfter(20, 200)]) {
      const gap = gapForSteadyFlyer(flock) ?? NaN;
      expect(flySteadily(flock, gap)).toEqual(flownAsDesigned(flock, gap));
    }
  });
});

describe('the plain flock', () => {
  it.each(WINDS)('can be joined steadily by the gap behind after any number, in %s', (wind) => {
    for (const joined of EVERY_NUMBER) {
      const flock = { ...plainFlock(joined), wind };
      const gaps = gapsOf(flock.geese);
      expect(gaps).toHaveLength(2);
      for (const [ahead, behind] of gaps) {
        expect(behind - ahead).toBeCloseTo(levelAfter(joined).gap);
      }
      const { end, y, cloud } = flySteadily(flock, flock.geese.indexOf(785));
      expect(end).toBe('joined');
      expect(y).toBeGreaterThan(785);
      expect(msToCloud(y, cloud, flock.level.cloudSpeed)).toBeGreaterThanOrEqual(600);
    }
  });

  it.each([0, 1 - 2 ** -53])('or a fair one comes also when every draw is %d', (draw) => {
    const flocks = EVERY_NUMBER.map((joined) => nextFlock(joined, () => draw));
    expect(flocks.every(joinsWithTimeLeft)).toBe(true);
  });

  it('comes in calm air when none of the draws can be joined', () => {
    expect(plainFlock(60).wind).toBe('calm');
    expect(nextFlock(60, () => 0)).toEqual(plainFlock(60));
  });
});

describe.each(EVERY_NUMBER)('40 flocks after %i joined', (joined) => {
  it('draw nobody in who only holds or only lets go', () => {
    for (const flock of flocksAfter(joined, 40)) {
      expect(furthestIn(flock, true)).toBeLessThan(NO_RETURN_TICKS);
      expect(furthestIn(flock, false)).toBeLessThan(NO_RETURN_TICKS);
    }
  });
});
