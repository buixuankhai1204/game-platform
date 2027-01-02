import {
  giveBack,
  isInReach,
  LEAST_SHARE,
  shareLeft,
  strike,
  wholeBall,
  type Beam,
  type Snow,
} from './ball';
import {
  announce,
  LEFTMOST,
  PATCH_PASSES_BEFORE_STRIKE_MS,
  RIGHTMOST,
  TOP_SPEED,
  type Announcement,
} from './beams';
import { morningAt, msWhenRolled, rolledAt } from './morning';

export const RESTART_AFTER_MS = 500;
export const BALL_Y = 960;
export const PATCH_STARTS_AT_Y = -250;
const UNITS_IN_A_METRE = 100;
const STRIKES_TO_A_PATCH = 3;

export type Side = 'left' | 'right';
export type Phase = 'ready' | 'playing' | 'paused' | 'over';

export interface Patch {
  readonly x: number;
  readonly y: number;
  readonly passesInMs: number | null;
}

export interface Round {
  readonly phase: Phase;
  readonly x: number;
  readonly target: number;
  readonly snow: Snow;
  readonly breathMs: number;
  readonly announced: Announcement | null;
  readonly patch: Patch | null;
  readonly strikes: number;
  readonly patches: number;
  readonly playedMs: number;
  readonly metres: number;
  readonly overForMs: number;
}

export type Happening =
  | { readonly kind: 'announced' | 'patch' }
  | { readonly kind: 'struck'; readonly beams: readonly Beam[]; readonly lost: number };

export interface Stepped {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

type Random = () => number;
type Happen = (round: Round, random: Random) => Stepped;

const MIDDLE = (LEFTMOST + RIGHTMOST) / 2;

export const createRound = (): Round => ({
  phase: 'ready',
  x: MIDDLE,
  target: MIDDLE,
  snow: wholeBall(),
  breathMs: morningAt(0).breathMs,
  announced: null,
  patch: null,
  strikes: 0,
  patches: 0,
  playedMs: 0,
  metres: 0,
  overForMs: 0,
});

export function act(round: Round): Round {
  switch (round.phase) {
    case 'ready':
      return { ...round, phase: 'playing' };
    case 'playing':
      return round;
    case 'paused':
      return resume(round);
    case 'over':
      return round.overForMs < RESTART_AFTER_MS ? round : createRound();
  }
}

export const stay = (round: Round): Round => ({ ...round, target: round.x });

export function steerBy(round: Round, units: number): Round {
  if (round.phase !== 'playing') return round;
  const target = Math.min(RIGHTMOST, Math.max(LEFTMOST, round.target + units));
  return { ...round, target };
}

export const hold = (held: readonly Side[], side: Side): readonly Side[] =>
  held.includes(side) ? held : [...held, side];

export const letGo = (held: readonly Side[], side: Side): readonly Side[] =>
  held.filter((other) => other !== side);

export function steerByKeys(round: Round, held: readonly Side[]): Round {
  const side = held.at(-1);
  if (!side) return stay(round);
  return steerBy(round, side === 'left' ? -Infinity : Infinity);
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...stay(round), phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

export function step(before: Round, elapsedMs: number, random: Random): Stepped {
  const happened: Happening[] = [];
  let round = before;
  let leftMs = elapsedMs;
  while (round.phase === 'playing') {
    const { inMs, happen } = nextOf(round);
    if (inMs > leftMs) return { round: roll(round, leftMs), happened };
    const after = happen(roll(round, inMs), random);
    round = after.round;
    happened.push(...after.happened);
    leftMs -= inMs;
  }
  if (round.phase === 'over') round = { ...round, overForMs: round.overForMs + leftMs };
  return { round, happened };
}

function nextOf({ announced, breathMs, patch }: Round): { inMs: number; happen: Happen } {
  const passesInMs = patch?.passesInMs ?? Infinity;
  const inMs = announced ? announced.leftMs : breathMs;
  if (passesInMs <= inMs) return { inMs: passesInMs, happen: passPatch };
  return { inMs, happen: announced ? strikeNow : announceNow };
}

function roll(round: Round, ms: number): Round {
  const { x, target, announced, patch } = round;
  const playedMs = round.playedMs + ms;
  const rolled = rolledAt(playedMs) - rolledAt(round.playedMs);
  const farthest = (TOP_SPEED * ms) / 1000;
  return {
    ...round,
    playedMs,
    metres: rolledAt(playedMs) / UNITS_IN_A_METRE,
    x: x + Math.min(farthest, Math.max(-farthest, target - x)),
    breathMs: announced ? round.breathMs : round.breathMs - ms,
    announced: announced && { ...announced, leftMs: announced.leftMs - ms },
    patch: patch && {
      ...patch,
      y: patch.y + rolled,
      passesInMs: patch.passesInMs === null ? null : patch.passesInMs - ms,
    },
  };
}

const announceNow: Happen = (round, random) => {
  const { patch, patches, playedMs } = round;
  const isAhead = patch !== null && patch.passesInMs !== null;
  const numbered = isAhead ? { x: patch.x, number: patches } : null;
  const announced = announce(round, numbered, morningAt(playedMs), random);
  return { round: { ...round, announced }, happened: [{ kind: 'announced' }] };
};

const passPatch: Happen = (round) => {
  const patch = round.patch!;
  if (!isInReach(patch.x, round.x))
    return { round: { ...round, patch: { ...patch, passesInMs: null } }, happened: [] };
  return {
    round: { ...round, patch: null, snow: giveBack(round.snow) },
    happened: [{ kind: 'patch' }],
  };
};

const strikeNow: Happen = (round, random) => {
  const { beams } = round.announced!;
  const snow = strike(round.snow, round.x, beams);
  const lost = round.snow.filter((isThere, index) => isThere && !snow[index]).length;
  const struck = { ...round, snow, announced: null, strikes: round.strikes + 1 };
  return {
    round:
      shareLeft(snow) < LEAST_SHARE
        ? { ...stay(struck), phase: 'over' }
        : beginBreath(struck, random),
    happened: [{ kind: 'struck', beams, lost }],
  };
};

function beginBreath(round: Round, random: Random): Round {
  const { playedMs, strikes, patches } = round;
  if (strikes % STRIKES_TO_A_PATCH !== STRIKES_TO_A_PATCH - 1)
    return { ...round, breathMs: morningAt(playedMs).breathMs };
  const passesAtMs = msWhenRolled(rolledAt(playedMs) + BALL_Y - PATCH_STARTS_AT_Y);
  const passesInMs = passesAtMs - playedMs;
  const strikesInMs = passesInMs + PATCH_PASSES_BEFORE_STRIKE_MS;
  const roughly = strikesInMs - morningAt(playedMs).announceMs;
  const breathMs = strikesInMs - morningAt(playedMs + roughly).announceMs;
  const x = LEFTMOST + random() * (RIGHTMOST - LEFTMOST);
  return {
    ...round,
    breathMs,
    patches: patches + 1,
    patch: { x, y: PATCH_STARTS_AT_Y, passesInMs },
  };
}
