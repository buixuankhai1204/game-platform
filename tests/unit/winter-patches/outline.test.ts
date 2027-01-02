import { expect, test } from 'vitest';
import { inset, outlineOf } from '../../../src/logic/winter-patches/outline';
import { LARGE_SHAPES, SMALL_SHAPES } from '../../../src/logic/winter-patches/pieces';

const areaOf = (corners: readonly { x: number; y: number }[]) =>
  corners.reduce((sum, { x, y }, nth) => {
    const next = corners[(nth + 1) % corners.length]!;
    return sum + (x * next.y - next.x * y) / 2;
  }, 0);

test('the outline of every piece goes once round all of its squares', () => {
  for (const cells of [...SMALL_SHAPES, ...LARGE_SHAPES])
    expect(areaOf(outlineOf(cells))).toBe(cells.length);
});

test('a seam lies inside the piece at outer and at inner corners', () => {
  const corner = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ];
  expect(inset(outlineOf(corner), 0.25)).toEqual([
    { x: 0.25, y: 0.25 },
    { x: 1.75, y: 0.25 },
    { x: 1.75, y: 0.75 },
    { x: 0.75, y: 0.75 },
    { x: 0.75, y: 1.75 },
    { x: 0.25, y: 1.75 },
  ]);
});
