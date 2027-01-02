import { drawPiece, type Piece, type Place, type Random } from './pieces';
import {
  drawEmptyPlace,
  EMPTY_QUILT,
  fits,
  fitsAnywhere,
  isEmpty,
  sew,
  squaresUnder,
  type Line,
  type Quilt,
  type Sewn,
} from './quilt';
import { winterAfter } from './winter';

export type OfferIndex = 0 | 1 | 2;

export interface Table {
  readonly quilt: Quilt;
  readonly offers: readonly [Piece, Piece, Piece];
  readonly sign: Place;
  readonly piecesToKnot: number;
  readonly laid: number;
  readonly score: number;
  readonly nextId: number;
  readonly stuck: boolean;
}

interface Event<Type> {
  readonly type: Type;
  readonly squares: readonly Place[];
}

export type Happening =
  | (Event<'laid' | 'refused'> & { readonly offer: OfferIndex; readonly piece: Piece })
  | (Event<'finished'> & { readonly lines: readonly Line[] })
  | Event<'loosened' | 'knot' | 'signMoved'>;

export interface Turn {
  readonly table: Table;
  readonly happened: readonly Happening[];
}

export function createTable(random: Random): Table {
  return {
    quilt: EMPTY_QUILT,
    offers: [drawPiece(0, 0, random), drawPiece(1, 0, random), drawPiece(2, 0, random)],
    sign: drawEmptyPlace(EMPTY_QUILT, random),
    piecesToKnot: winterAfter(0).piecesBetweenKnots,
    laid: 0,
    score: 0,
    nextId: 3,
    stuck: false,
  };
}

export function layPiece(table: Table, offer: OfferIndex, at: Place, random: Random): Turn {
  const piece = table.offers[offer];
  const squares = squaresUnder(piece, at);
  if (!fits(table.quilt, piece, at)) {
    return { table, happened: [{ type: 'refused', offer, piece, squares }] };
  }
  const laid = table.laid + 1;
  const offers: [Piece, Piece, Piece] = [...table.offers];
  offers[offer] = drawPiece(table.nextId, laid, random);

  const patched = sew(table.quilt, squares, piece.pattern);
  const piecesLeft = table.piecesToKnot - 1;
  const signCovered = !isEmpty(patched.quilt, table.sign);
  const knotDue = piecesLeft === 0 && !signCovered;
  const knotted = knotDue ? sew(patched.quilt, [table.sign], 'knot') : undefined;
  const { quilt } = knotted ?? patched;
  const signMoves = signCovered || knotDue;
  const sign = signMoves ? drawEmptyPlace(quilt, random) : table.sign;
  const happened: Happening[] = [{ type: 'laid', offer, piece, squares }, ...clearingOf(patched)];
  if (knotted) happened.push({ type: 'knot', squares: [table.sign] }, ...clearingOf(knotted));
  if (signMoves) happened.push({ type: 'signMoved', squares: [sign] });
  return {
    table: {
      quilt,
      offers,
      sign,
      piecesToKnot: knotDue ? winterAfter(laid).piecesBetweenKnots : Math.max(1, piecesLeft),
      laid,
      score: table.score + patched.lines.length + (knotted?.lines.length ?? 0),
      nextId: table.nextId + 1,
      stuck: !offers.some((offered) => fitsAnywhere(quilt, offered)),
    },
    happened,
  };
}

function clearingOf({ lines, cleared, loosened }: Sewn): Happening[] {
  return [
    ...(lines.length > 0 ? [{ type: 'finished' as const, lines, squares: cleared }] : []),
    ...(loosened.length > 0 ? [{ type: 'loosened' as const, squares: loosened }] : []),
  ];
}
