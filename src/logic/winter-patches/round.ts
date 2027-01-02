import type { Place, Random } from './pieces';
import { fits, linesFinishedBy, squaresUnder, type Line } from './quilt';
import { createTable, layPiece, type Happening, type OfferIndex, type Table } from './turn';

export const RESTART_AFTER_MS = 500;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly table: Table;
  readonly overForMs: number;
}

export interface Laid {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

export interface Marks {
  readonly squares: readonly Place[];
  readonly lines: readonly Line[];
}

export function createRound(random: Random): Round {
  return { phase: 'ready', table: createTable(random), overForMs: 0 };
}

export function act(round: Round, random: Random): Round {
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

export function lay(round: Round, offer: OfferIndex, at: Place, random: Random): Laid {
  if (round.phase !== 'playing') return { round, happened: [] };
  const { table, happened } = layPiece(round.table, offer, at, random);
  if (table === round.table) return { round, happened };
  return { round: { ...round, table, phase: table.stuck ? 'over' : 'playing' }, happened };
}

export function marksAt({ quilt, offers }: Table, offer: OfferIndex, at: Place): Marks | null {
  const piece = offers[offer];
  if (!fits(quilt, piece, at)) return null;
  return { squares: squaresUnder(piece, at), lines: linesFinishedBy(quilt, piece, at) };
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
