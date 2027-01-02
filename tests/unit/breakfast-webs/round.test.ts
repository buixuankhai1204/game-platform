import { describe, expect, it } from 'vitest';
import { LIFT_IN_MS } from '../../../src/logic/breakfast-webs/hold';
import { HEDGE, isFree, isInReach } from '../../../src/logic/breakfast-webs/reach';
import {
  act,
  createRound,
  happenedBetween,
  letGo,
  moveFinger,
  pause,
  resume,
  secondsAdded,
  secondsLeft,
  step,
  takeKnot,
  type Round,
} from '../../../src/logic/breakfast-webs/round';
import { tanglesOf, type Point } from '../../../src/logic/breakfast-webs/tangles';
import { anywhereNearHedge, seeded, seeds, webOf } from './support';

const random = () => 0.5;
const playing = (seed = 1) => act(createRound(seeded(seed)), random);
const twoSides = webOf(
  '200,400 200,800 500,400 500,800 350,1100',
  '0,3,900 1,2,900 1,4,900 3,4,900',
);
const KNOT = { x: 500, y: 400 };
const CLEAR = { x: 90, y: 900 };
const crossed = (more: Partial<Round> = {}): Round => ({ ...playing(), web: twoSides, ...more });
const dragged = (round: Round, from: Point, to: Point) => {
  const held = moveFinger(takeKnot(round, from, true), { x: to.x, y: to.y + 110 });
  return step(held, LIFT_IN_MS, random);
};
const drag = (round: Round, from: Point, to: Point) => letGo(dragged(round, from, to));
const mended = (more: Partial<Round> = {}) => drag(crossed(more), KNOT, CLEAR);
const inSteps = (round: Round, ms: number, each: number) => {
  let next = round;
  const draw = seeded(5);
  for (let done = 0; done < ms; done += each) next = step(next, Math.min(each, ms - done), draw);
  return next;
};
const placeOfKnot = ({ web }: Round, knot: number) => ({
  x: web.knots[knot]!.x,
  y: web.knots[knot]!.y,
});

describe('phases', () => {
  it('waits when ready, starts at an act, and an act in play does nothing', () => {
    const ready = createRound(random);
    expect(step(ready, 1000, random)).toBe(ready);
    expect(takeKnot(ready, ready.web.knots[0]!, true)).toBe(ready);
    const round = act(ready, random);
    expect(round).toEqual({ ...ready, phase: 'playing' });
    expect(act(round, random)).toBe(round);
  });

  it('lets go at a pause, stands still, and goes on as it was', () => {
    const held = dragged(crossed(), KNOT, { x: 500, y: 300 });
    const paused = pause(held);
    expect(paused).toMatchObject({ phase: 'paused', hold: null, mended: 0 });
    expect(step(paused, 5000, random)).toBe(paused);
    expect(takeKnot(paused, KNOT, true)).toBe(paused);
    expect(act(paused, random)).toEqual(resume(paused));
    expect(resume(paused)).toEqual({ ...letGo(held), phase: 'playing' });
  });

  it('counts a web that letting go at a pause mends, and shows it after the pause', () => {
    const paused = pause(dragged(crossed(), KNOT, CLEAR));
    expect(step(paused, 5000, random)).toMatchObject({ mended: 1, shownMs: 900, web: paused.web });
    expect(step(resume(paused), 900, random)).toMatchObject({ shownMs: 0, phase: 'playing' });
  });

  it('starts afresh only half a second after the end', () => {
    const over = step(crossed({ dewMs: 10, mended: 3 }), 400, random);
    expect(over).toMatchObject({ phase: 'over', mended: 3, overForMs: 0 });
    const hurried = step(over, 499, random);
    expect(act(hurried, random)).toBe(hurried);
    expect(act(step(hurried, 1, random), random)).toEqual(createRound(random));
  });
});

describe('a hold', () => {
  it('is on one knot at a time, from the finger down to the finger up', () => {
    const held = takeKnot(crossed(), KNOT, true);
    expect(held.hold?.knot).toBe(2);
    expect(takeKnot(held, { x: 200, y: 400 }, true)).toBe(held);
    expect(takeKnot(crossed(), { x: 350, y: 600 }, true)).toEqual(crossed());
    const moved = drag(crossed(), KNOT, { x: 600, y: 500 });
    expect(moved.hold).toBeNull();
    expect(placeOfKnot(moved, 2)).toEqual({ x: 600, y: 500 });
    expect(moveFinger(moved, CLEAR)).toBe(moved);
  });

  it('leaves a tapped knot where it is', () => {
    const tapped = letGo(step(takeKnot(crossed(), KNOT, true), 300, random));
    expect(tapped.web).toEqual(twoSides);
  });

  it('puts a knot let go beside another on a free place', () => {
    const over = dragged(crossed(), KNOT, { x: 210, y: 420 });
    expect(placeOfKnot(over, 2)).toEqual({ x: 210, y: 420 });
    expect(isFree(over.web, 2, over.web.knots[2]!)).toBe(false);
    const put = letGo(over);
    expect(isFree(put.web, 2, put.web.knots[2]!)).toBe(true);
  });

  it('never passes a limit or the edge of the hedge in 100 long drags', () => {
    for (const seed of seeds(100)) {
      const draw = seeded(seed);
      const round = playing(seed);
      const knot = round.web.knots.findIndex(({ onTwig }) => !onTwig);
      let held = takeKnot(round, round.web.knots[knot]!, true);
      for (let i = 0; i < 10; i++) {
        held = step(moveFinger(held, anywhereNearHedge(draw, 300)), 30, draw);
        expect(isInReach(held.web, knot, held.web.knots[knot]!)).toBe(true);
      }
    }
  });

  it('tells once that a knot was taken and that it reached a limit', () => {
    const short = { ...twoSides, threads: [{ from: 1, to: 2, limit: 520 }] };
    const before = crossed({ web: short });
    const held = takeKnot(before, KNOT, true);
    expect(happenedBetween(before, held)).toEqual(['taken']);
    const taut = step(moveFinger(held, { x: 690, y: 390 }), LIFT_IN_MS, random);
    expect(happenedBetween(held, taut)).toEqual(['limit']);
    expect(happenedBetween(taut, moveFinger(taut, { x: 690, y: 395 }))).toEqual([]);
    expect(taut.web.knots[2]!.x).toBeLessThan(HEDGE.right);
  });
});

