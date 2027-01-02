import { dealBee, plantMeadow, withRowsAhead } from './dealing';
import { sendBee, type Bee, type Happening, type Meadow } from './meadow';

export const RESTART_AFTER_MS = 500;
export const SEND_AGAIN_AFTER_MS = 250;
export const OVER_AFTER_MS = 700;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type Place = 0 | 1 | 2;
export type Offers = readonly [Bee, Bee, Bee];

export interface Round {
  readonly phase: Phase;
  readonly meadow: Meadow;
  readonly offers: Offers;
  readonly chosen: Place;
  readonly sentForMs: number;
  readonly lostForMs: number;
  readonly nextId: number;
  readonly overForMs: number;
}

export interface Turn {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

type Random = () => number;

export function createRound(random: Random): Round {
  const meadow = plantMeadow(random);
  const first = dealBee(meadow, [], 0, random);
  const second = dealBee(meadow, [first], 1, random);
  const third = dealBee(meadow, [first, second], 2, random);
  return {
    phase: 'ready',
    meadow,
    offers: [first, second, third],
    chosen: 1,
    sentForMs: 0,
    lostForMs: 0,
    nextId: 3,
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

export function tap(round: Round, place: Place | null, random: Random): Turn {
  if (round.phase !== 'playing') return { round: act(round, random), happened: [] };
  return place === null ? { round, happened: [] } : send(round, place, random);
}

export function pressSpace(round: Round, random: Random): Turn {
  return tap(round, round.chosen, random);
}

export function choose(round: Round, towards: -1 | 1): Round {
  if (round.phase !== 'playing' || round.meadow.lost) return round;
  const chosen = Math.min(2, Math.max(0, round.chosen + towards)) as Place;
  return { ...round, chosen };
}

export function send(round: Round, place: Place, random: Random): Turn {
  const isTooSoon = round.sentForMs < SEND_AGAIN_AFTER_MS;
  if (round.phase !== 'playing' || round.meadow.lost || isTooSoon) return { round, happened: [] };
  const { meadow: after, happened } = sendBee(round.meadow, round.offers[place]);
  const sent = { ...round, chosen: place, sentForMs: 0 };
  if (after.lost) return { round: { ...sent, meadow: after }, happened };
  const meadow = withRowsAhead(after, random);
  const others = round.offers.filter((_, nth) => nth !== place);
  const dealt = dealBee(meadow, others, round.nextId, random);
  const [first, second, third] = round.offers;
  const offers: Offers = [
    place === 0 ? dealt : first,
    place === 1 ? dealt : second,
    place === 2 ? dealt : third,
  ];
  return { round: { ...sent, meadow, offers, nextId: round.nextId + 1 }, happened };
}

export function step(round: Round, elapsedMs: number): Round {
  if (round.phase === 'over') return { ...round, overForMs: round.overForMs + elapsedMs };
  if (round.phase !== 'playing') return round;
  const sentForMs = round.sentForMs + elapsedMs;
  if (!round.meadow.lost) return { ...round, sentForMs };
  const lostForMs = round.lostForMs + elapsedMs;
  const overForMs = Math.max(0, lostForMs - OVER_AFTER_MS);
  const phase = lostForMs < OVER_AFTER_MS ? 'playing' : 'over';
  return { ...round, phase, sentForMs, lostForMs, overForMs };
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...round, phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}
