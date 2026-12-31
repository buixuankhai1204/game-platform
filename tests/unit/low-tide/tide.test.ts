import { expect, it } from 'vitest';
import { tideAfter } from '../../../src/logic/low-tide/tide';

it.each([
  [0, 4, 7],
  [2, 4, 7],
  [3, 5, 7],
  [4, 5, 6],
  [11, 7, 5],
  [12, 8, 4],
  [500, 8, 4],
])('after %i filled jars there are %i kinds and %i picks between waves', (filled, kinds, picks) => {
  expect(tideAfter(filled)).toEqual({ kinds, picksBetweenWaves: picks });
});
