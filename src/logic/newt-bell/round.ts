import { createBell, leakOf, letGo, moveBell, type Bell, type Hold } from './bell';
import { createWater, flow, pushOf, type Water } from './water';

export const RESTART_AFTER_MS = 500;

const STEPS_PER_SECOND = 120;
const LONGEST_FRAME_MS = 100;
const ROUNDING = 0.000001;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type Happening = 'leak' | 'gulp' | 'caught' | 'sign' | 'over';

export interface Round {
  readonly phase: Phase;
  readonly bell: Bell;
  readonly water: Water;
  readonly hold: Hold;
  readonly greatest: number;
  readonly spareMs: number;
  readonly overForMs: number;
}

export interface Played {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

export function createRound(random: () => number): Round {
  return {
    phase: 'ready',
    bell: createBell(random),
    water: createWater(),
    hold: null,
    greatest: 0,
    spareMs: 0,
    overForMs: 0,
  };
}

export function scoreOf({ greatest }: Round): number {
  return Math.floor(greatest);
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

export function pressBy(round: Round, hold: Hold): Played {
  if (round.phase !== 'playing') return { round, happened: [] };
  const isLettingGo = round.hold !== null && hold === null;
  const bell = isLettingGo ? letGo(round.bell) : round.bell;
  return { round: { ...round, hold, bell }, happened: bell === round.bell ? [] : ['gulp'] };
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused', hold: null } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

export function step(round: Round, elapsedMs: number, random: () => number): Played {
  if (round.phase === 'over')
    return { round: { ...round, overForMs: round.overForMs + elapsedMs }, happened: [] };
  if (round.phase !== 'playing') return { round, happened: [] };

  const waitingMs = round.spareMs + Math.min(elapsedMs, LONGEST_FRAME_MS);
  const due = Math.floor((waitingMs * STEPS_PER_SECOND) / 1000 + ROUNDING);
  const spareMs = Math.max(0, waitingMs - (due * 1000) / STEPS_PER_SECOND);
  const happened = new Set<Happening>();
  let next: Round = { ...round, spareMs };
  for (let done = 0; done < due && next.phase === 'playing'; done++) {
    const stepped = oneStep(next, random);
    next = stepped.round;
    for (const happening of stepped.happened) happened.add(happening);
  }
  return { round: next, happened: [...happened] };
}

function oneStep(round: Round, random: () => number): Played {
  const seconds = 1 / STEPS_PER_SECOND;
  const push = pushOf(round.water.current, round.bell.depth);
  const moved = moveBell(round.bell, round.hold, push, seconds);
  const greatest = Math.max(round.greatest, moved.depth);
  const { water, air, caught, sign } = flow(round.water, moved, greatest, seconds, random);
  const bell = { ...moved, air };

  const happened: Happening[] = [];
  if (leakOf(bell, round.hold) > 0) happened.push('leak');
  if (caught > 0) happened.push('caught');
  if (sign) happened.push('sign');
  if (air > 0) return { round: { ...round, bell, water, greatest }, happened };
  return {
    round: { ...round, bell, water, greatest, phase: 'over', hold: null },
    happened: [...happened, 'over'],
  };
}
