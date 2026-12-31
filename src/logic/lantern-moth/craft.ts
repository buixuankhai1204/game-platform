export interface Craft {
  readonly rings: number;
  readonly gap: number;
  readonly pairs: number;
}

export function craftAfter(freed: number): Craft {
  return {
    rings: freed < 2 ? 2 : freed < 6 ? 3 : 4,
    gap: freed < 4 ? 5 : freed < 10 ? 4 : 3,
    pairs: freed < 3 ? 0 : freed < 8 ? 1 : 2,
  };
}

const MOST_BACK_MS = 12_000;
const LEAST_BACK_MS = 5_000;
const LESS_EACH_TWO_MOTHS_MS = 1_000;

export function candleBackMs(moth: number): number {
  const twosBefore = Math.floor((moth - 1) / 2);
  return Math.max(LEAST_BACK_MS, MOST_BACK_MS - twosBefore * LESS_EACH_TWO_MOTHS_MS);
}
