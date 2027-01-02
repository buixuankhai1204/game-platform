import { describe, expect, it } from 'vitest';
import {
  act,
  createRound,
  pause,
  RESTART_AFTER_MS,
  resume,
  step,
  type Round,
} from '../../../src/logic/breakfast-webs/round';

const LOWEST = () => 0;
const MIDDLE = () => 0.5;
const HIGHEST = () => 1 - Number.EPSILON;
const FRAME_MS = 1000 / 60;
const ONE_SWEEP_MS = 4000;

const playing = (random = MIDDLE) => act(createRound(random), random);

const isInside = ({ marker, zone }: Round) =>
  marker >= zone.start && marker <= zone.start + zone.width;

function untilInside(round: Round): Round {
  let next = round;
  for (let ms = 0; ms < ONE_SWEEP_MS && !isInside(next); ms += FRAME_MS)
    next = step(next, FRAME_MS);
  return next;
}

function afterHits(hits: number, random: () => number): Round {
  let round = playing(random);
  for (let i = 0; i < hits; i++) round = act(untilInside(round), random);
  return round;
}

const missed = () => act(playing(), MIDDLE);

describe('phases', () => {
  it('waits when ready, and the first act starts without scoring or missing', () => {
    const ready = createRound(MIDDLE);
    expect(step(ready, 1000)).toEqual(ready);
    expect(act(ready, MIDDLE)).toEqual({ ...ready, phase: 'playing' });
  });

  it('stands still while paused, and both ways back go on from the same place', () => {
    const before = untilInside(playing());
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000)).toEqual(paused);
    expect(resume(paused)).toEqual(before);
    expect(act(paused, MIDDLE)).toEqual(before);
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(MIDDLE), missed(), pause(playing())]) {
      expect(pause(round)).toEqual(round);
    }
    for (const round of [createRound(MIDDLE), missed(), playing()]) {
      expect(resume(round)).toEqual(round);
    }
  });

  it('ends on a miss, keeps the score, and starts afresh only half a second later', () => {
    const over = act(afterHits(3, MIDDLE), MIDDLE);
    expect(over).toMatchObject({ phase: 'over', score: 3 });
    expect(act(over, MIDDLE)).toEqual(over);
    const hurried = step(over, RESTART_AFTER_MS - 1);
    expect(act(hurried, MIDDLE)).toEqual(hurried);
    expect(hurried.marker).toBe(over.marker);
    expect(act(step(hurried, 1), MIDDLE)).toEqual(createRound(MIDDLE));
    expect(RESTART_AFTER_MS).toBe(500);
  });
});

describe('the marker', () => {
  it.each([400, 1700, 2500, 61_000])(
    'is at the same place after one step of %i ms as after many short ones',
    (ms) => {
      const long = step(playing(), ms);
      let short = playing();
      for (let i = 0; i < ms / 4; i++) short = step(short, 4);
      expect(short.marker).toBeCloseTo(long.marker, 6);
      expect(short.heading).toBe(long.heading);
    },
  );

  it('turns at both ends and never leaves the bar', () => {
    let round = playing();
    const headings = [round.heading];
    for (let ms = 0; ms < ONE_SWEEP_MS; ms += FRAME_MS) {
      round = step(round, FRAME_MS);
      expect(round.marker).toBeGreaterThanOrEqual(0);
      expect(round.marker).toBeLessThanOrEqual(1);
      if (round.heading !== headings.at(-1)) headings.push(round.heading);
    }
    expect(headings).toEqual([1, -1, 1]);
  });
});

describe('a hit', () => {
  it.each([
    ['lowest', LOWEST],
    ['middle', MIDDLE],
    ['highest', HIGHEST],
  ])('scores one, narrows the zone and moves it off the marker, %s random', (_, random) => {
    let round = playing(random);
    for (let score = 1; score <= 60; score++) {
      const before = untilInside(round);
      round = act(before, random);
      expect(round).toMatchObject({ phase: 'playing', score, marker: before.marker });
      expect(round.zone.width).toBeLessThanOrEqual(before.zone.width);
      expect(round.zone.start).toBeGreaterThanOrEqual(0);
      expect(round.zone.start + round.zone.width).toBeLessThanOrEqual(1);
      expect(isInside(round)).toBe(false);
    }
    expect(round.zone.width).toBeLessThan(playing(random).zone.width);
  });

  it('leaves at least a tenth of a second to hit the narrowest zone', () => {
    const late = afterHits(200, MIDDLE);
    expect(late.zone.width).toBe(afterHits(199, MIDDLE).zone.width);
    let inside = untilInside(late);
    let ms = 0;
    for (; isInside(inside); ms++) inside = step(inside, 1);
    expect(ms).toBeGreaterThanOrEqual(100);
  });

  it('needs the marker inside the zone: just before it and just past it both miss', () => {
    let round = playing();
    const seen = [isInside(round)];
    for (let ms = 0; ms < ONE_SWEEP_MS && round.heading === 1; ms++) {
      const last = round;
      round = step(round, 1);
      if (isInside(round) === seen.at(-1)) continue;
      seen.push(isInside(round));
      expect(act(isInside(round) ? last : round, MIDDLE).phase).toBe('over');
      expect(act(isInside(round) ? round : last, MIDDLE).score).toBe(1);
    }
    expect(seen).toEqual([false, true, false]);
  });

  it('makes the marker faster', () => {
    const travelled = (hits: number) => {
      const round = { ...afterHits(hits, MIDDLE), marker: 0, heading: 1 as const };
      return step(round, 100).marker;
    };
    expect(travelled(5)).toBeGreaterThan(travelled(0));
  });

  it('counts one of two acts in the same frame: the second finds the zone gone', () => {
    const twice = act(act(untilInside(playing()), MIDDLE), MIDDLE);
    expect(twice).toMatchObject({ phase: 'over', score: 1 });
  });
});
