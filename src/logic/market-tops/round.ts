import { orderAfter } from './market';
import { coinsFor, createPiece, isFinished, turn, type Chisel, type Piece } from './wood';

export const RESTART_AFTER_MS = 500;
export const MOUNTED_MS = 500;
export const SHOWN_AFTER_SALE_MS = 700;
export const SHOWN_AFTER_LOSS_MS = 1100;
export const TOPS_TO_SPOIL = 3;
export const LONGEST_FRAME_MS = 100;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type Stage = 'mounted' | 'turning' | 'done';
export type Result =
  | { readonly kind: 'sold'; readonly coins: 1 | 2 | 3 }
  | { readonly kind: 'split' }
  | { readonly kind: 'thin' };
export type Happening = 'mounted' | Result['kind'];

export interface Round {
  readonly phase: Phase;
  readonly stage: Stage;
  readonly stageLeftMs: number;
  readonly piece: Piece;
  readonly chisel: Chisel;
  readonly result: Result | null;
  readonly sold: number;
  readonly coins: number;
  readonly spoilt: number;
  readonly overForMs: number;
}

export interface Next {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

export function createRound(random: () => number): Round {
  return {
    phase: 'ready',
    ...freshPiece(0, random),
    chisel: 'up',
    sold: 0,
    coins: 0,
    spoilt: 0,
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

export function press(round: Round, random: () => number): Next {
  const counts = round.phase === 'playing' && round.stage !== 'done' && round.chisel === 'up';
  return counts ? step({ ...round, chisel: 'down' }, 0, random) : nothingHappened(round);
}

export function letGo(round: Round): Next {
  if (round.chisel === 'up') return nothingHappened(round);
  const lifted: Round = { ...round, chisel: 'up' };
  return isFinished(round.piece) ? sell(lifted) : nothingHappened(lifted);
}

export function pause(round: Round): Next {
  if (round.phase !== 'playing') return nothingHappened(round);
  const { round: lifted, happened } = letGo(round);
  return { round: { ...lifted, phase: 'paused' }, happened };
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

export function step(round: Round, elapsedMs: number, random: () => number): Next {
  if (round.phase === 'over')
    return nothingHappened({ ...round, overForMs: round.overForMs + elapsedMs });
  if (round.phase !== 'playing') return nothingHappened(round);
  if (round.stage === 'turning') return turnOn(round, elapsedMs, random);
  const stageLeftMs = round.stageLeftMs - elapsedMs;
  if (stageLeftMs > 0) return nothingHappened({ ...round, stageLeftMs });
  return round.stage === 'mounted'
    ? step({ ...round, stage: 'turning', stageLeftMs: 0 }, -stageLeftMs, random)
    : goOn(mountNext(round, random), -stageLeftMs, random);
}

function turnOn(round: Round, elapsedMs: number, random: () => number): Next {
  const degreesPerMs = round.piece.degreesPerSecond / 1000;
  const { piece, spoilt } = turn(round.piece, elapsedMs * degreesPerMs, round.chisel);
  if (!spoilt) return nothingHappened({ ...round, piece });
  const leftMs = Math.max(0, elapsedMs - spoilt.afterDegrees / degreesPerMs);
  return goOn(spoil({ ...round, piece }, spoilt.kind), leftMs, random);
}

function goOn({ round, happened }: Next, leftMs: number, random: () => number): Next {
  const later = step(round, leftMs, random);
  return { round: later.round, happened: [...happened, ...later.happened] };
}

function nothingHappened(round: Round): Next {
  return { round, happened: [] };
}

function sell(round: Round): Next {
  const coins = coinsFor(round.piece);
  return {
    round: {
      ...round,
      stage: 'done',
      stageLeftMs: SHOWN_AFTER_SALE_MS,
      result: { kind: 'sold', coins },
      sold: round.sold + 1,
      coins: round.coins + coins,
    },
    happened: ['sold'],
  };
}

function spoil(round: Round, kind: 'split' | 'thin'): Next {
  const spoilt = round.spoilt + 1;
  return {
    round: {
      ...round,
      phase: spoilt < TOPS_TO_SPOIL ? 'playing' : 'over',
      stage: 'done',
      stageLeftMs: SHOWN_AFTER_LOSS_MS,
      chisel: 'up',
      result: { kind },
      spoilt,
    },
    happened: [kind],
  };
}

function mountNext(round: Round, random: () => number): Next {
  return { round: { ...round, ...freshPiece(round.sold, random) }, happened: ['mounted'] };
}

function freshPiece(sold: number, random: () => number) {
  const piece = createPiece(orderAfter(sold), random);
  return { stage: 'mounted', stageLeftMs: MOUNTED_MS, piece, result: null } as const;
}
