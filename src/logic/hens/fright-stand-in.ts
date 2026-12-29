import type { FlockHen } from './flock';
import type { Spot } from './steering';

export interface Scare {
  from: Spot;
  within: number;
  way?: number;
}

export function frighten(
  flock: readonly FlockHen[],
  scare: Scare,
  random: () => number,
): FlockHen[] {
  return flock.map((hen) => {
    const x = hen.x - scare.from.x;
    const z = hen.z - scare.from.z;
    if (Math.hypot(x, z) > scare.within) return hen;
    const heading = scare.way ?? Math.atan2(x, z);
    return { ...hen, heading, mode: 'walk', left: 1 + random(), stoodIn: true };
  });
}

export const isFrightened = (hen: FlockHen): boolean => 'stoodIn' in hen;
