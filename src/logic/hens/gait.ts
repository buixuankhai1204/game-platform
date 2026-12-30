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

export interface DrawnHen extends Walker {
  vx: number;
  vz: number;
  pace: number;
  aim: number;
  told: number;
  turned: number;
  calm: number;
  pecking: number | undefined;
  dip: number;
  alarm: number;
}

interface ShownHen extends Spot {
  heading: number;
  mode: Mode;
  fright?: { blocked: boolean } | undefined;
}

export interface Foot {
  forward: number;
  lift: number;
}

export const HEN_STRIDE: Stride = { cycle: 0.4, grounded: 0.6, lift: 0.07 };
export const FARMER_STRIDE: Stride = { cycle: 1.1, grounded: 0.4, lift: 0.14 };
export const HOP = { seconds: 0.5, height: 0.5 };
export const PECK_SECONDS = 0.8;

const EFFORT_SECONDS = 0.12;
const SMOOTH_SECONDS = 0.1;
const SLOWEST_WALK = 0.25;
const HEN_TURN = 11.9;
const GETS_AHEAD = 0.78;
const WARIER_PER_TURN = 0.15;
const FRIGHTENED_TURN = 20;
const TURNED_AT_ONCE = (120 * Math.PI) / 180;
const TURNED_PER_SECOND = (290 * Math.PI) / 180;
const FARMER_TURN = 14;
const SMALL_TURN = 0.3;
const CALM_SECONDS = 0.3;
const UNPECK_SECONDS = 0.1;
const STEP_PER_TURN = 0.085;
const ALARM_SECONDS = 0.15;
const CALMS_DOWN_SECONDS = 0.5;
const FLUTTER = { share: 0.2, cycle: 2 * HEN_STRIDE.cycle };
const ALARMED = { tilt: 0.14, neck: 0.6, stretch: 0.14, wings: { out: 0.65, back: 0.36 } };
const HEAD_HOLD = 0.65;
const HEAD_REACH = HEAD_HOLD * HEN_STRIDE.cycle * 0.25;

const cycled = (value: number) => ((value % 1) + 1) % 1;
const eased = (t: number) => t * t * (3 - 2 * t);
export const clamped = (value: number, most = 1) => Math.min(Math.max(value, -most), most);
export const swung = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));
const faded = (effort: number, moving: boolean, seconds: number) =>
  Math.min(Math.max(effort + (moving ? seconds : -seconds) / EFFORT_SECONDS, 0), 1);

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

function peckDip(pecking: number | undefined): number {
  if (pecking === undefined) return 0;
  const beat = cycled(pecking / PECK_SECONDS);
  return beat < 0.7 ? eased(Math.sin((Math.PI * beat) / 0.7)) : 0;
}

export function henPose(
  walked: number,
  effort: number,
  dip: number,
  sincePick?: number,
  alarm = 0,
) {
  const alarmed = eased(alarm) * (1 - dip);
  const flutter = 1 + FLUTTER.share * Math.sin((2 * Math.PI * walked) / FLUTTER.cycle);
  return {
    feet: [0, 0.5].map((offset) => {
      const { forward, lift } = foot(walked, HEN_STRIDE, offset);
      return { forward: forward * effort, lift: lift * effort };
    }),
    bob: -0.012 * effort * Math.cos((4 * Math.PI * walked) / HEN_STRIDE.cycle),
    thrust: headThrust(walked) * effort,
    tilt: 0.6 * dip + ALARMED.tilt * alarmed,
    neck: 1.1 * dip + ALARMED.neck * alarmed,
    stretch: 1 + 0.2 * dip + ALARMED.stretch * alarmed,
    wings: {
      out: ALARMED.wings.out * alarmed * flutter,
      back: ALARMED.wings.back * alarmed * flutter,
    },
    hop: hopHeight(sincePick),
  };
}

