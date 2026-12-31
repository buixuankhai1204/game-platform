import { choose, createYard, SIDINGS, type Happened, type Yard } from './yard';

export const RESTART_AFTER_MS = 500;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Mark {
  readonly siding: number;
  readonly isShown: boolean;
}

export interface Round {
  readonly phase: Phase;
  readonly yard: Yard;
  readonly happened: readonly Happened[];
  readonly overForMs: number;
  readonly mark: Mark;
}

export function createRound(random: () => number): Round {
  const mark = { siding: Math.floor(SIDINGS / 2), isShown: false };
  return { phase: 'ready', yard: createYard(random), happened: [], overForMs: 0, mark };
}

export function tap(round: Round, siding: number | null, random: () => number): Round {
  const touched = round.phase === 'playing' ? siding : null;
  return act(markAt(round, touched ?? round.mark.siding, false), siding, random);
}

export function tapPauseMark(round: Round): Round {
  return pause(markAt(round, round.mark.siding, false));
}

export function pressSpace(round: Round, random: () => number): Round {
  const { siding } = round.mark;
  return act(markAt(round, siding, true), siding, random);
}

export function pressP(round: Round): Round {
  if (round.phase === 'ready' || round.phase === 'over') return round;
  const marked = markAt(round, round.mark.siding, true);
  return round.phase === 'paused' ? resume(marked) : pause(marked);
}

export function pressArrow(round: Round, by: -1 | 1): Round {
  if (round.phase !== 'playing') return round;
  const siding = Math.min(Math.max(round.mark.siding + by, 0), SIDINGS - 1);
  return markAt(round, siding, true);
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

function markAt(round: Round, siding: number, isShown: boolean): Round {
  const isThere = round.mark.siding === siding && round.mark.isShown === isShown;
  return isThere ? round : { ...round, mark: { siding, isShown } };
}

function shunt(round: Round, siding: number, random: () => number): Round {
  const { yard, happened } = choose(round.yard, siding, random);
  const isUnchanged = happened.length === 0 && yard.chosen === round.yard.chosen;
  if (isUnchanged) return round;
  const isFull = happened.some(({ happening }) => happening.kind === 'full');
  return { ...round, phase: isFull ? 'over' : 'playing', yard, happened };
}
