import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { contrast, type Rgb } from '../../contrast';

const LEAST_CONTRAST = 4.5;
const look = readFileSync('src/farm/menu/look.css', 'utf8');

const valueOf = (name: string) => new RegExp(`--${name}: ([^;]+);`).exec(look)![1]!;

function colour(name: string): Rgb {
  const [, ...parts] = /^#(..)(..)(..)$/.exec(valueOf(name))!;
  const [red, green, blue] = parts.map((part) => parseInt(part, 16));
  return [red!, green!, blue!];
}

it.each([
  ['cream', 'wood'],
  ['cream', 'wood-lit'],
  ['straw-shine', 'wood-lit'],
  ['ink', 'straw'],
  ['ink', 'straw-lit'],
  ['ink', 'paper'],
  ['ink-soft', 'paper'],
  ['ink-soft', 'inset'],
  ['cream', 'meadow'],
  ['cream', 'meadow-edge'],
])('%s letters stand out from %s', (letters, ground) => {
  expect(contrast(colour(letters), colour(ground))).toBeGreaterThanOrEqual(LEAST_CONTRAST);
});

it('cream letters stand out from the bar, even over white ground', () => {
  const [red, green, blue, share] = valueOf('bar').match(/\d+/g)!.map(Number);
  const overWhite = [red!, green!, blue!].map((part) => part + (255 - part) * (1 - share! / 100));
  expect(contrast(colour('cream'), overWhite as unknown as Rgb)).toBeGreaterThanOrEqual(
    LEAST_CONTRAST,
  );
});
