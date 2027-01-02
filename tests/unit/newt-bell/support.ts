import type { Bell } from '../../../src/logic/newt-bell/bell';
import { pondAt } from '../../../src/logic/newt-bell/pond';

export const STEP = 1 / 120;

export function bellAt(depth: number, more: Partial<Bell> = {}): Bell {
  const speed = depth > 0 ? pondAt(depth).sinkSpeed : 0;
  return { depth, speed, lean: 0, press: 0, x: 375, air: 1, ...more };
}

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
