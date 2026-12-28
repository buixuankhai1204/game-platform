import { expect, it } from 'vitest';
import { collect, isWon } from '../../src/logic/round';

it('is won by the last coin, not before, and never in a room without coins', () => {
  const one = collect({ collected: 0, total: 2 });
  expect(isWon(one)).toBe(false);
  expect(isWon(collect(one))).toBe(true);
  expect(isWon({ collected: 0, total: 0 })).toBe(false);
});
