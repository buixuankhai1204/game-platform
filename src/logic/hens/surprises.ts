import { begunBird, begunGust, crossingPlace, crossingScares, crossingSeconds } from './crossings';
import { isFrightened, type FlockHen, type Scare } from './flock';
import type { Point3, ViewSide } from './framing';
import { YARD } from './rules';
import type { Spot } from './steering';

export type SurpriseKind = 'stone' | 'gust' | 'bird';

export interface Surprise {
  kind: SurpriseKind;
  seconds: number;
  from: Spot;
  to: Spot | null;
  way: number;
  lowest?: Spot;
}

interface Hide {
  along: number;
  behindFence: number;
}

type Span = readonly [from: number, to: number];

export interface StoneScare extends Scare {
  seconds: Span;
  uneasy: number;
}

export interface Surprises {
  kinds: readonly SurpriseKind[];
  pause: Span;
  wait: number;
  going: Surprise | null;
  last: SurpriseKind | null;
}

export type Asked = SurpriseKind | 'none' | null;

export interface RoundStart {
  level: number;
  asked: Asked;
  random: () => number;
}

export interface RoundNow {
  hens: readonly Spot[];
  side: ViewSide;
  running: boolean;
  over: boolean;
}

export interface Stepped {
  surprises: Surprises;
  scares: Scare[];
  sound: SurpriseKind | null;
}

export type Actor = 'child' | 'stone' | 'gust' | 'bird';

export const STONE_SECONDS = { stands: 1.2, throws: 2, lands: 2.7, gone: 4.2 };
export const STONE_REACH = 5;
export const STONE_RUN_SECONDS: Span = [2, 3.5];
export const STONE_UNEASY_SECONDS = 8;
export const STONE_WIDTH = 0.12;
export const STONE_LANDS_WITHIN = 1;
export const CHILD_HEIGHT = 1.2;
export const CHILD_BEHIND_FENCE = 0.5;
export const CHILD_HAND = { height: 1.25, ahead: 0.25 };

const FIRST_LEVEL_WITH_SURPRISES = 2;
const WAIT_BY_CHANCE: Record<'first' | 'next', Span> = { first: [4, 9], next: [8, 15] };
const WAIT_WHEN_ASKED: Record<'first' | 'next', Span> = { first: [1, 1], next: [2, 2] };
const CHILD_HIDES: Record<ViewSide, readonly [Hide, Hide]> = {
  short: [
    { along: 2.2, behindFence: 3 },
    { along: -1.9, behindFence: 3.3 },
  ],
  long: [
    { along: 2, behindFence: 3.2 },
    { along: -2.7, behindFence: 2.6 },
  ],
};
const CHILD_WALK = 3.45;
const CHILD_GROWS_SECONDS = 0.25;
const CHILD_OFF_MIDDLE = 0.25;
const ARC_HEIGHT = 0.5;
const LANDS_FROM_FENCE = 0.3;
const LANDING_WAYS = 8;

export function askedSurprise(option: string | null): Asked {
  return (['none', 'stone', 'gust', 'bird'] as const).find((each) => each === option) ?? null;
}

function begunStone({ side }: RoundNow, random: () => number): Surprise {
  const along = (random() - 0.5) * 2 * CHILD_OFF_MIDDLE;
  const hides = CHILD_HIDES[side][random() < 0.5 ? 0 : 1];
  const sideways = along - hides.along;
  const inwards = hides.behindFence - CHILD_BEHIND_FENCE;
  const [from, way] =
    side === 'short'
      ? [{ x: along, z: -YARD.length / 2 - CHILD_BEHIND_FENCE }, Math.atan2(sideways, inwards)]
      : [{ x: -YARD.width / 2 - CHILD_BEHIND_FENCE, z: along }, Math.atan2(inwards, sideways)];
  return { kind: 'stone', seconds: 0, from, to: null, way };
}

const BEGINNINGS: Record<SurpriseKind, (now: RoundNow, random: () => number) => Surprise> = {
  stone: begunStone,
  gust: begunGust,
  bird: ({ hens }, random) => begunBird(hens, random),
};

const KINDS = Object.keys(BEGINNINGS) as SurpriseKind[];

function kindsFor({ level, asked }: RoundStart): SurpriseKind[] {
  if (asked) return KINDS.filter((kind) => kind === asked);
  return level >= FIRST_LEVEL_WITH_SURPRISES ? KINDS : [];
}

const someTime = ([from, to]: Span, random: () => number) =>
  from === to ? from : from + random() * (to - from);

export function startSurprises(round: RoundStart): Surprises {
  const kinds = kindsFor(round);
  const { first, next } = round.asked ? WAIT_WHEN_ASKED : WAIT_BY_CHANCE;
  const wait = kinds.length > 0 ? someTime(first, round.random) : Infinity;
  return { kinds, pause: next, wait, going: null, last: null };
}

function begun({ kinds, last }: Surprises, now: RoundNow, random: () => number): Surprise | null {
  const others = kinds.length > 1 ? kinds.filter((kind) => kind !== last) : kinds;
  const kind = others.length > 1 ? others[Math.floor(random() * others.length)] : others[0];
  return kind ? BEGINNINGS[kind](now, random) : null;
}

export function secondsOf(surprise: Surprise): number {
  return surprise.kind === 'stone' ? STONE_SECONDS.gone : crossingSeconds(surprise);
}

