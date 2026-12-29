import { velocity, type Vector } from '../movement';
import type { ViewSide } from './framing';
import {
  FARMER_ROOM,
  FARMER_SPEED,
  LONGEST_FRAME_SECONDS,
  LONGEST_STEP_SECONDS,
  YARD,
} from './rules';

export interface Spot {
  x: number;
  z: number;
}

export const FARMER_HALF_WIDTH = 0.3;

const FAR_AHEAD = 100;
const DETOURS = [1, 2, 3, 4, 5, 6].flatMap((part) => [
  (part * Math.PI) / 12,
  (-part * Math.PI) / 12,
]);
const PROGRESS = 1e-6;
const FINGER_PROGRESS = 0.4;
const BESIDE_HER = 2 * FARMER_ROOM;
const SEEN_AHEAD = 1.7;
const DECIDING_STEP = FARMER_SPEED * LONGEST_STEP_SECONDS;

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

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export function crowdsFarmer(farmer: Spot, from: Spot, to: Spot): boolean {
  return apart(farmer, to) < FARMER_ROOM && apart(farmer, to) < apart(farmer, from);
}

function besides(place: Spot, hens: readonly Spot[]): Spot {
  return hens.reduce((at, hen) => {
    const distance = apart(at, hen);
    if (distance >= FARMER_ROOM) return at;
    const out = FARMER_ROOM / (distance || 1);
    return { x: hen.x + (at.x - hen.x) * out, z: hen.z + (at.z - hen.z) * out };
  }, place);
}

function wayRound(from: Spot, to: Spot, goal: Spot, hens: readonly Spot[], progress: number): Spot {
  const inTheWay = hens.find((hen) => crowdsFarmer(hen, from, to));
  if (!inTheWay) return to;
  const [x, z] = [to.x - from.x, to.z - from.z];
  const side = x * (inTheWay.z - from.z) - z * (inTheWay.x - from.x) > 0 ? -1 : 1;
  const settled = (place: Spot) => {
    const at = fenced(besides(fenced(place), hens));
    return hens.every((hen) => !crowdsFarmer(hen, from, at)) ? at : undefined;
  };
  let best: Spot | undefined;
  const beside = apart(goal, inTheWay) < BESIDE_HER;
  const least = beside ? Math.max(PROGRESS, Math.hypot(x, z) * progress) : PROGRESS;
  let left = apart(from, goal) - least;
  for (const turn of DETOURS) {
    const at = settled(rotated(from, to, turn * side));
    if (at && apart(at, goal) < left) [best, left] = [at, apart(at, goal)];
  }
  if (best) return best;
  if (apart(goal, inTheWay) < FARMER_ROOM) return from;
  const out = offTheFence(from, goal, inTheWay, Math.hypot(x, z));
  return (out && settled(out)) ?? from;
}

function fenceBehind(from: Spot, goal: Spot, hen: Spot): Spot | undefined {
  const onFence = (at: number, size: number) =>
    size / 2 - FARMER_HALF_WIDTH - Math.abs(at) < FARMER_ROOM;
  const between = (one: number, hers: number, other: number) => (one - hers) * (other - hers) < 0;
  if (onFence(hen.x, YARD.width) && between(from.z, hen.z, goal.z)) {
    return { x: Math.sign(hen.x), z: 0 };
  }
  if (onFence(hen.z, YARD.length) && between(from.x, hen.x, goal.x)) {
    return { x: 0, z: Math.sign(hen.z) };
  }
  return undefined;
}

function offTheFence(from: Spot, goal: Spot, hen: Spot, length: number): Spot | undefined {
  const fence = fenceBehind(from, goal, hen);
  return fence && { x: from.x - fence.x * length, z: from.z - fence.z * length };
}

function turnPast(from: Spot, goal: Spot, hens: readonly Spot[]): number {
  const far = apart(from, goal);
  const way = { x: (goal.x - from.x) / far, z: (goal.z - from.z) / far };
  const nearest = hens
    .map((hen) => ({ hen, distance: apart(from, hen) }))
    .filter(({ distance }) => distance < SEEN_AHEAD)
    .sort((a, b) => a.distance - b.distance);
  for (const { hen, distance } of nearest) {
    const [x, z] = [hen.x - from.x, hen.z - from.z];
    const ahead = way.x * x + way.z * z;
    if (ahead <= 0 || ahead + FARMER_ROOM >= far) continue;
    const bearing = Math.atan2(way.x * z - way.z * x, ahead);
    const fence = fenceBehind(from, goal, hen);
    const shut = fence ? x * fence.z - z * fence.x : bearing;
    const side = shut > 0 ? -1 : 1;
    const turn = bearing + side * Math.asin(Math.min(FARMER_ROOM / distance, 1));
    if (turn * side > 0) return turn;
  }
  return 0;
}

function rotated(from: Spot, to: Spot, turn: number): Spot {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: from.x + x * cos - z * sin, z: from.z + x * sin + z * cos };
}

function roundHens(
  from: Spot,
  straight: Spot,
  goal: Spot,
  hens: readonly Spot[],
  progress: number,
): Spot {
  const length = apart(from, straight);
  if (length === 0) return straight;
  const turn = turnPast(from, goal, hens);
  const to = turn === 0 ? straight : fenced(rotated(from, straight, turn));
  const scaled = (at: Spot, by: number) => ({
    x: from.x + (at.x - from.x) * by,
    z: from.z + (at.z - from.z) * by,
  });
  const ahead = fenced(scaled(to, Math.max(DECIDING_STEP / length, 1)));
  const way = wayRound(from, ahead, goal, hens, progress);
  if (way === from) return from;
  const at = way === ahead ? to : scaled(way, Math.min(length / apart(from, way), 1));
  return hens.every((hen) => !crowdsFarmer(hen, from, at)) ? at : fenced(besides(at, hens));
}

function stride(farmer: Spot, direction: Spot, seconds: number): Spot {
  const speed = velocity({ x: direction.x, y: direction.z }, FARMER_SPEED);
  return fenced({ x: farmer.x + speed.x * seconds, z: farmer.z + speed.y * seconds });
}

export function walk(
  farmer: Spot,
  direction: Spot,
  seconds: number,
  hens: readonly Spot[] = [],
): Spot {
  const goal = {
    x: farmer.x + direction.x * FAR_AHEAD,
    z: farmer.z + direction.z * FAR_AHEAD,
  };
  return roundHens(farmer, stride(farmer, direction, seconds), goal, hens, 0);
}

export function walkTowards(
  farmer: Spot,
  target: Spot,
  seconds: number,
  hens: readonly Spot[] = [],
): Spot {
  const goal = fenced(target);
  const away = { x: goal.x - farmer.x, z: goal.z - farmer.z };
  const near = Math.hypot(away.x, away.z) <= FARMER_SPEED * seconds;
  const to = near ? goal : stride(farmer, away, seconds);
  return roundHens(farmer, to, goal, hens, FINGER_PROGRESS);
}

export function steps(seconds: number): number[] {
  const time = Math.min(Math.max(seconds, 0), LONGEST_FRAME_SECONDS);
  const count = Math.ceil(time / LONGEST_STEP_SECONDS);
  return Array.from({ length: count }, () => time / count);
}
