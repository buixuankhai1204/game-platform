import type { Place } from './pieces';
import {
  distanceTo,
  SIDE,
  squareAt,
  withSquares,
  type Line,
  type Quilt,
  type Square,
} from './quilt';
import type { Happening } from './turn';

export interface Strip {
  readonly line: Line;
  readonly squares: readonly Square[];
}

export interface Strand {
  readonly knot: Place;
  readonly line: Line;
}

export interface CutFree {
  readonly strips: readonly Strip[];
  readonly strands: readonly Strand[];
}

export function placesIn({ along, index }: Line): Place[] {
  return Array.from({ length: SIDE }, (_, nth) =>
    along === 'row' ? { x: nth, y: index } : { x: index, y: nth },
  );
}

export function cutFree(before: Quilt, happened: readonly Happening[]): CutFree {
  let quilt = before;
  let lines: readonly Line[] = [];
  const strips: Strip[] = [];
  const strands: Strand[] = [];
  for (const happening of happened) {
    const { type, squares } = happening;
    if (type === 'laid') quilt = withSquares(quilt, squares, happening.piece.pattern);
    if (type === 'knot') quilt = withSquares(quilt, squares, 'knot');
    if (type === 'finished') {
      lines = happening.lines;
      for (const line of lines)
        strips.push({ line, squares: placesIn(line).map((at) => squareAt(quilt, at) ?? null) });
    }
    if (type === 'loosened')
      for (const knot of squares)
        for (const line of lines
          .filter((line) => line.singlePattern && distanceTo(line, knot) === 1)
          .slice(0, 1))
          strands.push({ knot, line });
    if (type === 'finished' || type === 'loosened') quilt = withSquares(quilt, squares, null);
  }
  return { strips, strands };
}
