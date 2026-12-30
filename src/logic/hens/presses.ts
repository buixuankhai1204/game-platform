import type { Vector } from '../movement';

export interface Press {
  at: Vector | null;
  time: number;
}

export const DOUBLE_PRESS_SECONDS = 0.3;
export const DOUBLE_PRESS_PX = 40;

export function isDoublePress(first: Press, second: Press): boolean {
  if (second.time - first.time > DOUBLE_PRESS_SECONDS) return false;
  if (!first.at || !second.at) return first.at === second.at;
  return Math.hypot(first.at.x - second.at.x, first.at.y - second.at.y) <= DOUBLE_PRESS_PX;
}
