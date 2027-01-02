import { oneOf, type Pattern, type Piece, type Place, type Random } from './pieces';

export const SIDE = 7;

export type Square = Pattern | 'knot' | null;
export type Quilt = readonly (readonly Square[])[];

export interface Line {
  readonly along: 'row' | 'column';
  readonly index: number;
  readonly singlePattern: boolean;
}

export interface Sewn {
  readonly quilt: Quilt;
  readonly lines: readonly Line[];
  readonly cleared: readonly Place[];
  readonly loosened: readonly Place[];
}

const INDICES = Array.from({ length: SIDE }, (_, index) => index);
const PLACES: readonly Place[] = INDICES.flatMap((y) => INDICES.map((x) => ({ x, y })));

export const EMPTY_QUILT: Quilt = INDICES.map(() => INDICES.map(() => null));

export function nearestPlace({ x, y }: Place): Place {
  return { x: Math.round(x) + 0, y: Math.round(y) + 0 };
}

export function squaresUnder(piece: Piece, at: Place): Place[] {
  return piece.cells.map(({ x, y }) => ({ x: at.x + x, y: at.y + y }));
}

export function fits(quilt: Quilt, piece: Piece, at: Place): boolean {
  return squaresUnder(piece, at).every((place) => isEmpty(quilt, place));
}

export function fitsAnywhere(quilt: Quilt, piece: Piece): boolean {
  return PLACES.some((at) => fits(quilt, piece, at));
}

export function linesFinishedBy(quilt: Quilt, piece: Piece, at: Place): Line[] {
  if (!fits(quilt, piece, at)) return [];
  return fullLines(withSquares(quilt, squaresUnder(piece, at), piece.pattern));
}

export function sew(quilt: Quilt, places: readonly Place[], square: Pattern | 'knot'): Sewn {
  const taken = withSquares(quilt, places, square);
  const lines = fullLines(taken);
  const cleared = PLACES.filter((place) => lines.some((line) => distanceTo(line, place) === 0));
  const loosened = PLACES.filter(
    (place) =>
      squareAt(taken, place) === 'knot' &&
      !cleared.includes(place) &&
      lines.some((line) => line.singlePattern && distanceTo(line, place) === 1),
  );
  return {
    quilt: withSquares(taken, [...cleared, ...loosened], null),
    lines,
    cleared,
    loosened,
  };
}

export function isEmpty(quilt: Quilt, place: Place): boolean {
  return squareAt(quilt, place) === null;
}

export function drawEmptyPlace(quilt: Quilt, random: Random): Place {
  return oneOf(
    PLACES.filter((place) => isEmpty(quilt, place)),
    random,
  );
}

export function squareAt(quilt: Quilt, { x, y }: Place): Square | undefined {
  return quilt[y]?.[x];
}

export function withSquares(quilt: Quilt, places: readonly Place[], square: Square): Quilt {
  const isChanged = (x: number, y: number) =>
    places.some((place) => place.x === x && place.y === y);
  return quilt.map((row, y) => row.map((old, x) => (isChanged(x, y) ? square : old)));
}

function fullLines(quilt: Quilt): Line[] {
  const rows = quilt.map((squares, index) => ({ along: 'row' as const, index, squares }));
  const columns = INDICES.map((index) => ({
    along: 'column' as const,
    index,
    squares: quilt.map((row) => row[index] ?? null),
  }));
  return [...rows, ...columns]
    .filter(({ squares }) => !squares.includes(null))
    .map(({ along, index, squares }) => ({
      along,
      index,
      singlePattern: new Set(squares.filter((square) => square !== 'knot')).size === 1,
    }));
}

export function distanceTo({ along, index }: Line, { x, y }: Place): number {
  return Math.abs((along === 'row' ? y : x) - index);
}
