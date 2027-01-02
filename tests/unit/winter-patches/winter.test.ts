import { describe, expect, it } from 'vitest';
import { winterAfter } from '../../../src/logic/winter-patches/winter';

describe('the winter', () => {
  it.each([
    [0, 0.2, 6],
    [1, 0.21, 6],
    [9, 0.29, 6],
    [10, 0.3, 5],
    [19, 0.39, 5],
    [20, 0.4, 4],
    [29, 0.49, 4],
    [30, 0.5, 3],
    [40, 0.6, 3],
    [41, 0.6, 3],
    [3000, 0.6, 3],
  ])('after %i pieces has a share of large ones of %f and a knot every %i', (laid, share, knot) => {
    expect(winterAfter(laid).largeShare).toBeCloseTo(share);
    expect(winterAfter(laid).piecesBetweenKnots).toBe(knot);
  });
});
