import type { Bell } from './bell';
import { pondAt } from './pond';

export const UNITS_PER_METRE = 100;
export const BUBBLE_STARTS_BELOW = 860;
export const REACH = 110;
export const SIGN_MS = 1500;
export const PUSH_MS = 2000;

const FIRST_BUBBLE_AT = 12;
const FIRST_CURRENT_AT = 24;
const BUBBLE_RISES = 1.2;
const BUBBLE_GONE_ABOVE = 700;
const BUBBLE_AIR = 0.2;
const NEAREST_BESIDE = 150;
const FARTHEST_BESIDE = 240;
const BUBBLE_LEFTMOST = 90;
const BUBBLE_RIGHTMOST = 660;
const SOFT_MS = 400;
const SHORTEST_GAP = 0.8;
const LONGEST_GAP = 1.2;

type Random = () => number;

export interface Bubble {
  readonly x: number;
  readonly below: number;
}

export interface Current {
  readonly from: 'left' | 'right';
  readonly ms: number;
}

export interface Water {
  readonly bubbles: readonly Bubble[];
  readonly current: Current | null;
  readonly nextBubbleAt: number;
  readonly nextCurrentAt: number;
}

export interface Flowed {
  readonly water: Water;
  readonly air: number;
  readonly caught: number;
  readonly sign: Current['from'] | null;
}

const between = (from: number, to: number, random: Random) => from + (to - from) * random();

export function createWater(): Water {
  return {
    bubbles: [],
    current: null,
    nextBubbleAt: FIRST_BUBBLE_AT,
    nextCurrentAt: FIRST_CURRENT_AT,
  };
}

export function pushOf(current: Current | null, depth: number): number {
  if (!current) return 0;
  const pushedFor = current.ms - SIGN_MS;
  const share = Math.min(1, pushedFor / SOFT_MS, (PUSH_MS - pushedFor) / SOFT_MS);
  if (share <= 0) return 0;
  return (current.from === 'left' ? 1 : -1) * share * pondAt(depth).push;
}

export function flow(
  water: Water,
  bell: Bell,
  greatest: number,
  seconds: number,
  random: Random,
): Flowed {
  const closer = (BUBBLE_RISES + bell.speed) * UNITS_PER_METRE * seconds;
  const isCaught = ({ x, below }: Bubble) =>
    below > 0 && below <= closer && Math.abs(x - bell.x) <= REACH;
  const isInWater = ({ below }: Bubble) =>
    below > -BUBBLE_GONE_ABOVE && bell.depth * UNITS_PER_METRE + below > 0;

  const missed = water.bubbles.filter((bubble) => !isCaught(bubble));
  const caught = water.bubbles.length - missed.length;
  const risen = missed
    .map(({ x, below }) => ({ x, below: below - closer }))
    .filter((bubble) => isInWater(bubble));

  const bubbleIsDue = greatest >= water.nextBubbleAt;
  const bubbles = bubbleIsDue ? [...risen, bubbleBeside(bell, random)] : risen;
  const nextBubbleAt = bubbleIsDue
    ? nextAfter(greatest, pondAt(greatest).bubbleGap, random)
    : water.nextBubbleAt;

  const running = runOn(water.current, seconds);
  const sign = !running && greatest >= water.nextCurrentAt ? sideDrawn(random) : null;
  const current = sign ? { from: sign, ms: 0 } : running;
  const nextCurrentAt = sign
    ? nextAfter(greatest, pondAt(greatest).currentGap, random)
    : water.nextCurrentAt;

  return {
    water: { bubbles, current, nextBubbleAt, nextCurrentAt },
    air: Math.min(1, bell.air + caught * BUBBLE_AIR),
    caught,
    sign,
  };
}

function bubbleBeside({ x }: Bell, random: Random): Bubble {
  const side = random() < 0.5 ? -1 : 1;
  const beside = side * between(NEAREST_BESIDE, FARTHEST_BESIDE, random);
  const fits = x + beside >= BUBBLE_LEFTMOST && x + beside <= BUBBLE_RIGHTMOST;
  return { x: fits ? x + beside : x - beside, below: BUBBLE_STARTS_BELOW };
}

function sideDrawn(random: Random): Current['from'] {
  return random() < 0.5 ? 'left' : 'right';
}

function nextAfter(depth: number, gap: number, random: Random): number {
  return depth + gap * between(SHORTEST_GAP, LONGEST_GAP, random);
}

function runOn(current: Current | null, seconds: number): Current | null {
  if (!current) return null;
  const ms = current.ms + seconds * 1000;
  return ms < SIGN_MS + PUSH_MS ? { ...current, ms } : null;
}
