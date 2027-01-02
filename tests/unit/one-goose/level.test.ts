import { expect, it } from 'vitest';
import { levelAfter } from '../../../src/logic/one-goose/level';

it.each([
  [0, { flockSpeed: 560, gap: 290, cloudSpeed: 55 }],
  [10, { flockSpeed: 680, gap: 255, cloudSpeed: 82.5 }],
  [20, { flockSpeed: 800, gap: 220, cloudSpeed: 110 }],
  [30, { flockSpeed: 830, gap: 212.5, cloudSpeed: 125 }],
  [40, { flockSpeed: 860, gap: 205, cloudSpeed: 140 }],
  [500, { flockSpeed: 860, gap: 205, cloudSpeed: 140 }],
])('after %i flocks the next one is as hard as the table says', (joined, level) => {
  expect(levelAfter(joined)).toMatchObject(level);
});

it('tires nobody at first, then one goose, then two', () => {
  expect([0, 1, 2, 7, 8, 60].map((joined) => levelAfter(joined).falls)).toEqual([0, 0, 1, 1, 2, 2]);
});

it('brings wind from the fifth flock on', () => {
  expect([0, 3, 4, 60].map((joined) => levelAfter(joined).windy)).toEqual([
    false,
    false,
    true,
    true,
  ]);
});
