import { describe, expect, it } from 'vitest';
import { isOpen, type Lantern } from '../../../src/logic/lantern-moth/lantern';
import {
  act,
  chooseRing,
  createRound,
  FLIGHT_MS,
  FULL_CANDLE_MS,
  isNewLastSecond,
  pause,
  RESTART_AFTER_MS,
  resume,
  step,
  turnRing,
  type Round,
} from '../../../src/logic/lantern-moth/round';

const MIDDLE = () => 0.5;

const ONE_NOTCH_FROM_OPEN: Lantern = {
  gap: 3,
  rings: [
    { gapStart: 0, partner: null },
    { gapStart: 3, partner: null },
  ],
};

const playing = (change: Partial<Round> = {}): Round => ({
  ...act(createRound(MIDDLE), MIDDLE),
  lantern: ONE_NOTCH_FROM_OPEN,
  ...change,
});
const freed = (change: Partial<Round> = {}) => turnRing(playing(change), 1, -1);
const later = (round: Round, ms: number) => step(round, ms, MIDDLE);

describe('phases', () => {
  it('waits when ready with a full candle and the outermost ring chosen', () => {
    const ready = createRound(MIDDLE);
    expect(ready).toMatchObject({ phase: 'ready', candleMs: 60_000, chosen: 1, score: 0 });
    expect(later(ready, 1000)).toEqual(ready);
    expect(turnRing(ready, 0, 1)).toEqual(ready);
    expect(act(ready, MIDDLE)).toEqual({ ...ready, phase: 'playing' });
  });

  it('changes nothing of a round by an act', () => {
    expect(act(playing(), MIDDLE)).toEqual(playing());
  });

  it.each([
    ['while rings are turned', playing()],
    ['while a moth flies', later(freed(), 100)],
  ])('stands still when paused %s, and both ways back go on from there', (_, before) => {
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(later(paused, 5000)).toEqual(paused);
    expect(turnRing(paused, 0, 1)).toEqual(paused);
    expect(resume(paused)).toEqual(before);
    expect(act(paused, MIDDLE)).toEqual(before);
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    const over = later(playing(), FULL_CANDLE_MS);
    for (const round of [createRound(MIDDLE), over]) expect(pause(round)).toEqual(round);
    for (const round of [createRound(MIDDLE), over]) expect(resume(round)).toEqual(round);
  });

  it('starts afresh only half a second after the end', () => {
    const over = later(playing({ score: 3 }), FULL_CANDLE_MS);
    const hurried = later(over, 499);
    expect(act(hurried, MIDDLE)).toEqual(hurried);
    expect(act(later(hurried, 1), MIDDLE)).toEqual(createRound(MIDDLE));
    expect(RESTART_AFTER_MS).toBe(500);
  });
});

describe('the candle', () => {
  it('lasts until its last millisecond, and keeps the score when it ends', () => {
    const last = later(playing({ score: 3 }), FULL_CANDLE_MS - 1);
    expect(last).toMatchObject({ phase: 'playing', candleMs: 1 });
    expect(later(last, 1)).toMatchObject({ phase: 'over', candleMs: 0, score: 3, overForMs: 0 });
  });

  it('burns as much in one long step as in many short ones, also across a flight', () => {
    for (const start of [playing(), freed({ candleMs: 20_000 })]) {
      let short = start;
      for (let ms = 0; ms < 5000; ms += 4) short = later(short, 4);
      expect(short).toEqual(later(start, 5000));
    }
  });

  it('gets less back for later moths, and never more than a full candle', () => {
    expect(freed({ candleMs: 20_000 }).candleMs).toBe(32_000);
    expect(freed({ candleMs: 20_000, score: 1 }).candleMs).toBe(32_000);
    expect(freed({ candleMs: 20_000, score: 2 }).candleMs).toBe(31_000);
    expect(freed({ candleMs: 55_000 }).candleMs).toBe(FULL_CANDLE_MS);
  });
});

describe('choosing a ring', () => {
  it('goes one ring outwards or inwards, and stays at the last one', () => {
    const outermost = playing();
    const innermost = chooseRing(outermost, -1);
    expect(innermost).toEqual({ ...outermost, chosen: 0 });
    expect(chooseRing(innermost, -1)).toEqual(innermost);
    expect(chooseRing(innermost, 1)).toEqual(outermost);
    expect(chooseRing(outermost, 1)).toEqual(outermost);
  });

  it('is left alone while no ring can be turned', () => {
    for (const round of [createRound(MIDDLE), pause(playing()), freed(), later(playing(), 60_000)])
      expect(chooseRing(round, -1)).toEqual(round);
  });
});

describe('a turn', () => {
  it('chooses its ring, also before the first notch', () => {
    const held = turnRing(playing(), 0, 0);
    expect(held).toEqual({ ...playing(), chosen: 0 });
    expect(turnRing(held, 0, -1).lantern.rings[0]!.gapStart).toBe(23);
  });

  it('counts the moth at the notch that opens a way, and lets it fly', () => {
    expect(turnRing(playing(), 1, 1)).toMatchObject({ score: 0, flightMs: 0 });
    const flying = turnRing(playing(), 1, -20);
    expect(flying).toMatchObject({ score: 1, flightMs: FLIGHT_MS, phase: 'playing' });
    expect(flying.lantern.rings[1]!.gapStart).toBe(2);
  });

  it('does nothing while a moth flies, and the candle stands still', () => {
    const flying = freed({ candleMs: 20_000 });
    expect(turnRing(flying, 0, 5)).toEqual(flying);
    expect(later(flying, FLIGHT_MS - 1)).toEqual({ ...flying, flightMs: 1 });
  });

  it('is followed by a closed lantern of the next craft with its outermost ring chosen', () => {
    const next = later(freed({ candleMs: 20_000, score: 1, chosen: 0 }), FLIGHT_MS + 10);
    expect(next).toMatchObject({ flightMs: 0, score: 2, chosen: 2, candleMs: 31_990 });
    expect(next.lantern.rings).toHaveLength(3);
    expect(isOpen(next.lantern)).toBe(false);
  });
});

describe('the last ten seconds', () => {
  it.each([
    [10_001, 10_000, true],
    [10_000, 9_001, false],
    [9_001, 9_000, true],
    [12_001, 12_000, false],
    [1_001, 1_000, true],
  ])('a candle from %i to %i ms begins a new one: %s', (before, now, begins) => {
    expect(isNewLastSecond(playing({ candleMs: before }), playing({ candleMs: now }))).toBe(begins);
  });

  it('are ten, and neither the end nor a freed moth is one', () => {
    let round = playing({ candleMs: 12_000 });
    let seconds = 0;
    while (round.phase === 'playing') {
      const next = later(round, 16);
      if (isNewLastSecond(round, next)) seconds++;
      round = next;
    }
    expect(seconds).toBe(10);
    const low = playing({ candleMs: 3_000 });
    expect(isNewLastSecond(low, turnRing(low, 1, -1))).toBe(false);
  });
});
