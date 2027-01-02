export const DEW_AT_START_MS = 45_000;
export const MOST_DEW_MS = 60_000;
export const MENDED_SHOWN_MS = 900;

const FIRST_DEW_BACK_MS = 16_000;
const LESS_DEW_EACH_WEB_MS = 500;
const LEAST_DEW_BACK_MS = 8_000;

export interface WebSize {
  readonly fromWeb: number;
  readonly knots: number;
  readonly threads: number;
  readonly onTwigs: number;
  readonly turns: number;
  readonly tangles: number;
}

export const WEB_SIZES: readonly WebSize[] = [
  { fromWeb: 1, knots: 6, threads: 8, onTwigs: 2, turns: 2, tangles: 3 },
  { fromWeb: 2, knots: 7, threads: 10, onTwigs: 2, turns: 3, tangles: 5 },
  { fromWeb: 3, knots: 8, threads: 12, onTwigs: 3, turns: 4, tangles: 7 },
  { fromWeb: 5, knots: 9, threads: 14, onTwigs: 3, turns: 5, tangles: 10 },
  { fromWeb: 7, knots: 10, threads: 16, onTwigs: 3, turns: 6, tangles: 12 },
  { fromWeb: 9, knots: 11, threads: 18, onTwigs: 3, turns: 7, tangles: 15 },
  { fromWeb: 11, knots: 12, threads: 20, onTwigs: 4, turns: 8, tangles: 18 },
  { fromWeb: 13, knots: 13, threads: 22, onTwigs: 4, turns: 9, tangles: 21 },
  { fromWeb: 16, knots: 14, threads: 24, onTwigs: 4, turns: 10, tangles: 24 },
];

export function sizeOfWeb(webNumber: number): WebSize {
  return WEB_SIZES.filter(({ fromWeb }) => webNumber >= fromWeb).at(-1) ?? WEB_SIZES[0]!;
}

export function dewBackMs(webNumber: number): number {
  const less = (webNumber - 1) * LESS_DEW_EACH_WEB_MS;
  return Math.max(LEAST_DEW_BACK_MS, FIRST_DEW_BACK_MS - less);
}
