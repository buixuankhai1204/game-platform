import { describe, expect, it } from 'vitest';
import { seasonAfter } from '../../../src/logic/meadow-gate/season';

describe('the season', () => {
  it.each([
    [0, 4, 1],
    [4, 4, 1],
    [5, 5, 1],
    [7, 5, 1],
    [8, 5, 2],
    [14, 6, 2],
    [15, 7, 2],
    [16, 7, 3],
    [39, 7, 5],
    [40, 7, 6],
    [500, 7, 6],
  ])(
    'after %i bees home has %i kinds and keeps %i bees to choose from',
    (home, kinds, beesKept) => {
      expect(seasonAfter(home)).toEqual({ kinds, beesKept });
    },
  );
});
