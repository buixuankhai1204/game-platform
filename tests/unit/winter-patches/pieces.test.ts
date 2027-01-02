import { describe, expect, it } from 'vitest';
import {
  drawPiece,
  LARGE_SHAPES,
  oneOf,
  SMALL_SHAPES,
} from '../../../src/logic/winter-patches/pieces';

const drawing =
  (...numbers: number[]) =>
  () =>
    numbers.shift()!;

describe('the pieces', () => {
  it('come in 9 small and 17 large shapes, no two alike', () => {
    const shapes = [...SMALL_SHAPES, ...LARGE_SHAPES];
    expect(SMALL_SHAPES).toHaveLength(9);
    expect(LARGE_SHAPES).toHaveLength(17);
    expect(new Set(shapes.map((cells) => JSON.stringify(cells))).size).toBe(26);
    expect(Math.max(...SMALL_SHAPES.map((cells) => cells.length))).toBe(3);
    expect(Math.min(...LARGE_SHAPES.map((cells) => cells.length))).toBe(4);
  });

  it('are large below the share of the winter and small from it on', () => {
    expect(drawPiece(0, 0, drawing(0.19, 0, 0)).cells).toBe(LARGE_SHAPES[0]);
    expect(drawPiece(0, 0, drawing(0.2, 0, 0)).cells).toBe(SMALL_SHAPES[0]);
    expect(drawPiece(0, 40, drawing(0.59, 0.999, 0)).cells).toBe(LARGE_SHAPES[16]);
  });

  it.each([
    [0, 0],
    [0.34, 1],
    [0.99, 2],
  ])('draw the number %f as pattern %i', (number, pattern) => {
    expect(drawPiece(7, 0, drawing(0.9, 0, number))).toMatchObject({ id: 7, pattern });
  });

  it.each([-1, 1, 5, NaN, Infinity])('are drawn even when the number is %f', (number) => {
    expect(['a', 'b', 'c']).toContain(oneOf(['a', 'b', 'c'], () => number));
  });
});
