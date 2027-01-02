export interface Winter {
  readonly largeShare: number;
  readonly piecesBetweenKnots: number;
}

const FIRST_LARGE_SHARE = 0.2;
const MORE_LARGE_EACH_PIECE = 0.01;
const MOST_LARGE_SHARE = 0.6;
const MOST_PIECES_BETWEEN_KNOTS = 6;
const FEWEST_PIECES_BETWEEN_KNOTS = 3;
const PIECES_UNTIL_QUICKER_KNOTS = 10;

export function winterAfter(laid: number): Winter {
  const quicker = Math.floor(laid / PIECES_UNTIL_QUICKER_KNOTS);
  return {
    largeShare: Math.min(MOST_LARGE_SHARE, FIRST_LARGE_SHARE + laid * MORE_LARGE_EACH_PIECE),
    piecesBetweenKnots: Math.max(FEWEST_PIECES_BETWEEN_KNOTS, MOST_PIECES_BETWEEN_KNOTS - quicker),
  };
}