export function drawnHen(
  last: DrawnHen | undefined,
  { x, z, heading, mode, fright }: ShownHen,
  seconds: number,
): DrawnHen {
  if (!last) {
    const pecking = mode === 'peck' ? 0 : undefined;
    const still = { walked: 0, effort: 0, vx: 0, vz: 0, pace: 0, calm: 0, dip: 0 };
    return { x, z, heading, aim: heading, told: heading, pecking, turned: 0, alarm: 0, ...still };
  }
  if (seconds <= 0) return last;
  const share = 1 - Math.exp(-seconds / SMOOTH_SECONDS);
  const strode = Math.hypot(x - last.x, z - last.z) / seconds;
  const pace = last.pace + (strode - last.pace) * share;
  const vx = last.vx + ((x - last.x) / seconds - last.vx) * share;
  const vz = last.vz + ((z - last.z) / seconds - last.vz) * share;
  const speed = Math.hypot(vx, vz);
  const moving = mode === 'walk' && speed > SLOWEST_WALK;
  const effort = faded(last.effort, moving, seconds);
  const jumped = Math.abs(swung(last.told, heading)) > SMALL_TURN;
  const calm = jumped ? 0 : last.calm + seconds;
  const settled = calm >= CALM_SECONDS || (jumped && last.calm >= CALM_SECONDS);
  const trusted = fright ? !fright.blocked : settled;
  const travel = Math.atan2(vx, vz);
  const nearer = Math.cos(travel - heading) > Math.cos(last.aim - heading);
  const getsAhead = speed > (GETS_AHEAD + WARIER_PER_TURN * last.turned) * pace;
  const follows = !fright && effort === 1 && nearer && getsAhead;
  const aim = trusted ? heading : follows ? travel : last.aim;
  const turned = Math.max(last.turned - TURNED_PER_SECOND * seconds, 0);
  const walkingTurn = Math.min(HEN_TURN * Math.max(pace, 1), FRIGHTENED_TURN);
  const fastest = (fright ? FRIGHTENED_TURN : walkingTurn) * seconds;
  const turn = clamped(swung(last.heading, aim), Math.min(fastest, TURNED_AT_ONCE - turned));
  const pecking =
    mode !== 'peck' ? undefined : last.pecking === undefined ? 0 : last.pecking + seconds;
  const dip = Math.max(peckDip(pecking), last.dip - seconds / UNPECK_SECONDS);
  return {
    x,
    z,
    vx,
    vz,
    pace,
    aim,
    told: heading,
    calm,
    pecking,
    turned: turned + Math.abs(turn),
    heading: last.heading + turn,
    walked: last.walked + (moving ? speed * seconds + Math.abs(turn) * STEP_PER_TURN : 0),
    effort,
    dip,
    alarm: fright
      ? Math.min(last.alarm + seconds / ALARM_SECONDS, 1)
      : Math.max(Math.min(last.alarm - seconds / CALMS_DOWN_SECONDS, 1 - dip), 0),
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
    hipHeight: 0.83 - effort * (0.035 - 0.02 * bounce),
    arms: feet.map(({ forward }) => (-0.6 * forward) / half),
    lean: 0.08 * effort,
  };
}

export function followed(last: Walker, { x, z }: Spot, seconds: number): Walker {
  const distance = Math.hypot(x - last.x, z - last.z);
  const away = distance > 0 ? swung(last.heading, Math.atan2(x - last.x, z - last.z)) : 0;
  return {
    x,
    z,
    heading: last.heading + clamped(away, FARMER_TURN * seconds),
    walked: last.walked + distance,
    effort: faded(last.effort, distance > 0, seconds),
  };
}

export function bend(forward: number, drop: number, thigh: number, shin: number) {
  const reach = Math.min(Math.hypot(forward, drop), thigh + shin);
  const inner = Math.acos(clamped((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach)));
  const knee = Math.acos(clamped((thigh ** 2 + shin ** 2 - reach ** 2) / (2 * thigh * shin)));
  return { hip: -Math.atan2(forward, drop) - inner, knee: Math.PI - knee };
}
