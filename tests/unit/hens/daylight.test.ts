import { expect, it } from 'vitest';
import { lightOf } from '../../../src/logic/hens/daylight';

const LEVELS = [1, 2, 3, 4, 5, 6, 7];

it('goes from day to evening to night and round again, level by level', () => {
  expect(LEVELS.map((level) => lightOf(level).sky)).toEqual([
    'day',
    'evening',
    'night',
    'day',
    'evening',
    'night',
    'day',
  ]);
});

it('lights the lantern at night only', () => {
  const lit = LEVELS.filter((level) => lightOf(level).lantern.strength > 0);
  expect(lit).toEqual([3, 6]);
});

it('dims sun and sky from day to evening to night', () => {
  const [day, evening, night] = [lightOf(1), lightOf(2), lightOf(3)];
  expect(day.sun.strength).toBeGreaterThan(evening.sun.strength);
  expect(evening.sun.strength).toBeGreaterThan(night.sun.strength);
  expect(day.skyShare).toBeGreaterThan(evening.skyShare);
  expect(evening.skyShare).toBeGreaterThan(night.skyShare);
});
