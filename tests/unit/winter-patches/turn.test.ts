import { describe, expect, it } from 'vitest';
import { oneOf, type Place } from '../../../src/logic/winter-patches/pieces';
import { EMPTY_QUILT, fits, linesFinishedBy, SIDE } from '../../../src/logic/winter-patches/quilt';
import {
  createTable,
  layPiece,
  type OfferIndex,
  type Table,
} from '../../../src/logic/winter-patches/turn';
import { quiltOf, rowPiece, seeded } from './support';

const PLACES = Array.from({ length: SIDE ** 2 }, (_, index) => ({
  x: index % SIDE,
  y: Math.floor(index / SIDE),
}));
const ALMOST_FULL_ROW = quiltOf('000000.');
const CORNER = { x: 6, y: 0 };

function tableWith(changes: Partial<Table>): Table {
  const offers = [rowPiece(1, 0, 0), rowPiece(2, 1, 1), rowPiece(3, 2, 2)] as const;
  return { ...createTable(seeded(1)), offers, sign: { x: 3, y: 3 }, ...changes };
}

function lay(changes: Partial<Table>, at: Place, offer: OfferIndex = 0) {
  const turn = layPiece(tableWith(changes), offer, at, seeded(5));
  return { ...turn, types: turn.happened.map(({ type }) => type) };
}

describe('laying a piece', () => {
  it('takes its squares and offers a new piece in its place only', () => {
    const { table, types } = lay({}, { x: 2, y: 4 }, 1);
    expect(table.quilt[4]).toEqual([null, null, 1, 1, null, null, null]);
    expect(table.offers.map(({ id }) => id)).toEqual([0, 3, 2]);
    expect(table).toMatchObject({ laid: 1, nextId: 4, piecesToKnot: 5, sign: { x: 3, y: 3 } });
    expect(types).toEqual(['laid']);
  });

  it.each([
    ['taken', { x: 5, y: 0 }],
    ['outside', { x: 7, y: 3 }],
  ])('changes nothing on a square that is %s', (_, at) => {
    const before = tableWith({ quilt: ALMOST_FULL_ROW });
    const { table, happened } = layPiece(before, 0, at, seeded(5));
    expect(table).toBe(before);
    expect(happened).toEqual([
      { type: 'refused', offer: 0, piece: before.offers[0], squares: [at] },
    ]);
  });

  it('counts each finished row and column, then loosens knots', () => {
    const quilt = quiltOf(
      '00000k.',
      '.k....1',
      '......2',
      '......0',
      '......1',
      '......2',
      '......0',
    );
    const { table, types } = lay({ quilt, score: 4 }, CORNER);
    expect(table.score).toBe(6);
    expect(table.quilt).toEqual(EMPTY_QUILT);
    expect(types).toEqual(['laid', 'finished', 'loosened']);
  });
});

describe('the sign and its knot', () => {
  it('ties the knot into the shown square with the last piece of a count', () => {
    const { table, types } = lay({ piecesToKnot: 1, laid: 9 }, { x: 0, y: 0 });
    expect(table.quilt[3]![3]).toBe('knot');
    expect(table.sign).not.toEqual({ x: 3, y: 3 });
    expect(table.piecesToKnot).toBe(5);
    expect(types).toEqual(['laid', 'knot', 'signMoved']);
  });

  it.each([
    [4, 3],
    [1, 1],
  ])('moves when it is covered, and a count of %i becomes %i', (before, after) => {
    const { table, types } = lay({ piecesToKnot: before }, { x: 3, y: 3 });
    expect(table.sign).not.toEqual({ x: 3, y: 3 });
    expect(table.quilt[table.sign.y]![table.sign.x]).toBeNull();
    expect(table.piecesToKnot).toBe(after);
    expect(table.quilt.flat()).not.toContain('knot');
    expect(types).toEqual(['laid', 'signMoved']);
  });

  it('stays when the piece that covers it also clears it', () => {
    const { table, types } = lay({ quilt: ALMOST_FULL_ROW, sign: CORNER }, CORNER);
    expect(table).toMatchObject({ sign: CORNER, piecesToKnot: 5 });
    expect(types).toEqual(['laid', 'finished']);
  });

  it('ties the knot into a square covered and cleared by the last piece', () => {
    const { table } = lay({ quilt: ALMOST_FULL_ROW, sign: CORNER, piecesToKnot: 1 }, CORNER);
    expect(table.quilt[0]).toEqual([null, null, null, null, null, null, 'knot']);
  });

  it('finishes a row with a knot and counts it', () => {
    const changes = { quilt: ALMOST_FULL_ROW, sign: CORNER, piecesToKnot: 1 };
    const { table, types } = lay(changes, { x: 2, y: 5 });
    expect(table.score).toBe(1);
    expect(table.quilt[0]).toEqual(EMPTY_QUILT[0]);
    expect(types).toEqual(['laid', 'knot', 'finished', 'signMoved']);
  });
});

describe('the end', () => {
  const quiltWith = (sixthRow: string) =>
    quiltOf('.10.010', '0.01.01', '10.10.1', '010.01.', '.010.10', sixthRow, '01.010.');
  const offers = [rowPiece(1, 0, 0), rowPiece(2, 1, 1), rowPiece(2, 1, 2)] as const;
  const drawingAPair = () => {
    const numbers = [0.9, 0.12, 0];
    return () => numbers.shift() ?? 0;
  };
  const isStuckAfter = (changes: Partial<Table>) =>
    layPiece(tableWith({ offers, ...changes }), 0, { x: 0, y: 0 }, drawingAPair()).table.stuck;

  it('has not come while there is one place left', () => {
    expect(isStuckAfter({ quilt: quiltWith('1.010..') })).toBe(false);
  });

  it('comes when none of the three fits any more', () => {
    expect(isStuckAfter({ quilt: quiltWith('1.010.0') })).toBe(true);
  });

  it('comes when a knot takes the last place', () => {
    const quilt = quiltWith('1.010..');
    expect(isStuckAfter({ quilt, sign: { x: 6, y: 5 }, piecesToKnot: 1 })).toBe(true);
  });
});

describe('whole rounds', () => {
  const MOST_PIECES = 3000;

  function piecesLaid(seed: number, finishesRows: boolean): number {
    const random = seeded(seed);
    let table = createTable(random);
    while (!table.stuck && table.laid < MOST_PIECES) {
      const { quilt, offers } = table;
      const moves = ([0, 1, 2] as const).flatMap((offer) =>
        PLACES.filter((at) => fits(quilt, offers[offer], at)).map((at) => ({
          offer,
          at,
          lines: finishesRows ? linesFinishedBy(quilt, offers[offer], at).length : 0,
        })),
      );
      const most = Math.max(...moves.map(({ lines }) => lines));
      const best = moves.filter(({ lines }) => lines === most);
      const { offer, at } = oneOf(best, random);
      table = layPiece(table, offer, at, random).table;
    }
    return table.laid;
  }

  it('end, and last longer for a player who finishes rows when it can', () => {
    const middleOf = (finishesRows: boolean) => {
      const laid = Array.from({ length: 50 }, (_, seed) => piecesLaid(seed, finishesRows));
      expect(Math.max(...laid)).toBeLessThan(MOST_PIECES);
      return laid.sort((a, b) => a - b)[25]!;
    };
    expect(middleOf(true)).toBeGreaterThan(middleOf(false));
  });
});
