import { pondAt, type Pond } from './pond';

export const LEFTMOST = 160;
export const RIGHTMOST = 590;
export const MIDDLE = 375;
export const THUMB_WAY = 160;
export const MOST_LEAN = 60;
export const LEVEL = 1;

const FIRST_LEAN = 3;
const PRESS_PER_SECOND = 8;
const LEAN_PER_PRESS = 36;
const ARROW_PRESS = 0.8;
const TIPPING_TAKEN_AWAY = 0.5;
const SPEED_SETTLES_IN = 0.25;
const SPILL_PER_METRE = 0.05;
const RIGHTING = 2;
const GLIDE_PER_DEGREE = 16;
const GULP = 0.08;
const GULP_BELOW = 1;

export type Arrow = 'left' | 'right';
export type Side = -1 | 0 | 1;

export type Hold =
  | { readonly by: 'thumb'; readonly place: number }
  | { readonly by: 'keys'; readonly side: Side }
  | null;

export interface Bell {
  readonly depth: number;
  readonly speed: number;
  readonly lean: number;
  readonly press: number;
  readonly x: number;
  readonly air: number;
}

export interface Thumb {
  readonly middle: number;
  readonly place: number;
}

const within = (least: number, value: number, most: number) =>
  Math.max(least, Math.min(most, value));

export function createBell(random: () => number): Bell {
  const lean = random() < 0.5 ? -FIRST_LEAN : FIRST_LEAN;
  return { depth: 0, speed: 0, lean, press: 0, x: MIDDLE, air: 1 };
}

export function thumbDown(finger: number, place = 0): Thumb {
  return { middle: finger - place * THUMB_WAY, place };
}

export function thumbMoved({ middle }: Thumb, finger: number): Thumb {
  const place = within(-1, (finger - middle) / THUMB_WAY, 1);
  return thumbDown(finger, place);
}

export function sideOfArrows(heldInOrder: readonly Arrow[]): Side {
  const last = heldInOrder.at(-1);
  if (!last) return 0;
  return last === 'left' ? -1 : 1;
}

export function wantedPress({ depth, lean }: Bell, hold: Hold): number {
  if (!hold) return 0;
  if (hold.by === 'thumb') return within(-1, hold.place, 1);
  const againstTipping = (-TIPPING_TAKEN_AWAY * pondAt(depth).tip * lean) / LEAN_PER_PRESS;
  return within(-1, againstTipping + ARROW_PRESS * hold.side, 1);
}

export function moveBell(bell: Bell, hold: Hold, push: number, seconds: number): Bell {
  const pond = pondAt(bell.depth);

  const mostPress = PRESS_PER_SECOND * seconds;
  const press = bell.press + within(-mostPress, wantedPress(bell, hold) - bell.press, mostPress);

  const aim = hold ? pond.sinkSpeed : -pond.riseSpeed;
  const nearer = bell.speed + (aim - bell.speed) * (1 - Math.exp(-seconds / SPEED_SETTLES_IN));
  const depth = Math.max(0, bell.depth + nearer * seconds);
  const speed = depth > 0 ? nearer : 0;

  const spilt = SPILL_PER_METRE * Math.max(0, bell.depth - depth);

  const leaning = hold
    ? bell.lean + (pond.tip * bell.lean + LEAN_PER_PRESS * press + push) * seconds
    : bell.lean * Math.exp(-RIGHTING * seconds);
  const lean = within(-MOST_LEAN, leaning, MOST_LEAN);

  const x = within(LEFTMOST, bell.x + GLIDE_PER_DEGREE * lean * seconds, RIGHTMOST);

  const leaked = leakOf({ depth, lean }, hold, pond) * seconds;

  return { depth, speed, lean, press, x, air: Math.max(0, bell.air - spilt - leaked) };
}

export function leakOf(
  { depth, lean }: Pick<Bell, 'depth' | 'lean'>,
  hold: Hold,
  pond: Pond = pondAt(depth),
): number {
  const floats = !hold && depth === 0;
  return floats ? 0 : pond.leak * Math.max(0, Math.abs(lean) - LEVEL);
}

export function letGo(bell: Bell): Bell {
  return bell.depth > GULP_BELOW ? { ...bell, air: Math.max(0, bell.air - GULP) } : bell;
}
