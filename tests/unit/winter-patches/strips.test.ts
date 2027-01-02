import { expect, test } from 'vitest';
import { cutFree } from '../../../src/logic/winter-patches/strips';
import { layPiece, type Table } from '../../../src/logic/winter-patches/turn';
import { quiltOf, rowPiece } from './support';

const tableWith = (rows: string[], other: Partial<Table> = {}): Table => ({
  quilt: quiltOf(...rows),
  offers: [rowPiece(1), rowPiece(1), rowPiece(1)],
  sign: { x: 6, y: 6 },
  piecesToKnot: 5,
  laid: 0,
  score: 0,
  nextId: 3,
  stuck: false,
  ...other,
});
const cutBy = (table: Table, x: number, y: number) =>
  cutFree(table.quilt, layPiece(table, 0, { x, y }, () => 0).happened);

test('a strip holds what its row held, with the laid patch and a knot in it', () => {
  const { strips, strands } = cutBy(tableWith(['12k021.']), 6, 0);
  expect(strips.map(({ squares }) => squares)).toEqual([[1, 2, 'knot', 0, 2, 1, 0]]);
  expect(strands).toEqual([]);
});

test('a row and a column that cross both keep the square they share', () => {
  const { strips } = cutBy(tableWith(['.111111', ...Array<string>(6).fill('2......')]), 0, 0);
  expect(strips.map(({ squares }) => squares)).toEqual([
    [0, 1, 1, 1, 1, 1, 1],
    [0, 2, 2, 2, 2, 2, 2],
  ]);
});

test('a row of one cloth pulls at the knots on both sides of it', () => {
  const { strands } = cutBy(tableWith(['.k.....', '.000000', '....k..']), 0, 1);
  expect(strands.map(({ knot, line }) => [knot, line.index])).toEqual([
    [{ x: 1, y: 0 }, 1],
    [{ x: 4, y: 2 }, 1],
  ]);
});

test('a knot that fills a row is cut free with it', () => {
  const table = tableWith(['111111.'], { sign: { x: 6, y: 0 }, piecesToKnot: 1 });
  const { strips } = cutBy(table, 3, 3);
  expect(strips.map(({ squares }) => squares)).toEqual([[1, 1, 1, 1, 1, 1, 'knot']]);
});
