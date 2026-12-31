import { NOTCHES } from './lantern';

export const MOTH_RADIUS = 50;
export const LANTERN_RADIUS = 330;

const FULL_TURN = 2 * Math.PI;
export const NOTCH_ANGLE = FULL_TURN / NOTCHES;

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
  const notches = Math.trunc(angle / NOTCH_ANGLE);
  return { notches, restAngle: angle - notches * NOTCH_ANGLE };
}

function shorterWay(angle: number): number {
  return angle - FULL_TURN * Math.round(angle / FULL_TURN);
}
