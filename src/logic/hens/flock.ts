import { HEN_LENGTH, KEEP_APART, REACH, YARD } from './rules';
import type { Spot } from './steering';

export interface Hen extends Spot {
  id: number;
}

export const FARMER_START: Spot = { x: 0, z: 0 };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export function startingFlock(count: number, random: () => number): Hen[] {
  const along = (size: number) => (random() - 0.5) * (size - HEN_LENGTH);
  const hens: Hen[] = [];
  while (hens.length < count) {
    const hen = { id: hens.length, x: along(YARD.width), z: along(YARD.length) };
    const free = hens.every((other) => apart(hen, other) >= KEEP_APART);
    if (free && apart(hen, FARMER_START) > REACH) hens.push(hen);
  }
  return hens;
}
