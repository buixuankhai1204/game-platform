import { sizeOf, type Place, type Random } from './pieces';
import { fits, linesFinishedBy, SIDE, squaresUnder, type Line } from './quilt';
import { createTable, layPiece, type Happening, type OfferIndex, type Table } from './turn';

export const RESTART_AFTER_MS = 500;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly table: Table;
  readonly chosen: OfferIndex;
  readonly mark: Place;
  readonly markShown: boolean;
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
  const table = createTable(random);
  const { across, down } = sizeOf(table.offers[0]);
  const mark = { x: Math.floor((SIDE - across) / 2), y: Math.floor((SIDE - down) / 2) };
  return { phase: 'ready', table, chosen: 0, mark, markShown: false, overForMs: 0 };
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
  const phase = table.stuck ? 'over' : 'playing';
  return { round: withMarkAt({ ...round, table, phase }, round.mark), happened };
}

export function layChosen(round: Round, random: Random): Laid {
  if (!round.markShown) return { round: showMark(round), happened: [] };
  return lay(round, round.chosen, round.mark, random);
}

export function choose(round: Round, chosen: OfferIndex): Round {
  if (round.phase !== 'playing') return round;
  return withMarkAt({ ...round, chosen, markShown: true }, round.mark);
}

export function moveMark(round: Round, by: Place): Round {
  if (round.phase !== 'playing') return round;
  if (!round.markShown) return showMark(round);
  return withMarkAt(round, { x: round.mark.x + by.x, y: round.mark.y + by.y });
}

export function hideMark(round: Round): Round {
  return round.markShown ? { ...round, markShown: false } : round;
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

function showMark(round: Round): Round {
  return round.phase === 'playing' ? { ...round, markShown: true } : round;
}

function withMarkAt(round: Round, { x, y }: Place): Round {
  const { across, down } = sizeOf(round.table.offers[round.chosen]);
  const onQuilt = (at: number, size: number) => Math.max(0, Math.min(SIDE - size, at));
  return { ...round, mark: { x: onQuilt(x, across), y: onQuilt(y, down) } };
}