describe('a knot on a twig', () => {
  const tied = {
    ...twoSides,
    knots: twoSides.knots.map((knot, i) => ({ ...knot, onTwig: i === 2 })),
  };

  it('stays where it is and answers for 300 ms', () => {
    const before = crossed({ web: tied });
    const touched = takeKnot(before, KNOT, true);
    expect(touched).toEqual({ ...before, twig: { knot: 2, leftMs: 300 } });
    expect(happenedBetween(before, touched)).toEqual(['twig']);
    expect(step(touched, 299, random).twig).toEqual({ knot: 2, leftMs: 1 });
    expect(step(touched, 300, random).twig).toBeNull();
    const again = takeKnot(step(touched, 200, random), KNOT, true);
    expect(again.twig?.leftMs).toBe(300);
  });
});

describe('a mended web', () => {
  it('counts only when the knot is let go', () => {
    const held = dragged(crossed(), KNOT, CLEAR);
    expect(tanglesOf(held.web)).toEqual([]);
    expect(held.mended).toBe(0);
    const done = letGo(held);
    expect(done).toMatchObject({ mended: 1, shownMs: 900, hold: null, web: held.web });
    expect(happenedBetween(held, done)).toEqual(['mended']);
  });

  it('is shown for 900 ms in which the dew stands still and no knot is taken', () => {
    const done = mended();
    const late = step(done, 899, random);
    expect(late).toMatchObject({ web: done.web, dewMs: done.dewMs, shownMs: 1 });
    expect(takeKnot(late, CLEAR, true)).toBe(late);
    const next = step(late, 1, random);
    expect(next).toMatchObject({ shownMs: 0, dewMs: done.dewMs, hold: null, mended: 1 });
    expect(next.web.knots).toHaveLength(7);
    expect(tanglesOf(next.web).length).toBeGreaterThan(0);
    expect(moveFinger(next, CLEAR)).toBe(next);
  });

  it.each([
    [20_120, 0, 36_000, 16],
    [50_620, 0, 60_000, 9],
    [60_000 + LIFT_IN_MS, 0, 60_000, 0],
    [20_120, 1, 35_500, 16],
    [20_120, 16, 28_000, 8],
  ])('with %i ms of dew after %i webs leaves %i ms, %i s more', (dewMs, before, after, more) => {
    const done = mended({ dewMs, mended: before });
    expect(done.dewMs).toBe(after);
    expect(secondsAdded(done)).toBe(more);
  });
});

describe('the dew', () => {
  it('dries by a second a second, held or not, and is shown rounded up', () => {
    expect(step(crossed(), 1000, random).dewMs).toBe(44_000);
    expect(step(takeKnot(crossed(), KNOT, true), 1000, random).dewMs).toBe(44_000);
    expect([45_000, 44_001, 44_000, 1].map((dewMs) => secondsLeft({ dewMs }))).toEqual([
      45, 45, 44, 1,
    ]);
  });

  it('ends the round with the last millisecond', () => {
    expect(step(playing(), 44_999, random).phase).toBe('playing');
    const over = step(playing(), 45_000, random);
    expect(over).toMatchObject({ phase: 'over', dewMs: 0 });
    expect(happenedBetween(playing(), over)).toEqual(['over']);
  });

  it('counts a web let go a millisecond before the end, and none still held then', () => {
    const held = step(dragged(crossed(), KNOT, CLEAR), 44_879, random);
    expect(held.dewMs).toBe(1);
    expect(letGo(held).mended).toBe(1);
    expect(step(held, 1, random)).toMatchObject({ phase: 'over', mended: 0, hold: null });
  });

  it.each([500, 900, 2500, 30_000, 70_000])(
    'is the same after one step of %i ms as after many short ones, with the web and the score',
    (ms) => {
      const done = mended({ dewMs: 30_000 });
      const long = step(done, ms, seeded(5));
      for (const each of [7, 16, 130]) {
        const short = inSteps(done, ms, each);
        expect(short).toEqual({ ...long, overForMs: short.overForMs });
      }
    },
  );
});
