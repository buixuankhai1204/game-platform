import {
  beginFlight,
  CLOUD_START,
  tick,
  TICKS_PER_SECOND,
  tiredGoose,
  type Flight,
  type Flock,
} from './flight';
import { nextFlock } from './flock';

export const RESTART_AFTER_MS = 500;
export const TICKS_BETWEEN = 144;

const WHOLE_TICK = 1000;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type Happening = 'came' | 'tired' | 'turning' | NonNullable<Flight['end']>;

export interface Coming {
  readonly flock: Flock;
  readonly inTicks: number;
}

export interface Round {
  readonly phase: Phase;
  readonly held: boolean;
  readonly flock: Flock;
  readonly flight: Flight;
  readonly coming: Coming | null;
  readonly joined: number;
  readonly unticked: number;
  readonly overForMs: number;
}

export interface Stepped {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

type Random = () => number;

export function createRound(random: Random): Round {
  const flock = nextFlock(0, random);
  return {
    phase: 'ready',
    held: false,
    flock,
    flight: beginFlight(flock),
    coming: null,
    joined: 0,
    unticked: 0,
    overForMs: 0,
  };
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

export function hold(round: Round, held: boolean): Round {
  return round.phase === 'playing' ? { ...round, held } : round;
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused', held: false } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

export function step(before: Round, elapsedMs: number, random: Random): Stepped {
  if (before.phase === 'over')
    return { round: { ...before, overForMs: before.overForMs + elapsedMs }, happened: [] };
  if (before.phase !== 'playing') return { round: before, happened: [] };
  const happened: Happening[] = [];
  let round = before;
  let unticked = before.unticked + elapsedMs * TICKS_PER_SECOND;
  for (; unticked >= WHOLE_TICK && round.phase === 'playing'; unticked -= WHOLE_TICK) {
    const next = round.coming ? comeNearer(round, round.coming) : fly(round, random);
    if (!round.coming) happened.push(...happenedBetween(round, next));
    round = next;
  }
  if (round.phase === 'playing') return { round: { ...round, unticked }, happened };
  return {
    round: { ...round, unticked: 0, overForMs: unticked / TICKS_PER_SECOND },
    happened,
  };
}

export function shareOfTick({ unticked }: Round): number {
  return unticked / WHOLE_TICK;
}

function fly(round: Round, random: Random): Round {
  const flight = tick(round.flight, round.flock, round.held);
  if (flight.end === 'joined') {
    const joined = round.joined + 1;
    const coming = { flock: nextFlock(joined, random), inTicks: TICKS_BETWEEN };
    return { ...round, flight, joined, coming };
  }
  return flight.end ? { ...round, flight, phase: 'over', held: false } : { ...round, flight };
}

function comeNearer(round: Round, { flock, inTicks }: Coming): Round {
  return inTicks > 1
    ? { ...round, coming: { flock, inTicks: inTicks - 1 } }
    : { ...round, flock, flight: beginFlight(flock), coming: null };
}

function happenedBetween({ flock, flight: before }: Round, { flight }: Round): Happening[] {
  const tired = tiredGoose(flock, flight.fallsMs);
  const happened: Happening[] = [];
  if (before.cloud === CLOUD_START) happened.push('came');
  if (tired !== null && tired !== tiredGoose(flock, before.fallsMs)) happened.push('tired');
  if (before.wayIn === 0 && flight.wayIn > 0) happened.push('turning');
  if (flight.end) happened.push(flight.end);
  return happened;
}
