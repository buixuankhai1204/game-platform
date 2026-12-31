import { describe, expect, it } from 'vitest';
import { candleBackMs, craftAfter } from '../../../src/logic/lantern-moth/craft';
import { FULL_CANDLE_MS } from '../../../src/logic/lantern-moth/round';

describe('how hard a lantern is', () => {
  it.each([
    [0, 2, 5, 0],
    [1, 2, 5, 0],
    [2, 3, 5, 0],
    [3, 3, 5, 1],
    [4, 3, 4, 1],
    [5, 3, 4, 1],
    [6, 4, 4, 1],
    [7, 4, 4, 1],
    [8, 4, 4, 2],
    [9, 4, 4, 2],
    [10, 4, 3, 2],
    [500, 4, 3, 2],
  ])('after %i moths: %i rings, a gap of %i, %i pairs', (freed, rings, gap, pairs) => {
    expect(craftAfter(freed)).toEqual({ rings, gap, pairs });
  });

  it('gives a second less for every two moths, then for every five, and never less than two', () => {
    const seconds = [1, 2, 3, 13, 14, 15, 19, 20, 24, 25, 29, 30, 500].map(
      (moth) => candleBackMs(moth) / 1000,
    );
    expect(seconds).toEqual([12, 12, 11, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2]);
  });

  it.each([
    ['a perfect player', 4_400, 45, 55],
    ['an ordinary player', 11_000, 16, 20],
  ])('ends the round of %s', (_, eachMothMs, fewest, most) => {
    let freed = 0;
    let candleMs = FULL_CANDLE_MS;
    while (candleMs > eachMothMs && freed < 1000) {
      freed++;
      candleMs = Math.min(FULL_CANDLE_MS, candleMs - eachMothMs + candleBackMs(freed));
    }
    expect(freed).toBeGreaterThanOrEqual(fewest);
    expect(freed).toBeLessThanOrEqual(most);
  });
});
