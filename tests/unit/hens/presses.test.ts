import { expect, it } from 'vitest';
import { isDoublePress } from '../../../src/logic/hens/presses';

const at = (x: number, y: number, time: number) => ({ at: { x, y }, time });
const byKey = (time: number) => ({ at: null, time });

it.each([
  ['soon and at the same spot', at(100, 100, 1), at(110, 105, 1.25), true],
  ['too late', at(100, 100, 1), at(100, 100, 1.31), false],
  ['on another button', at(100, 100, 1), at(100, 156, 1.1), false],
  ['twice by key', byKey(1), byKey(1.2), true],
  ['twice by key, too late', byKey(1), byKey(1.4), false],
  ['by finger, then by key', at(0, 0, 1), byKey(1.1), false],
  ['by key, then by finger', byKey(1), at(0, 0, 1.1), false],
])('a press %s is a double press or not', (_, first, second, double) => {
  expect(isDoublePress(first, second)).toBe(double);
});
