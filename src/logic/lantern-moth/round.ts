export const RESTART_AFTER_MS = 500;

const FIRST_WIDTH = 0.3;
const NARROWEST = 0.12;
const NARROWED_BY = 0.92;
const FIRST_BARS_PER_SECOND = 0.6;
const FASTER_EACH_HIT = 0.02;
const FASTEST_BARS_PER_SECOND = 1;
const CLEAR_OF_MARKER = 0.05;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Zone {
  readonly start: number;
  readonly width: number;
}

export interface Round {
  readonly phase: Phase;
  readonly marker: number;
  readonly heading: 1 | -1;
  readonly zone: Zone;
  readonly score: number;
  readonly overForMs: number;
}

export function createRound(random: () => number): Round {
  return {
    phase: 'ready',
    marker: 0,
    heading: 1,
    zone: zoneClearOf(0, FIRST_WIDTH, random),
    score: 0,
    overForMs: 0,
  };
}

export function act(round: Round, random: () => number): Round {
  switch (round.phase) {
    case 'ready':
      return { ...round, phase: 'playing' };
    case 'playing':
      return isInZone(round) ? hit(round, random) : { ...round, phase: 'over' };
    case 'paused':
      return resume(round);
    case 'over':
      return round.overForMs < RESTART_AFTER_MS ? round : createRound(random);
  }
}

export function step(round: Round, elapsedMs: number): Round {
  if (round.phase === 'over') return { ...round, overForMs: round.overForMs + elapsedMs };
  if (round.phase !== 'playing') return round;
  const alongLoop = round.heading === 1 ? round.marker : 2 - round.marker;
  const moved = (alongLoop + (elapsedMs / 1000) * barsPerSecond(round.score)) % 2;
  return moved < 1
    ? { ...round, marker: moved, heading: 1 }
    : { ...round, marker: 2 - moved, heading: -1 };
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

function hit(round: Round, random: () => number): Round {
  const width = Math.max(NARROWEST, round.zone.width * NARROWED_BY);
  return { ...round, score: round.score + 1, zone: zoneClearOf(round.marker, width, random) };
}

function isInZone({ marker, zone }: Round): boolean {
  return marker >= zone.start && marker <= zone.start + zone.width;
}

function barsPerSecond(score: number): number {
  return Math.min(FASTEST_BARS_PER_SECOND, FIRST_BARS_PER_SECOND + score * FASTER_EACH_HIT);
}

function zoneClearOf(marker: number, width: number, random: () => number): Zone {
  const roomBefore = Math.max(0, marker - CLEAR_OF_MARKER - width);
  const firstAfter = marker + CLEAR_OF_MARKER;
  const roomAfter = Math.max(0, 1 - width - firstAfter);
  const place = random() * (roomBefore + roomAfter);
  const start = place < roomBefore ? place : firstAfter + place - roomBefore;
  return { start, width };
}
