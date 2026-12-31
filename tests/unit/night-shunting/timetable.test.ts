import { describe, expect, it } from 'vitest';
import { difficultyAfter } from '../../../src/logic/night-shunting/timetable';

describe('the timetable', () => {
  it.each([
    [0, 3, 3],
    [2, 3, 3],
    [3, 4, 3],
    [4, 4, 3],
    [5, 4, 2],
    [7, 4, 2],
    [8, 5, 2],
    [13, 5, 2],
    [14, 6, 2],
    [15, 6, 1],
    [500, 6, 1],
  ])('after %i trains brings %i colours, a wagon every %i moves', (trains, colours, moves) => {
    expect(difficultyAfter(trains)).toEqual({ colours, moves });
  });
});
