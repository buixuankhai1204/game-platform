import type { Pattern, Piece } from '../../../src/logic/winter-patches/pieces';
import { SIDE, type Quilt, type Square } from '../../../src/logic/winter-patches/quilt';

const SQUARES: Record<string, Square> = { '0': 0, '1': 1, '2': 2, k: 'knot', '.': null };

export function quiltOf(...rows: string[]): Quilt {
  return Array.from({ length: SIDE }, (_, y) =>
    [...(rows[y] ?? '.......')].map((mark) => SQUARES[mark]!),
  );
}

export function rowPiece(length: number, pattern: Pattern = 0, id = 90): Piece {
  return { id, pattern, cells: Array.from({ length }, (_, x) => ({ x, y: 0 })) };
}

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
