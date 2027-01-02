import { describe, expect, it } from 'vitest';
import { orderAfter } from '../../../src/logic/market-tops/market';

describe('the next order', () => {
  it.each([
    [0, 110, 6, 48, 0],
    [5, 130, 14, 43, 2],
    [10, 150, 22, 38, 3],
    [1000, 150, 22, 38, 3],
  ])(
    'after %i sold turns at %i degrees a second, is %i rough, with a ring %i wide and %i knots',
    (sold, degreesPerSecond, roughness, ringWidth, knots) => {
      expect(orderAfter(sold)).toEqual({ degreesPerSecond, roughness, ringWidth, knots });
    },
  );

  it('brings a knot more at the first, fourth and ninth sale', () => {
    const knots = Array.from({ length: 11 }, (_, sold) => orderAfter(sold).knots);
    expect(knots).toEqual([0, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3]);
  });
});
