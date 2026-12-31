import { createBeach, pick, type Beach, type Happening } from './beach';

export const RESTART_AFTER_MS = 500;
export const WAVE_MS = 600;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly beach: Beach;
  readonly waveMs: number;
  readonly lost: number | null;
  readonly overForMs: number;
}

export interface Turn {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

export function createRound(random: () => number): Round {
  return { phase: 'ready', beach: createBeach(random), waveMs: 0, lost: null, overForMs: 0 };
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

export function takesPicks({ phase, waveMs }: Round): boolean {
  return phase === 'playing' && waveMs === 0;
}

export function pickThing(round: Round, id: number, random: () => number): Turn {
  if (!takesPicks(round)) return { round, happened: [] };
  const { beach, happened } = pick(round.beach, id, random);
  const lost = happened.find(({ type }) => type === 'lost');
  if (lost) return { round: { ...round, phase: 'over', lost: id }, happened };
  const waveMs = happened.some(({ type }) => type === 'wave') ? WAVE_MS : 0;
  return { round: { ...round, beach, waveMs }, happened };
}

export function step(round: Round, elapsedMs: number): Round {
  if (round.phase === 'over') return { ...round, overForMs: round.overForMs + elapsedMs };
  if (round.phase !== 'playing' || round.waveMs === 0) return round;
  return { ...round, waveMs: Math.max(0, round.waveMs - elapsedMs) };
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}
