import { expect, it } from 'vitest';
import { dewBackMs, sizeOfWeb } from '../../../src/logic/breakfast-webs/morning';

it.each([
  [1, 1, 6, 8, 2, 2, 3],
  [2, 2, 7, 10, 2, 3, 5],
  [3, 4, 8, 12, 3, 4, 7],
  [5, 6, 9, 14, 3, 5, 10],
  [7, 8, 10, 16, 3, 6, 12],
  [9, 10, 11, 18, 3, 7, 15],
  [11, 12, 12, 20, 4, 8, 18],
  [13, 15, 13, 22, 4, 9, 21],
  [16, 90, 14, 24, 4, 10, 24],
])(
  'webs %i to %i have %i knots and %i threads',
  (first, last, knots, threads, onTwigs, turns, tangles) => {
    const size = { fromWeb: first, knots, threads, onTwigs, turns, tangles };
    expect([sizeOfWeb(first), sizeOfWeb(last)]).toEqual([size, size]);
  },
);

it('a mended web gives back half a second less than the one before, down to eight', () => {
  expect([1, 2, 16, 17, 30].map(dewBackMs)).toEqual([16_000, 15_500, 8_500, 8_000, 8_000]);
});
