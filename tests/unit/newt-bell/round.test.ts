import { describe, expect, it } from 'vitest';
import type { Hold } from '../../../src/logic/newt-bell/bell';
import {
  act,
  createRound,
  pause,
  pressBy,
  resume,
  scoreOf,
  step,
  type Happening,
  type Round,
} from '../../../src/logic/newt-bell/round';
import { createWater, pushOf } from '../../../src/logic/newt-bell/water';
import { bellAt, seeded } from './support';

const MIDDLE = () => 0.5;
const thumb = (place: number): Hold => ({ by: 'thumb', place });
const playing = () => act(createRound(MIDDLE), MIDDLE);
const pressed = (more: Partial<Round> = {}): Round => ({
  ...playing(),
  water: { ...createWater(), nextBubbleAt: 900, nextCurrentAt: 900 },
  hold: thumb(0),
  ...more,
});
const over = () => step(pressed({ bell: bellAt(50, { air: 0 }) }), 10, MIDDLE).round;

describe('phases', () => {
  it('waits when ready, and the first act starts a round that can be pressed at once', () => {
    const ready = createRound(MIDDLE);
    expect(step(ready, 1000, MIDDLE)).toEqual({ round: ready, happened: [] });
    expect(pressBy(ready, thumb(0)).round).toBe(ready);
    const started = act(ready, MIDDLE);
    expect(started).toEqual({ ...ready, phase: 'playing' });
    expect(act(started, MIDDLE)).toBe(started);
    const held = pressBy(started, thumb(0)).round;
    expect(step(held, 100, MIDDLE).round.bell.depth).toBeGreaterThan(0);
  });

  it('stands still while paused, goes on from the same place, and has forgotten the finger', () => {
    const before = step(pressed({ bell: bellAt(50, { lean: 4 }) }), 96, MIDDLE).round;
    const paused = pause(before);
    expect(paused).toEqual({ ...before, phase: 'paused', hold: null });
    expect(step(paused, 5000, MIDDLE)).toEqual({ round: paused, happened: [] });
    expect(pressBy(paused, thumb(1)).round).toBe(paused);
    expect(resume(paused)).toEqual({ ...before, hold: null });
    expect(act(paused, MIDDLE)).toEqual(resume(paused));
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(MIDDLE), over(), pause(playing())])
      expect(pause(round)).toBe(round);
    for (const round of [createRound(MIDDLE), over(), playing()]) expect(resume(round)).toBe(round);
  });

  it('starts afresh only half a second after the end', () => {
    const ended = over();
    const hurried = step(ended, 499, MIDDLE).round;
    expect(act(hurried, MIDDLE)).toBe(hurried);
    expect(hurried.bell).toBe(ended.bell);
    expect(act(step(hurried, 1, MIDDLE).round, MIDDLE)).toEqual(createRound(MIDDLE));
  });
});

describe('the time', () => {
  function steered({ bell, water }: Round): Hold {
    const bubble = water.bubbles.find(({ below }) => below > 0);
    const aside = bubble ? bubble.x - bell.x : 0;
    const wanted = Math.abs(aside) > 80 ? 6 * Math.sign(aside) : 0;
    return thumb(-0.1 * (bell.lean - wanted) - pushOf(water.current, bell.depth) / 36);
  }

  function playedIn(frames: number, frameMs: number) {
    const random = seeded(5);
    const happened: Happening[] = [];
    let round = act(createRound(random), random);
    for (let tenths = 0; tenths < 300; tenths++) {
      round = pressBy(round, steered(round)).round;
      for (let frame = 0; frame < frames; frame++) {
        const played = step(round, frameMs, random);
        round = played.round;
        happened.push(...played.happened.filter((one) => one !== 'leak'));
      }
    }
    return { round, happened };
  }

  it.each([
    [10, 10],
    [40, 2.5],
    [12, 1000 / 120],
    [6, 1000 / 60],
  ])('makes the same round of %i frames of %f ms as of one of 100 ms', (frames, frameMs) => {
    const long = playedIn(1, 100);
    const short = playedIn(frames, frameMs);
    expect(Math.abs(short.round.spareMs - long.round.spareMs)).toBeLessThan(0.001);
    expect({ ...short.round, spareMs: 0 }).toEqual({ ...long.round, spareMs: 0 });
    expect(short.happened).toEqual(long.happened);
    expect(long.happened.filter((one) => one === 'caught').length).toBeGreaterThan(2);
    expect(long.happened.filter((one) => one === 'sign').length).toBeGreaterThan(1);
    expect(long.round.phase).toBe('playing');
  });

  it('goes on by 100 ms after a stall, and keeps what is too short for a step', () => {
    expect(step(pressed(), 3000, MIDDLE)).toEqual(step(pressed(), 100, MIDDLE));
    const waiting = step(pressed(), 5, MIDDLE).round;
    expect(waiting).toEqual({ ...pressed(), spareMs: 5 });
    expect(step(waiting, 5, MIDDLE).round.spareMs).toBeCloseTo(10 - 1000 / 120);
  });
});

