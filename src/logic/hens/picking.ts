import type { Vector } from '../movement';
import { PICK_GAP_SECONDS, REACH, TOUCH_REACH_PX } from './rules';

export interface Hen {
  id: number;
  place: Vector;
}

export interface HenOnScreen extends Hen {
  pixel: Vector;
}

export interface Round {
  hens: number;
  picked: readonly number[];
  lastPickAt: number | null;
  repeated: number | null;
}

export type Outcome = 'playing' | 'won' | 'lost';

const ROUNDING_SECONDS = 1e-9;

export function hasPassed(seconds: number, since: number, now: number): boolean {
  return now - since >= seconds - ROUNDING_SECONDS;
}

function apart(a: Vector, b: Vector): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearest<T>(items: readonly T[], distance: (item: T) => number, limit: number) {
  let found: T | undefined;
  let best = limit;
  for (const item of items) {
    const away = distance(item);
    if (away > best || (found !== undefined && away === best)) continue;
    found = item;
    best = away;
  }
  return found;
}

export function ringedHen<T extends Hen>(farmer: Vector, hens: readonly T[]): T | undefined {
  return nearest(hens, (hen) => apart(farmer, hen.place), REACH);
}

export function touchedHen<T extends HenOnScreen>(
  finger: Vector,
  farmer: Vector,
  hens: readonly T[],
): T | undefined {
  const meant = nearest(hens, (hen) => apart(finger, hen.pixel), TOUCH_REACH_PX);
  return meant && apart(farmer, meant.place) <= REACH ? meant : undefined;
}

export interface Marks {
  white: number | null;
  red: number | null;
  yellow: readonly number[];
}

export function marks(round: Round, ringed: number | undefined): Marks {
  const now = outcome(round);
  if (now === 'playing') return { white: ringed ?? null, red: null, yellow: [] };
  const yellow = now === 'lost' ? round.picked.filter((id) => id !== round.repeated) : [];
  return { white: null, red: round.repeated, yellow };
}

export function startRound(hens: number): Round {
  return { hens, picked: [], lastPickAt: null, repeated: null };
}

export function outcome(round: Round): Outcome {
  if (round.repeated !== null) return 'lost';
  return round.picked.length === round.hens ? 'won' : 'playing';
}

export function pick(round: Round, hen: number, time: number): Round {
  if (outcome(round) !== 'playing') return round;
  if (round.lastPickAt !== null && !hasPassed(PICK_GAP_SECONDS, round.lastPickAt, time)) {
    return round;
  }
  if (round.picked.includes(hen)) return { ...round, lastPickAt: time, repeated: hen };
  return { ...round, lastPickAt: time, picked: [...round.picked, hen] };
}
