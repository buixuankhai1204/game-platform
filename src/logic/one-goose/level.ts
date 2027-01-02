const FEWEST_FOR_A_FALL = 2;
const FEWEST_FOR_TWO_FALLS = 8;
const FEWEST_FOR_WIND = 4;
const STAGE = 20;

export interface Level {
  readonly flockSpeed: number;
  readonly gap: number;
  readonly cloudSpeed: number;
  readonly falls: number;
  readonly windy: boolean;
}

export function levelAfter(joined: number): Level {
  return {
    flockSpeed: evenly(joined, 560, 800, 860),
    gap: evenly(joined, 290, 220, 205),
    cloudSpeed: evenly(joined, 55, 110, 140),
    falls: joined < FEWEST_FOR_A_FALL ? 0 : joined < FEWEST_FOR_TWO_FALLS ? 1 : 2,
    windy: joined >= FEWEST_FOR_WIND,
  };
}

function evenly(joined: number, first: number, middle: number, last: number): number {
  if (joined <= STAGE) return first + ((middle - first) * joined) / STAGE;
  return middle + ((last - middle) * Math.min(joined - STAGE, STAGE)) / STAGE;
}