const within = (value: number, length: number) => {
  const edge = length / 2 - LANDS_FROM_FENCE;
  return Math.min(Math.max(value, -edge), edge);
};

function landingPlace(hens: readonly Spot[], random: () => number): Spot {
  const near = hens[Math.floor(random() * hens.length)] ?? { x: 0, z: 0 };
  const turn = random() * 2 * Math.PI;
  const away = STONE_LANDS_WITHIN * (0.5 + random() / 2);
  const places = Array.from({ length: LANDING_WAYS }, (_, i) => {
    const angle = turn + (i * 2 * Math.PI) / LANDING_WAYS;
    return {
      x: within(near.x + Math.sin(angle) * away, YARD.width),
      z: within(near.z + Math.cos(angle) * away, YARD.length),
    };
  });
  const room = (at: Spot) => Math.min(...hens.map((hen) => Math.hypot(hen.x - at.x, hen.z - at.z)));
  return places.reduce((best, place) => (room(place) > room(best) ? place : best));
}

function stoneScare(from: Spot): StoneScare {
  return {
    from,
    within: STONE_REACH,
    seconds: STONE_RUN_SECONDS,
    uneasy: STONE_UNEASY_SECONDS,
  };
}

export function startledByStone(
  before: readonly FlockHen[],
  now: readonly FlockHen[],
  surprise: Surprise | null,
): FlockHen[] {
  if (surprise?.kind !== 'stone') return [];
  const calm = new Set(before.filter((hen) => !isFrightened(hen)).map(({ id }) => id));
  return now.filter((hen) => isFrightened(hen) && calm.has(hen.id));
}

function stoneAfter(
  going: Surprise,
  seconds: number,
  now: RoundNow,
  random: () => number,
): Omit<Stepped, 'surprises'> & { going: Surprise } {
  const { throws, lands } = STONE_SECONDS;
  const to = going.to ?? (seconds >= throws ? landingPlace(now.hens, random) : null);
  const landsNow = to !== null && going.seconds < lands && seconds >= lands;
  return {
    going: { ...going, seconds, to },
    scares: landsNow ? [stoneScare(to)] : [],
    sound: landsNow ? 'stone' : null,
  };
}

function crossingAfter(going: Surprise, seconds: number): ReturnType<typeof stoneAfter> {
  const next = { ...going, seconds };
  return { going: next, scares: crossingScares(going.seconds, next), sound: null };
}

export function stepSurprises(
  surprises: Surprises,
  now: RoundNow,
  seconds: number,
  random: () => number,
): Stepped {
  const { wait, going } = surprises;
  if (!going) {
    if (now.over || !now.running) return { surprises, scares: [], sound: null };
    if (wait > seconds) {
      return { surprises: { ...surprises, wait: wait - seconds }, scares: [], sound: null };
    }
    const next = begun(surprises, now, random);
    const started = { ...surprises, wait: 0, going: next, last: next?.kind ?? null };
    const stepped = stepSurprises(started, now, seconds - wait, random);
    return next && next.kind !== 'stone' ? { ...stepped, sound: next.kind } : stepped;
  }
  const reached = going.seconds + seconds;
  const lasts = secondsOf(going);
  if (reached >= lasts) {
    const ended = { ...surprises, wait: someTime(surprises.pause, random), going: null };
    return stepSurprises(ended, now, reached - lasts, random);
  }
  const after =
    going.kind === 'stone'
      ? stoneAfter(going, reached, now, random)
      : crossingAfter(going, reached);
  return {
    surprises: { ...surprises, going: after.going },
    scares: now.over ? [] : after.scares,
    sound: now.over ? null : after.sound,
  };
}

function childPlace({ seconds, from, way }: Surprise): Point3 {
  const { stands, lands, gone } = STONE_SECONDS;
  const coming = 1 - seconds / stands;
  const leaving = (seconds - lands) / (gone - lands);
  const away = CHILD_WALK * Math.max(coming, leaving, 0);
  return { x: from.x - Math.sin(way) * away, y: 0, z: from.z - Math.cos(way) * away };
}

export function childSize(seconds: number): number {
  const share = Math.min(seconds, STONE_SECONDS.gone - seconds) / CHILD_GROWS_SECONDS;
  return Math.min(Math.max(share, 0), 1);
}

function stonePlace({ seconds, from }: Surprise, to: Spot): Point3 {
  const { throws, lands } = STONE_SECONDS;
  const share = Math.min((seconds - throws) / (lands - throws), 1);
  const away = Math.hypot(to.x - from.x, to.z - from.z);
  const along = (CHILD_HAND.ahead + (away - CHILD_HAND.ahead) * share) / away;
  const ground = STONE_WIDTH / 2;
  return {
    x: from.x + (to.x - from.x) * along,
    y: CHILD_HAND.height * (1 - share) + ground * share + 4 * ARC_HEIGHT * share * (1 - share),
    z: from.z + (to.z - from.z) * along,
  };
}

export function whereabouts(surprise: Surprise): Partial<Record<Actor, Point3>> {
  if (surprise.kind !== 'stone') return { [surprise.kind]: crossingPlace(surprise) };
  const child = childPlace(surprise);
  return surprise.to ? { child, stone: stonePlace(surprise, surprise.to) } : { child };
}
