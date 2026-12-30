import { describe, expect, it } from 'vitest';
import { levelPage, rowStep } from '../../../src/logic/hens/level-pages';

const numbers = (reached: number, page?: number) =>
  levelPage(reached, {}, page).levels.map(({ level }) => level);
const from = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

describe('levelPage', () => {
  it.each([
    { reached: 1, pages: 1, first: 1 },
    { reached: 12, pages: 1, first: 1 },
    { reached: 13, pages: 2, first: 13 },
    { reached: 30, pages: 3, first: 25 },
  ])('opens on the last of $pages pages with level $reached reached', ({ reached, ...last }) => {
    const { page, pages } = levelPage(reached, {});
    expect([page, pages]).toEqual([last.pages, last.pages]);
    expect(numbers(reached)).toEqual(from(last.first, reached));
  });

  it('shows every level once, 12 to a page', () => {
    expect([1, 2, 3].map((page) => numbers(30, page))).toEqual([
      from(1, 12),
      from(13, 24),
      from(25, 30),
    ]);
  });

  it('stays on the first and the last page when turned further', () => {
    expect(levelPage(30, {}, 0)).toEqual(levelPage(30, {}, 1));
    expect(levelPage(30, {}, 4)).toEqual(levelPage(30, {}, 3));
  });

  it('gives each level its own best time, and none to a level never won', () => {
    const { levels } = levelPage(14, { 2: 30_000, 13: 41_500 });
    expect(levels).toEqual([
      { level: 13, best: 41_500 },
      { level: 14, best: undefined },
    ]);
  });
});

it('steps a row up or down, to the last level of a shorter row, and out of the grid', () => {
  expect(rowStep(1, 5, 3, 1)).toBe(4);
  expect(rowStep(4, 5, 3, -1)).toBe(1);
  expect(rowStep(2, 5, 3, 1)).toBe(4);
  expect(rowStep(3, 5, 3, 1)).toBeNull();
  expect(rowStep(1, 5, 3, -1)).toBeNull();
});
