import { velocity, type Vector } from '../movement';
import type { ViewSide } from './framing';
import { FARMER_SPEED, LONGEST_FRAME_SECONDS, LONGEST_STEP_SECONDS, YARD } from './rules';

export interface Spot {
  x: number;
  z: number;
}

export const FARMER_HALF_WIDTH = 0.3;

const SCREEN_AXES = {
  short: { right: { x: 1, z: 0 }, down: { x: 0, z: 1 } },
  long: { right: { x: 0, z: -1 }, down: { x: 1, z: 0 } },
};

function within(value: number, size: number): number {
  const limit = size / 2 - FARMER_HALF_WIDTH;
  return Math.min(Math.max(value, -limit), limit);
}

function fenced({ x, z }: Spot): Spot {
  return { x: within(x, YARD.width), z: within(z, YARD.length) };
}

export function turned(screen: Vector, side: ViewSide): Spot {
  const { right, down } = SCREEN_AXES[side];
  return {
    x: screen.x * right.x + screen.y * down.x,
    z: screen.x * right.z + screen.y * down.z,
  };
}

export function walk(farmer: Spot, direction: Spot, seconds: number): Spot {
  const speed = velocity({ x: direction.x, y: direction.z }, FARMER_SPEED);
  return fenced({ x: farmer.x + speed.x * seconds, z: farmer.z + speed.y * seconds });
}

export function walkTowards(farmer: Spot, target: Spot, seconds: number): Spot {
  const goal = fenced(target);
  const away = { x: goal.x - farmer.x, z: goal.z - farmer.z };
  return Math.hypot(away.x, away.z) <= FARMER_SPEED * seconds ? goal : walk(farmer, away, seconds);
}

export function steps(seconds: number): number[] {
  const time = Math.min(Math.max(seconds, 0), LONGEST_FRAME_SECONDS);
  const count = Math.ceil(time / LONGEST_STEP_SECONDS);
  return Array.from({ length: count }, () => time / count);
}