describe('letting go', () => {
  const deep = () => pressed({ bell: bellAt(50) });

  it('costs one gulp each time, and only when a pressed bell is let go', () => {
    const released = pressBy(deep(), null);
    expect(released.happened).toEqual(['gulp']);
    expect(released.round).toEqual({ ...deep(), hold: null, bell: bellAt(50, { air: 0.92 }) });
    expect(pressBy(released.round, null)).toEqual({ round: released.round, happened: [] });
    const again = pressBy(pressBy(released.round, thumb(0)).round, null);
    expect(again.round.bell.air).toBeCloseTo(0.84);
  });

  it('costs none when one hold follows another, at a pause, or close to the surface', () => {
    const swapped = pressBy(deep(), { by: 'keys', side: 1 });
    expect(swapped).toEqual({
      round: { ...deep(), hold: { by: 'keys', side: 1 } },
      happened: [],
    });
    const resumed = resume(pause(deep()));
    expect(pressBy(resumed, null).round.bell.air).toBe(1);
    expect(pressBy(pressed({ bell: bellAt(1) }), null).happened).toEqual([]);
  });

  it('ends the round with the next step if it took the last air', () => {
    const gone = pressBy(pressed({ bell: bellAt(50, { air: 0.05 }) }), null).round;
    expect(gone.phase).toBe('playing');
    expect(step(gone, 10, MIDDLE)).toMatchObject({ round: { phase: 'over' }, happened: ['over'] });
  });
});

describe('what happens', () => {
  it('tells of a leak only while air gets out', () => {
    const leaning = { bell: bellAt(50, { lean: 5 }) };
    expect(step(pressed(leaning), 50, MIDDLE).happened).toEqual(['leak']);
    expect(step(pressed({ bell: bellAt(50) }), 50, MIDDLE).happened).toEqual([]);
    const floating = { ...playing(), bell: bellAt(0, { lean: 20 }) };
    expect(step(floating, 50, MIDDLE).happened).toEqual([]);
  });

  it('ends with the last air, and scores the whole metres of the greatest depth', () => {
    const rising = {
      ...pressed({ hold: null }),
      greatest: 61.9,
      bell: bellAt(50, { lean: 30, speed: -3, air: 0.01 }),
    };
    const { round, happened } = step(rising, 100, MIDDLE);
    expect(happened).toEqual(['leak', 'over']);
    expect(round).toMatchObject({ phase: 'over', hold: null, bell: { air: 0 } });
    expect(round.bell.depth).toBeLessThan(50);
    expect(scoreOf(round)).toBe(61);
  });

  it('goes on if a bubble comes with the last air', () => {
    const saved = pressed({
      bell: bellAt(50, { lean: 30, air: 0.0001 }),
      water: { ...pressed().water, bubbles: [{ x: 375, below: 1 }] },
    });
    const { round, happened } = step(saved, 9, MIDDLE);
    expect(happened).toEqual(['leak', 'caught']);
    expect(round.phase).toBe('playing');
    expect(round.bell.air).toBeCloseTo(0.2);
  });
});
