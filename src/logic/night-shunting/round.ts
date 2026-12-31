import { choose, createYard, type Happening, type Yard } from './yard';

export const RESTART_AFTER_MS = 500;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly yard: Yard;
  readonly happenings: readonly Happening[];
  readonly overForMs: number;
}

export function createRound(random: () => number): Round {
  return { phase: 'ready', yard: createYard(random), happenings: [], overForMs: 0 };
}

export function act(round: Round, siding: number | null, random: () => number): Round {
  switch (round.phase) {
    case 'ready':
      return { ...round, phase: 'playing' };
    case 'playing':
      return siding === null ? round : shunt(round, siding, random);
    case 'paused':
      return resume(round);
    case 'over':
      return round.overForMs < RESTART_AFTER_MS ? round : createRound(random);
  }
}

export function step(round: Round, elapsedMs: number): Round {
  return round.phase === 'over' ? { ...round, overForMs: round.overForMs + elapsedMs } : round;
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

function shunt(round: Round, siding: number, random: () => number): Round {
  const { yard, happenings } = choose(round.yard, siding, random);
  const isFull = happenings.some(({ kind }) => kind === 'full');
  return { ...round, phase: isFull ? 'over' : 'playing', yard, happenings };
}
