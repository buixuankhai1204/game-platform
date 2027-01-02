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
  });

  it('have as many squares as the design lists', () => {
    const sizesOf = (shapes: typeof SMALL_SHAPES) => shapes.map((cells) => cells.length).sort();
    expect(sizesOf(SMALL_SHAPES)).toEqual([1, 2, 2, 3, 3, 3, 3, 3, 3]);
    expect(sizesOf(LARGE_SHAPES)).toEqual([...Array(11).fill(4), ...Array(4).fill(5), 6, 6]);
  });

  it('each hang together and start at the left and the top', () => {
    for (const cells of [...SMALL_SHAPES, ...LARGE_SHAPES]) {
      expect(Math.min(...cells.map(({ x }) => x))).toBe(0);
      expect(Math.min(...cells.map(({ y }) => y))).toBe(0);
      const reached = new Set(cells.slice(0, 1));
      for (const { x, y } of reached) {
        cells
          .filter((cell) => Math.abs(cell.x - x) + Math.abs(cell.y - y) === 1)
          .forEach((cell) => reached.add(cell));
      }
      expect(reached.size, JSON.stringify(cells)).toBe(cells.length);
    }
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
