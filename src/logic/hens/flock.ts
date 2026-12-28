import {
  kindsFor,
  modeSeconds,
  NEXT_MODE,
  secondsUntilPeckIsDue,
  type Kind,
  type Mode,
} from './kinds';
import {
  FENCE_ROOM,
  HEN_LENGTH,
  HEN_SPEEDS,
  KEEP_APART,
  REACH,
  SHY_DISTANCE,
  TURN_AWAY_DISTANCE,
  YARD,
} from './rules';
import { steps, type Spot } from './steering';

export interface Hen extends Spot {
  id: number;
  kind: Kind;
  heading: number;
  mode: Mode;
  walked: number;
}

export interface FlockHen extends Hen {
  left: number;
  due: number;
}

export const FARMER_START: Spot = { x: 0, z: 0 };

const EDGE = { x: (YARD.width - HEN_LENGTH) / 2, z: (YARD.length - HEN_LENGTH) / 2 };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export function startingFlock(count: number, random: () => number): FlockHen[] {
  const along = (edge: number) => (random() - 0.5) * 2 * edge;
  const places: Spot[] = [];
  while (places.length < count) {
    const place = { x: along(EDGE.x), z: along(EDGE.z) };
    const free = places.every((other) => apart(place, other) >= KEEP_APART);
    if (free && apart(place, FARMER_START) > REACH) places.push(place);
  }
  return kindsFor(count, random).map((kind, id) => {
    const mode = random() < 0.5 ? 'walk' : 'stand';
    const heading = random() * 2 * Math.PI;
    const left = modeSeconds(kind, mode, random);
    const due = secondsUntilPeckIsDue(random);
    return { id, ...places[id]!, kind, heading, mode, walked: 0, left, due };
  });
}

function push(hen: FlockHen, from: Spot, within: number): Spot {
  const distance = apart(hen, from);
  if (distance >= within) return { x: 0, z: 0 };
  const weight = (within - distance) / (distance || 1);
  return { x: (hen.x - from.x || 1e-3) * weight, z: (hen.z - from.z) * weight };
}

function urge(hen: FlockHen, others: readonly FlockHen[], farmer: Spot): number | undefined {
  const hungry = hen.due <= 0;
  const room = hen.mode === 'walk' && !hungry ? TURN_AWAY_DISTANCE : KEEP_APART;
  const near = others.filter((other) => other.id !== hen.id && apart(hen, other) < room);
  const crowded = near.some((other) => apart(hen, other) < KEEP_APART);
  const pushes = near.map((other) => push(hen, other, room));
  if (!crowded && !hungry) {
    pushes.push(push(hen, farmer, hen.kind === 'shy' ? SHY_DISTANCE : KEEP_APART));
  }
  let x = pushes.reduce((sum, each) => sum + each.x, 0);
  let z = pushes.reduce((sum, each) => sum + each.z, 0);
  const length = Math.hypot(x, z);
  if (length === 0) return undefined;
  if (Math.abs(hen.x) > EDGE.x - FENCE_ROOM && x * hen.x > 0) x = 0;
  if (Math.abs(hen.z) > EDGE.z - FENCE_ROOM && z * hen.z > 0) z = 0;
  return Math.hypot(x, z) > length / 10 ? Math.atan2(x, z) : undefined;
}

function moved(hen: FlockHen, seconds: number): FlockHen {
  const distance = HEN_SPEEDS[hen.kind] * seconds;
  let dx = Math.sin(hen.heading);
  let dz = Math.cos(hen.heading);
  if (Math.abs(hen.x + dx * distance) > EDGE.x) dx = -Math.sign(hen.x) * Math.abs(dx);
  if (Math.abs(hen.z + dz * distance) > EDGE.z) dz = -Math.sign(hen.z) * Math.abs(dz);
  const x = Math.min(Math.max(hen.x + dx * distance, -EDGE.x), EDGE.x);
  const z = Math.min(Math.max(hen.z + dz * distance, -EDGE.z), EDGE.z);
  return { ...hen, x, z, heading: Math.atan2(dx, dz), walked: hen.walked + apart(hen, { x, z }) };
}

function lived(hen: FlockHen, seconds: number, random: () => number): FlockHen {
  const spent = Math.min(seconds, hen.left);
  const after = { ...(hen.mode === 'walk' ? moved(hen, spent) : hen), left: hen.left - spent };
  if (after.left > 0) return after;
  const mode = NEXT_MODE[hen.mode];
  const heading = mode === 'walk' ? random() * 2 * Math.PI : after.heading;
  const due = hen.mode === 'peck' ? secondsUntilPeckIsDue(random) : after.due;
  const next = { ...after, mode, heading, due, left: modeSeconds(hen.kind, mode, random) };
  return seconds > spent ? lived(next, seconds - spent, random) : next;
}

function begun(hen: FlockHen, mode: Mode, random: () => number): FlockHen {
  if (hen.mode === mode) return hen;
  return { ...hen, mode, left: modeSeconds(hen.kind, mode, random) };
}

function steered(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  random: () => number,
): FlockHen {
  const heading = urge(hen, others, farmer);
  if (heading !== undefined) return { ...begun(hen, 'walk', random), heading };
  return hen.due <= 0 ? begun(hen, 'peck', random) : hen;
}

export function stepFlock(
  flock: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
  random: () => number,
): FlockHen[] {
  const hens = [...flock];
  for (const step of steps(seconds)) {
    hens.forEach((hen, at) => {
      const ready = steered(hen, hens, farmer, random);
      hens[at] = lived({ ...ready, due: ready.due - step }, step, random);
    });
  }
  return hens;
}
