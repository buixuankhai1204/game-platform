import { PLACES, type Piece } from '../../../src/logic/market-tops/wood';

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function pieceOf(radius: number, changes: Partial<Piece> = {}): Piece {
  const wood = Array.from({ length: PLACES }, () => radius);
  return { wood, knots: [], inner: 150, outer: 190, degreesPerSecond: 150, turned: 0, ...changes };
}
