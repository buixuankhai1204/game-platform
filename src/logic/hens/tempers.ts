import type { Span } from './kinds';

export type Temper = 'calm' | 'lively' | 'wild';

export interface Manner {
  walksLast: number;
  stopsLast: number;
  waysLookedAt: number;
  onTheWay?: { pace: Span; turnEvery: Span; widestTurn: number };
}

const QUARTER = Math.PI / 2;
const THIRD = (2 * Math.PI) / 3;

export const UNEASY: Manner = {
  walksLast: 1.5,
  stopsLast: 0.3,
  waysLookedAt: 2,
  onTheWay: { pace: [1.5, 2.4], turnEvery: [0.4, 1], widestTurn: THIRD },
};

export const MANNERS: Record<Temper, Manner> = {
  calm: { walksLast: 1, stopsLast: 1, waysLookedAt: 1 },
  lively: {
    walksLast: 2,
    stopsLast: 0.6,
    waysLookedAt: 2,
    onTheWay: { pace: [0.8, 1.6], turnEvery: [0.7, 1.8], widestTurn: QUARTER },
  },
  wild: {
    walksLast: 3,
    stopsLast: 0.4,
    waysLookedAt: 3,
    onTheWay: { pace: [0.9, 2.2], turnEvery: [0.5, 1.3], widestTurn: THIRD },
  },
};
