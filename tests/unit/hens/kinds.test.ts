import { describe, expect, it } from 'vitest';
import { kindsFor } from '../../../src/logic/hens/kinds';
import {
  HEN_SPEED_LIMIT,
  HEN_SPEEDS,
  MODE_SECONDS,
  PECK_AT_LEAST_EVERY_SECONDS,
} from '../../../src/logic/hens/rules';

const counted = (count: number) => {
  const kinds = kindsFor(count, () => 0.3);
  return ['wanderer', 'dawdler', 'sprinter', 'shy'].map(
    (kind) => kinds.filter((each) => each === kind).length,
  );
};

describe('the four kinds', () => {
  it.each([
    [5, [2, 1, 1, 1]],
    [6, [3, 1, 1, 1]],
    [8, [4, 2, 1, 1]],
    [30, [12, 6, 6, 6]],
  ])('%i hens are mixed %j', (count, mix) => {
    expect(counted(count)).toEqual(mix);
  });

  it('stand in places that the random source chooses', () => {
    const orders = [0, 0.5, 0.99].map((draw) => kindsFor(5, () => draw).join());
    expect(new Set(orders).size).toBe(3);
  });

  it('are all slower than the limit and peck often enough', () => {
    for (const speed of Object.values(HEN_SPEEDS)) expect(speed).toBeLessThan(HEN_SPEED_LIMIT);
    for (const spans of Object.values(MODE_SECONDS)) {
      const longest = spans.walk[1] + spans.peck[1] + spans.stand[1];
      expect(longest).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
    }
  });
});
