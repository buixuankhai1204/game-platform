import { describe, expect, it } from 'vitest';
import {
  drawEmptyPlace,
  EMPTY_QUILT,
  fits,
  linesFinishedBy,
  nearestPlace,
  sew,
} from '../../../src/logic/winter-patches/quilt';
import { quiltOf, rowPiece } from './support';

const EMPTY = '.......';

describe('the squares under a piece', () => {
  it.each([
    [-0.4, -0.4, 0, 0, true],
    [-0.6, 0, -1, 0, false],
    [0, -0.6, 0, -1, false],
    [4.4, 6.4, 4, 6, true],
    [4.6, 0, 5, 0, false],
    [0, 6.6, 0, 7, false],
    [2.6, 3.4, 3, 3, true],
  ])('at %f, %f start at %i, %i', (x, y, column, row, onQuilt) => {
    const place = nearestPlace({ x, y });
    expect(place).toEqual({ x: column, y: row });
    expect(fits(EMPTY_QUILT, rowPiece(3), place)).toBe(onQuilt);
  });

  it('have to be empty, and a knot is not', () => {
    const quilt = quiltOf('..1..k.');
    const pair = rowPiece(2);
    const fitting = [0, 1, 2, 3, 4, 5].filter((x) => fits(quilt, pair, { x, y: 0 }));
    expect(fitting).toEqual([0, 3]);
  });
});

describe('finished rows and columns', () => {
  it('are none while a square is empty', () => {
    const quilt = quiltOf('00000..');
    const sewn = sew(quilt, [{ x: 5, y: 0 }], 0);
    expect(sewn).toMatchObject({ lines: [], cleared: [], loosened: [] });
    expect(sewn.quilt[0]).toEqual([0, 0, 0, 0, 0, 0, null]);
  });

  it('are cleared together when they cross, and the rest stays', () => {
    const quilt = quiltOf(
      '01201.2',
      '1....1.',
      '.....2.',
      '.....0.',
      '.....1.',
      '.....2.',
      '.....0.',
    );
    const sewn = sew(quilt, [{ x: 5, y: 0 }], 2);
    expect(sewn.lines.map(({ along, index }) => [along, index])).toEqual([
      ['row', 0],
      ['column', 5],
    ]);
    expect(sewn.cleared).toHaveLength(13);
    expect(sewn.quilt).toEqual(quiltOf(EMPTY, '1......'));
  });

  it('are several for one piece', () => {
    const row = '012..12';
    const quilt = quiltOf(EMPTY, row, row, row);
    const places = [1, 2, 3].flatMap((y) => [3, 4].map((x) => ({ x, y })));
    const sewn = sew(quilt, places, 1);
    expect(sewn.lines).toHaveLength(3);
    expect(sewn.quilt).toEqual(EMPTY_QUILT);
  });

  it('are named before the piece is laid, and only where it fits', () => {
    const quilt = quiltOf(EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, '0000...');
    expect(linesFinishedBy(quilt, rowPiece(3), { x: 4, y: 6 })).toEqual([
      { along: 'row', index: 6, singlePattern: true },
    ]);
    expect(linesFinishedBy(quilt, rowPiece(3), { x: 4, y: 5 })).toEqual([]);
    expect(linesFinishedBy(quilt, rowPiece(4), { x: 3, y: 6 })).toEqual([]);
  });
});

describe('knots beside a finished row', () => {
  const loosenedBy = (row: string) => {
    const quilt = quiltOf('k......', '.k....k', row, '..k....', 'k......');
    return sew(quilt, [{ x: 6, y: 2 }], 0).loosened;
  };
  const beside = [
    { x: 1, y: 1 },
    { x: 6, y: 1 },
    { x: 2, y: 3 },
  ];

  it.each([
    ['one pattern', '000000.', beside],
    ['one pattern and a knot', '00k000.', beside],
    ['two patterns', '000001.', []],
  ])('with %s', (_, row, loosened) => {
    expect(loosenedBy(row)).toEqual(loosened);
  });

  it('stay when the row holds only knots', () => {
    const quilt = quiltOf('k......', 'kkkkkk.');
    const sewn = sew(quilt, [{ x: 6, y: 1 }], 'knot');
    expect(sewn.lines).toHaveLength(1);
    expect(sewn.loosened).toEqual([]);
  });

  it('come loose beside a column at the edge, and other cloth stays', () => {
    const rows = ['.k.....', '21.....', 'k......', '2......', '2k.....', '2.k....', '2.....k'];
    const sewn = sew(quiltOf(...rows), [{ x: 0, y: 0 }], 2);
    expect(sewn.loosened).toEqual([
      { x: 1, y: 0 },
      { x: 1, y: 4 },
    ]);
    const left = ['.......', '.1.....', '.......', '.......', '.......', '..k....', '......k'];
    expect(sewn.quilt).toEqual(quiltOf(...left));
  });

  it('are cleared, not loosened, when their own row is finished too', () => {
    const places = [0, 1].map((y) => ({ x: 6, y }));
    const sewn = sew(quiltOf('000000.', '00k000.'), places, 0);
    expect(sewn.cleared).toHaveLength(14);
    expect(sewn.loosened).toEqual([]);
  });
});

describe('an empty place', () => {
  it.each([0, 0.5, 1, NaN])('is drawn for the number %f', (number) => {
    const full = '0120120';
    const quilt = quiltOf(full, full, full, '01.0120', full, full, full);
    expect(drawEmptyPlace(quilt, () => number)).toEqual({ x: 2, y: 3 });
  });
});
