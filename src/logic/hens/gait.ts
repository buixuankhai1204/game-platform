import type { Mode } from './kinds';
import type { Spot } from './steering';

export interface Stride {
  cycle: number;
  grounded: number;
  lift: number;
}

export interface Walker extends Spot {
  heading: number;
  walked: number;
  effort: number;
}

export interface Foot {
  forward: number;
  lift: number;
}

export const HEN_STRIDE: Stride = { cycle: 0.4, grounded: 0.6, lift: 0.07 };
export const FARMER_STRIDE: Stride = { cycle: 1.5, grounded: 0.45, lift: 0.2 };
export const HOP = { seconds: 0.5, height: 0.5 };
export const PECK_SECONDS = 0.8;

const EFFORT_SECONDS = 0.12;
const STILL: Foot = { forward: 0, lift: 0 };
const HEAD_HOLD = 0.65;
const HEAD_REACH = HEAD_HOLD * HEN_STRIDE.cycle * 0.25;

const cycled = (value: number) => ((value % 1) + 1) % 1;
const eased = (t: number) => t * t * (3 - 2 * t);
const clamped = (value: number) => Math.min(Math.max(value, -1), 1);

export function foot(walked: number, { cycle, grounded, lift }: Stride, offset: number): Foot {
  const phase = cycled(walked / cycle + offset);
  const half = (grounded * cycle) / 2;
  if (phase < grounded) return { forward: half - phase * cycle, lift: 0 };
  const swing = (phase - grounded) / (1 - grounded);
  return { forward: half * (2 * eased(swing) - 1), lift: lift * Math.sin(Math.PI * swing) };
}

function headThrust(walked: number): number {
  const phase = cycled((2 * walked) / HEN_STRIDE.cycle);
  if (phase < HEAD_HOLD) return HEAD_REACH * (1 - (2 * phase) / HEAD_HOLD);
  return HEAD_REACH * (2 * eased((phase - HEAD_HOLD) / (1 - HEAD_HOLD)) - 1);
}

export function hopHeight(sincePick: number | undefined): number {
  if (sincePick === undefined || sincePick >= HOP.seconds) return 0;
  return HOP.height * Math.sin((Math.PI * sincePick) / HOP.seconds);
}

export function henPose(walked: number, mode: Mode, pecking: number, sincePick?: number) {
  const walking = mode === 'walk';
  const beat = cycled(pecking / PECK_SECONDS);
  const dip = mode === 'peck' && beat < 0.7 ? eased(Math.sin((Math.PI * beat) / 0.7)) : 0;
  return {
    feet: [0, 0.5].map((offset) => (walking ? foot(walked, HEN_STRIDE, offset) : STILL)),
    bob: walking ? -0.012 * Math.cos((4 * Math.PI * walked) / HEN_STRIDE.cycle) : 0,
    thrust: walking ? headThrust(walked) : 0,
    tilt: 0.6 * dip,
    neck: 1.1 * dip,
    stretch: 1 + 0.2 * dip,
    hop: hopHeight(sincePick),
  };
}

export function farmerPose(walked: number, effort: number) {
  const half = (FARMER_STRIDE.grounded * FARMER_STRIDE.cycle) / 2;
  const feet = [0, 0.5].map((offset) => {
    const { forward, lift } = foot(walked, FARMER_STRIDE, offset);
    return { forward: forward * effort, lift: lift * effort };
  });
  const bounce = Math.abs(Math.sin((2 * Math.PI * walked) / FARMER_STRIDE.cycle));
  return {
    feet,
    hipHeight: 0.83 - effort * (0.075 - 0.035 * bounce),
    arms: feet.map(({ forward }) => (-0.8 * forward) / half),
    lean: 0.12 * effort,
  };
}

export function followed(last: Walker, { x, z }: Spot, seconds: number): Walker {
  const distance = Math.hypot(x - last.x, z - last.z);
  const change = (distance > 0 ? seconds : -seconds) / EFFORT_SECONDS;
  return {
    x,
    z,
    heading: distance > 0 ? Math.atan2(x - last.x, z - last.z) : last.heading,
    walked: last.walked + distance,
    effort: Math.min(Math.max(last.effort + change, 0), 1),
  };
}

export function pecked(
  times: ReadonlyMap<number, number>,
  hens: readonly { id: number; mode: Mode }[],
  seconds: number,
): Map<number, number> {
  const pecking = hens.filter((hen) => hen.mode === 'peck');
  return new Map(pecking.map(({ id }) => [id, (times.get(id) ?? -seconds) + seconds]));
}

export function bend(forward: number, drop: number, thigh: number, shin: number) {
  const reach = Math.min(Math.hypot(forward, drop), thigh + shin);
  const inner = Math.acos(clamped((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach)));
  const knee = Math.acos(clamped((thigh ** 2 + shin ** 2 - reach ** 2) / (2 * thigh * shin)));
  return { hip: -Math.atan2(forward, drop) - inner, knee: Math.PI - knee };
}
