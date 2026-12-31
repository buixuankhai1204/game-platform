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
const LESS_EACH_TWO_MOTHS_MS = 1_000;
const SLOWER_FROM_MOTH = 15;
const BACK_FROM_THERE_MS = 5_000;
const LESS_EACH_FIVE_MOTHS_MS = 1_000;
const LEAST_BACK_MS = 2_000;

export function candleBackMs(moth: number): number {
  if (moth < SLOWER_FROM_MOTH)
    return MOST_BACK_MS - Math.floor((moth - 1) / 2) * LESS_EACH_TWO_MOTHS_MS;
  const fivesSince = Math.floor((moth - SLOWER_FROM_MOTH) / 5);
  return Math.max(LEAST_BACK_MS, BACK_FROM_THERE_MS - fivesSince * LESS_EACH_FIVE_MOTHS_MS);
}
