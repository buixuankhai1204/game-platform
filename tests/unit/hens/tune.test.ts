import { describe, expect, it } from 'vitest';
import { composeTune, farmyardOf } from '../../../src/logic/hens/tune';

describe('the tune', () => {
  const { seconds, notes } = composeTune();

  it('lasts about 30 seconds in whole bars of four beats, 90 to the minute', () => {
    expect(seconds).toBeGreaterThanOrEqual(28);
    expect(seconds).toBeLessThanOrEqual(33);
    expect((seconds * 90) / 60 / 4).toBeCloseTo(12);
  });

  it('starts every note inside the loop, while the ending rings into the start', () => {
    for (const { at } of notes) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(seconds);
    }
    expect(Math.max(...notes.map(({ at, rings }) => at + rings))).toBeGreaterThan(seconds);
  });

  it('is never silent for longer than two beats', () => {
    const starts = [...notes.map(({ at }) => at), seconds].sort((a, b) => a - b);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]! - starts[i - 1]!).toBeLessThanOrEqual((2 * 60) / 90);
    }
  });

  it('stays in G major, without notes so high that they are harsh', () => {
    const scale = [0, 2, 4, 6, 7, 9, 11];
    for (const { hertz } of notes) {
      const key = Math.round(69 + 12 * Math.log2(hertz / 440));
      expect(scale).toContain(key % 12);
      expect(hertz).toBeLessThan(700);
    }
  });

  it('repeats no bar of its melody', () => {
    const melody = notes.filter(({ voice, loudness }) => voice === 'string' && loudness > 0.2);
    const bars = Array.from({ length: 12 }, (_, bar) =>
      melody
        .filter(({ at }) => Math.floor(at / (seconds / 12) + 1e-6) === bar)
        .map(({ at, hertz }) => `${(at - bar * (seconds / 12)).toFixed(2)} ${hertz.toFixed(1)}`)
        .join(', '),
    );
    expect(bars).not.toContain('');
    expect(new Set(bars).size).toBe(12);
  });
});

it('gives birdsong to the day, a few birds and a cricket to the evening, crickets to the night', () => {
  expect(farmyardOf('day')).toEqual(['birdsong', 'breeze']);
  expect(farmyardOf('evening')).toEqual(['few birds', 'one cricket', 'breeze']);
  expect(farmyardOf('night')).toEqual(['crickets', 'breeze']);
});
