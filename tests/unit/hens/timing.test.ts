import { describe, expect, it } from 'vitest';
import {
  keepBest,
  NEW_TIMER,
  runTimer,
  startTimer,
  timeText,
  type Timer,
} from '../../../src/logic/hens/timing';

function run(timer: Timer, steps: number, playing = true): Timer {
  return Array.from({ length: steps }).reduce<Timer>(
    (now) => runTimer(now, 1 / 30, playing),
    timer,
  );
}

describe('the timer', () => {
  it('stays at zero until the first move or pick', () => {
    expect(timeText(run(NEW_TIMER, 90).milliseconds)).toBe('0:00.0');
    expect(timeText(run(startTimer(NEW_TIMER), 90).milliseconds)).toBe('0:03.0');
  });

  it('stands still while the round is not being played, and goes on from there', () => {
    const at = run(startTimer(NEW_TIMER), 30);
    expect(run(at, 300, false)).toEqual(at);
    expect(timeText(run(startTimer(at), 30).milliseconds)).toBe('0:02.0');
  });

  it('reaches a whole minute after a minute of steps', () => {
    expect(timeText(run(startTimer(NEW_TIMER), 1800).milliseconds)).toBe('1:00.0');
  });
});

describe('the text of a time', () => {
  it.each([
    [0, '0:00.0'],
    [59_950, '0:59.9'],
    [60_000, '1:00.0'],
    [605_090, '10:05.0'],
  ])('cuts %i ms off to a tenth', (milliseconds, text) => {
    expect(timeText(milliseconds)).toBe(text);
  });
});

describe('the best time of a level', () => {
  const kept = { 1: 58_300 };

  it('keeps a first win', () => {
    expect(keepBest({}, 1, 58_300.4)).toEqual({ bests: kept, isNew: true });
  });

  it('keeps a faster win', () => {
    expect(keepBest(kept, 1, 58_299)).toEqual({ bests: { 1: 58_299 }, isNew: true });
  });

  it.each([58_300, 58_300.4, 60_000])('leaves it after a win in %d ms', (milliseconds) => {
    expect(keepBest(kept, 1, milliseconds)).toEqual({ bests: kept, isNew: false });
  });

  it('keeps each level apart', () => {
    expect(keepBest(kept, 2, 90_000)).toEqual({ bests: { 1: 58_300, 2: 90_000 }, isNew: true });
  });
});
