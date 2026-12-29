import { expect, it } from 'vitest';
import { lightOf, type Glow } from '../../../src/logic/hens/daylight';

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

const linear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const channels = ({ colour, strength }: Glow) =>
  [16, 8, 0].map((shift) => linear(((colour >> shift) & 255) / 255) * strength);
const seen = (glow: Glow) => {
  const [red, green, blue] = channels(glow);
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
};
const warmth = (glow: Glow) => channels(glow)[0]! / channels(glow)[2]!;

it('dims the sun from day to evening to night, golden in the evening and blue at night', () => {
  const [day, evening, night] = [lightOf(1), lightOf(2), lightOf(3)].map(({ sun }) => sun);
  expect(seen(day!)).toBeGreaterThan(1.3 * seen(evening!));
  expect(seen(evening!)).toBeGreaterThan(1.3 * seen(night!));
  expect(warmth(evening!)).toBeGreaterThan(4 * warmth(day!));
  expect(warmth(night!)).toBeLessThan(0.5);
});

it('lets light into every shadow, cooler than the sun, and keeps shadows to be seen', () => {
  for (const { sun, shade, haze, sky } of [1, 2, 3].map(lightOf)) {
    expect(shade).toBeGreaterThanOrEqual(0.5);
    expect(shade).toBeLessThanOrEqual(0.75);
    if (sky !== 'day') expect(warmth(haze)).toBeLessThan(warmth(sun));
  }
});
