import { candleBackMs, craftAfter } from './craft';
import { createLantern, isOpen, turn, type Lantern } from './lantern';

export const RESTART_AFTER_MS = 500;
export const FULL_CANDLE_MS = 60_000;
export const FLIGHT_MS = 700;
export const LAST_SECONDS_MS = 10_000;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly lantern: Lantern;
  readonly chosen: number;
  readonly candleMs: number;
  readonly flightMs: number;
  readonly score: number;
  readonly overForMs: number;
}

export function createRound(random: () => number): Round {
  return {
    phase: 'ready',
    ...lanternAfter(0, random),
    candleMs: FULL_CANDLE_MS,
    flightMs: 0,
    score: 0,
    overForMs: 0,
  };
}

export function act(round: Round, random: () => number): Round {
  switch (round.phase) {
    case 'ready':
      return { ...round, phase: 'playing' };
    case 'playing':
      return round;
    case 'paused':
      return resume(round);
    case 'over':
      return round.overForMs < RESTART_AFTER_MS ? round : createRound(random);
  }
}

export function chooseRing(round: Round, outwards: 1 | -1): Round {
  if (round.phase !== 'playing' || round.flightMs > 0) return round;
  const outermost = round.lantern.rings.length - 1;
  return { ...round, chosen: Math.min(outermost, Math.max(0, round.chosen + outwards)) };
}

export function turnRing(round: Round, ring: number, notches: number): Round {
  if (round.phase !== 'playing' || round.flightMs > 0) return round;
  const turned = { ...round, chosen: ring, lantern: turn(round.lantern, ring, notches) };
  return isOpen(turned.lantern) ? free(turned) : turned;
}

export function step(round: Round, elapsedMs: number, random: () => number): Round {
  if (round.phase === 'over') return { ...round, overForMs: round.overForMs + elapsedMs };
  if (round.phase !== 'playing') return round;
  if (round.flightMs > elapsedMs) return { ...round, flightMs: round.flightMs - elapsedMs };
  const landed =
    round.flightMs > 0 ? { ...round, ...lanternAfter(round.score, random), flightMs: 0 } : round;
  return burn(landed, elapsedMs - round.flightMs);
}

export function isNewLastSecond(before: Round, now: Round): boolean {
  if (now.phase !== 'playing' || now.candleMs > LAST_SECONDS_MS) return false;
  return Math.ceil(now.candleMs / 1000) < Math.ceil(before.candleMs / 1000);
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

function lanternAfter(freed: number, random: () => number) {
  const lantern = createLantern(craftAfter(freed), random);
  return { lantern, chosen: lantern.rings.length - 1 };
}

function free(round: Round): Round {
  const score = round.score + 1;
  const candleMs = Math.min(FULL_CANDLE_MS, round.candleMs + candleBackMs(score));
  return { ...round, score, candleMs, flightMs: FLIGHT_MS };
}

function burn(round: Round, elapsedMs: number): Round {
  const candleMs = Math.max(0, round.candleMs - elapsedMs);
  return { ...round, candleMs, phase: candleMs > 0 ? 'playing' : 'over' };
}
