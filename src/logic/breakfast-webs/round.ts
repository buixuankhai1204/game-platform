import { follow, knotNear, lift, placeOf, takeHold, type Hold } from './hold';
import { DEW_AT_START_MS, dewBackMs, MENDED_SHOWN_MS, MOST_DEW_MS, sizeOfWeb } from './morning';
import { nearestFree, nearestInReach, threadsAtLimit, withKnotAt } from './reach';
import { tanglesOf, type Point, type Web } from './tangles';
import { weave, type Move } from './weaving';

export const RESTART_AFTER_MS = 500;
export const TWIG_ANSWERS_MS = 300;

const ROUNDING_SECONDS = 1e-9;

export type Phase = 'ready' | 'playing' | 'paused' | 'over';
export type Happening = 'taken' | 'limit' | 'twig' | 'mended' | 'over';

type Random = () => number;

export interface Round {
  readonly phase: Phase;
  readonly web: Web;
  readonly madeBy: readonly Move[];
  readonly hold: Hold | null;
  readonly twig: { readonly knot: number; readonly leftMs: number } | null;
  readonly dewMs: number;
  readonly addedMs: number;
  readonly mended: number;
  readonly shownMs: number;
  readonly overForMs: number;
}

export function createRound(random: Random): Round {
  return dealWeb(
    {
      phase: 'ready',
      web: { knots: [], threads: [] },
      madeBy: [],
      hold: null,
      twig: null,
      dewMs: DEW_AT_START_MS,
      addedMs: 0,
      mended: 0,
      shownMs: 0,
      overForMs: 0,
    },
    random,
  );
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

export function step(round: Round, elapsedMs: number, random: Random): Round {
  if (round.phase === 'over') return { ...round, overForMs: round.overForMs + elapsedMs };
  if (round.phase !== 'playing') return round;
  if (round.shownMs > 0) {
    const shownMs = round.shownMs - elapsedMs;
    if (shownMs > 0) return { ...round, shownMs, twig: answering(round, elapsedMs) };
    return step(dealWeb({ ...round, shownMs: 0 }, random), -shownMs, random);
  }
  const lastedMs = Math.min(round.dewMs, elapsedMs);
  const next = carry(
    { ...round, dewMs: round.dewMs - lastedMs, twig: answering(round, lastedMs) },
    round.hold && lift(round.hold, lastedMs),
  );
  return next.dewMs > 0 ? next : { ...putDown(next), phase: 'over' };
}

export function pause(round: Round): Round {
  return round.phase === 'playing' ? { ...letGo(round), phase: 'paused' } : round;
}

export function resume(round: Round): Round {
  return round.phase === 'paused' ? { ...round, phase: 'playing' } : round;
}

export function takeKnot(round: Round, finger: Point, lifts: boolean): Round {
  if (round.phase !== 'playing' || round.shownMs > 0 || round.hold) return round;
  const knot = knotNear(round.web, finger);
  if (knot === null) return round;
  if (round.web.knots[knot]!.onTwig) return { ...round, twig: { knot, leftMs: TWIG_ANSWERS_MS } };
  return { ...round, hold: takeHold(round.web, knot, finger, lifts) };
}

export function moveFinger(round: Round, finger: Point): Round {
  return round.hold ? carry(round, follow(round.hold, finger)) : round;
}

export function letGo(round: Round): Round {
  if (!round.hold) return round;
  const next = putDown(round);
  if (tanglesOf(next.web).length > 0) return next;
  const dewMs = Math.min(MOST_DEW_MS, next.dewMs + dewBackMs(next.mended + 1));
  return {
    ...next,
    mended: next.mended + 1,
    dewMs,
    addedMs: dewMs - next.dewMs,
    shownMs: MENDED_SHOWN_MS,
  };
}

export function secondsLeft({ dewMs }: Pick<Round, 'dewMs'>): number {
  return Math.ceil(dewMs / 1000 - ROUNDING_SECONDS);
}

export function secondsAdded({ dewMs, addedMs }: Pick<Round, 'dewMs' | 'addedMs'>): number {
  return secondsLeft({ dewMs }) - secondsLeft({ dewMs: dewMs - addedMs });
}

export function happenedBetween(before: Round, after: Round): Happening[] {
  const atLimit = ({ web }: Round) => (after.hold ? threadsAtLimit(web, after.hold.knot) : []);
  const wasAtLimit = atLimit(before);
  const happened: Record<Happening, boolean> = {
    taken: !before.hold && after.hold !== null,
    limit: atLimit(after).some((thread) => !wasAtLimit.includes(thread)),
    twig: (after.twig?.leftMs ?? 0) > (before.twig?.leftMs ?? 0),
    mended: after.mended > before.mended,
    over: after.phase === 'over' && before.phase !== 'over',
  };
  return (Object.keys(happened) as Happening[]).filter((each) => happened[each]);
}

function dealWeb(round: Round, random: Random): Round {
  const { web, madeBy } = weave(sizeOfWeb(round.mended + 1), random);
  return { ...round, web, madeBy, twig: null, addedMs: 0 };
}

function carry(round: Round, hold: Hold | null): Round {
  if (!hold || hold === round.hold) return round;
  const place = nearestInReach(round.web, hold.knot, placeOf(hold));
  return { ...round, hold, web: withKnotAt(round.web, hold.knot, place) };
}

function putDown(round: Round): Round {
  if (!round.hold) return round;
  const { knot, takenFrom } = round.hold;
  const place = nearestFree(round.web, knot, round.web.knots[knot]!, takenFrom);
  return { ...round, hold: null, web: withKnotAt(round.web, knot, place) };
}

function answering({ twig }: Round, elapsedMs: number): Round['twig'] {
  return twig && twig.leftMs > elapsedMs ? { ...twig, leftMs: twig.leftMs - elapsedMs } : null;
}
