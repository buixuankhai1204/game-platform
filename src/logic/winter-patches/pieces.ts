import { winterAfter } from './winter';

export type Random = () => number;
export type Pattern = 0 | 1 | 2;

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Piece {
  readonly id: number;
  readonly cells: readonly Place[];
  readonly pattern: Pattern;
}

const PATTERNS: readonly Pattern[] = [0, 1, 2];

export const SMALL_SHAPES = [
  '#',
  '##',
  '#/#',
  '###',
  '#/#/#',
  '##/#.',
  '##/.#',
  '#./##',
  '.#/##',
].map(cellsOf);

export const LARGE_SHAPES = [
  '##/##',
  '####',
  '#/#/#/#',
  '#../###',
  '..#/###',
  '###/#..',
  '###/..#',
  '##./.##',
  '.##/##.',
  '.#./###',
  '###/.#.',
  '###/###',
  '##/##/##',
  '#####',
  '#/#/#/#/#',
  '###/#../#..',
  '###/..#/..#',
].map(cellsOf);

export function drawPiece(id: number, laid: number, random: Random): Piece {
  const shapes = random() < winterAfter(laid).largeShare ? LARGE_SHAPES : SMALL_SHAPES;
  return { id, cells: oneOf(shapes, random), pattern: oneOf(PATTERNS, random) };
}

export function sizeOf({ cells }: Piece) {
  return {
    across: Math.max(...cells.map(({ x }) => x)) + 1,
    down: Math.max(...cells.map(({ y }) => y)) + 1,
  };
}

export function oneOf<T>(choices: readonly T[], random: Random): T {
  const drawn = Math.floor(random() * choices.length) || 0;
  return choices[Math.min(choices.length - 1, Math.max(0, drawn))]!;
}

function cellsOf(drawing: string): readonly Place[] {
  return drawing
    .split('/')
    .flatMap((row, y) => [...row].flatMap((mark, x) => (mark === '#' ? [{ x, y }] : [])));
}
