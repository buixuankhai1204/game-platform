import type { Scare } from './fright-stand-in';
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
}

export interface Surprises {
  asked: Asked;
  wait: number;
  going: Surprise | null;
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
export const STONE_REACH = 3;
export const STONE_WIDTH = 0.12;
export const STONE_LANDS_WITHIN = 1;
export const CHILD_HEIGHT = 1.2;
export const CHILD_BEHIND_FENCE = 0.5;
export const CHILD_HAND = { height: 1.25, ahead: 0.25 };

const ASKED_WAIT = { first: 1, next: 2 };
const CHILD_HIDES = { offMiddle: 2.1, behindFence: 2.7 };
const CHILD_WALK = 3;
const CHILD_OFF_MIDDLE = 0.25;
const ARC_HEIGHT = 0.5;
const LANDS_FROM_FENCE = 0.3;
const LANDING_WAYS = 8;

export function askedSurprise(option: string | null): Asked {
  return (['none', 'stone', 'gust', 'bird'] as const).find((each) => each === option) ?? null;
}

const comesWhenAsked = (asked: Asked) => asked === 'stone';

export function startSurprises({ asked }: RoundStart): Surprises {
  return { asked, wait: comesWhenAsked(asked) ? ASKED_WAIT.first : Infinity, going: null };
}

const waitAfter = ({ asked }: Surprises) => (comesWhenAsked(asked) ? ASKED_WAIT.next : Infinity);

function begunStone(side: ViewSide, random: () => number): Surprise {
  const along = (random() - 0.5) * 2 * CHILD_OFF_MIDDLE;
  const hides = random() < 0.5 ? CHILD_HIDES.offMiddle : -CHILD_HIDES.offMiddle;
  const inwards = CHILD_HIDES.behindFence - CHILD_BEHIND_FENCE;
  const [from, way] =
    side === 'short'
      ? [{ x: along, z: -YARD.length / 2 - CHILD_BEHIND_FENCE }, Math.atan2(along - hides, inwards)]
      : [{ x: -YARD.width / 2 - CHILD_BEHIND_FENCE, z: along }, Math.atan2(inwards, along - hides)];
  return { kind: 'stone', seconds: 0, from, to: null, way };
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
    const begun = { ...surprises, wait: 0, going: begunStone(now.side, random) };
    return stepSurprises(begun, now, seconds - wait, random);
  }
  const { throws, lands, gone } = STONE_SECONDS;
  const reached = going.seconds + seconds;
  if (reached >= gone) {
    const ended = { ...surprises, wait: waitAfter(surprises), going: null };
    return stepSurprises(ended, now, reached - gone, random);
  }
  const to = going.to ?? (reached >= throws ? landingPlace(now.hens, random) : null);
  const landsNow = to !== null && going.seconds < lands && reached >= lands && !now.over;
  return {
    surprises: { ...surprises, going: { ...going, seconds: reached, to } },
    scares: landsNow ? [{ from: to, within: STONE_REACH }] : [],
    sound: landsNow ? 'stone' : null,
  };
}

function childPlace({ seconds, from, way }: Surprise): Point3 {
  const { stands, lands, gone } = STONE_SECONDS;
  const coming = 1 - seconds / stands;
  const leaving = (seconds - lands) / (gone - lands);
  const away = CHILD_WALK * Math.max(coming, leaving, 0);
  return { x: from.x - Math.sin(way) * away, y: 0, z: from.z - Math.cos(way) * away };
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
  if (surprise.kind !== 'stone') return {};
  const child = childPlace(surprise);
  return surprise.to ? { child, stone: stonePlace(surprise, surprise.to) } : { child };
}
