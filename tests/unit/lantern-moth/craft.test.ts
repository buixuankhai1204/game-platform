import { describe, expect, it } from 'vitest';
import { candleBackMs, craftAfter } from '../../../src/logic/lantern-moth/craft';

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

  it('gives a second less for every two moths, and never less than five', () => {
    const seconds = [1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 500].map(
      (moth) => candleBackMs(moth) / 1000,
    );
    expect(seconds).toEqual([12, 12, 11, 11, 10, 7, 6, 6, 5, 5, 5]);
  });
});
