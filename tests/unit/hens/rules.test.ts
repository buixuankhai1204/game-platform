import { describe, expect, it } from 'vitest';
import { HEN_SPEEDS, HEN_SPEED_LIMIT, hensIn } from '../../../src/logic/hens/rules';

describe('hensIn', () => {
  it.each([
    [1, 5],
    [2, 6],
    [25, 29],
    [26, 30],
    [27, 30],
  ])('puts %i -> %i hens in the yard', (level, hens) => {
    expect(hensIn(level)).toBe(hens);
  });
});

describe('hen speeds', () => {
  it('stay under the limit, so the farmer can catch any hen', () => {
    expect(Math.max(...Object.values(HEN_SPEEDS))).toBeLessThan(HEN_SPEED_LIMIT);
  });
});
