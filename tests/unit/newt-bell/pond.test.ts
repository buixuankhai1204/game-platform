import { describe, expect, it } from 'vitest';
import { pondAt } from '../../../src/logic/newt-bell/pond';

describe('pond', () => {
  it.each([
    [0, [3, 3, 0.3, 10, 0.005, 15, 24]],
    [125, [2.6, 4.5, 0.55, 16, 0.0085, 20, 17]],
    [250, [2.2, 6, 0.8, 22, 0.012, 25, 10]],
    [400, [2.2, 6, 0.8, 22, 0.0162, 70, 10]],
    [500, [2.2, 6, 0.8, 27, 0.019, 100, 10]],
  ])('is at %i m as the table says', (depth, expected) => {
    const pond = pondAt(depth);
    const { sinkSpeed, riseSpeed, tip, push, leak, bubbleGap, currentGap } = pond;
    const values = [sinkSpeed, riseSpeed, tip, push, leak, bubbleGap, currentGap];
    values.forEach((value, index) => expect(value).toBeCloseTo(expected[index] ?? NaN, 9));
  });
});
