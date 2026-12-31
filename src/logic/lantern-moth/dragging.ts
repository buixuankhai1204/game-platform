import { NOTCHES } from './lantern';

export const MOTH_RADIUS = 50;
export const LANTERN_RADIUS = 330;

const FULL_TURN = 2 * Math.PI;
export const NOTCH_ANGLE = FULL_TURN / NOTCHES;

const TURN_AFTER_NOTCHES = 0.6;
const HELD_KEY_WAITS_MS = 300;
const HELD_KEY_TURNS_EVERY_MS = 90;

export interface Turned {
  readonly notches: number;
  readonly restAngle: number;
}

export function ringAt(distance: number, rings: number): number | null {
  if (distance < MOTH_RADIUS || distance > LANTERN_RADIUS) return null;
  return Math.min(rings - 1, Math.floor((distance - MOTH_RADIUS) / ringWidth(rings)));
}

export function ringWidth(rings: number): number {
  return (LANTERN_RADIUS - MOTH_RADIUS) / rings;
}

export function dragged(angleBefore: number, angleNow: number, restAngle: number): Turned {
  const angle = restAngle + shorterWay(angleNow - angleBefore);
  const away = Math.abs(angle) / NOTCH_ANGLE;
  if (away <= TURN_AFTER_NOTCHES) return { notches: 0, restAngle: angle };
  const notches = Math.sign(angle) * Math.ceil(away - TURN_AFTER_NOTCHES);
  return { notches, restAngle: angle - notches * NOTCH_ANGLE };
}

export function notchesWhileHeld(heldMs: number): number {
  if (heldMs < HELD_KEY_WAITS_MS) return 0;
  return 1 + Math.floor((heldMs - HELD_KEY_WAITS_MS) / HELD_KEY_TURNS_EVERY_MS);
}

function shorterWay(angle: number): number {
  return angle - FULL_TURN * Math.round(angle / FULL_TURN);
}
