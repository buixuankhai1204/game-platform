import {
  kindsFor,
  modeSeconds,
  NEXT_MODE,
  secondsUntilPeckIsDue,
  within,
  type Kind,
  type Mode,
  type Span,
} from './kinds';
import { clamped, swung } from './gait';
import {
  FASTEST_WALK,
  FENCE_ROOM,
  FRIGHT_SECONDS,
  FRIGHT_SPEED,
  FRIGHT_TURN,
  FRIGHT_TURN_SECONDS,
  HEADING_HELD_SECONDS,
  HEADING_KEPT_SECONDS,
  HEN_LENGTH,
  HEN_SPEEDS,
  KEEP_APART,
  LONGEST_FRAME_SECONDS,
  REACH,
  SHY_DISTANCE,
  TURN_AWAY_DISTANCE,
  YARD,
} from './rules';
import { crowdsFarmer, steps, type Spot } from './steering';
import { MANNERS, UNEASY, type Manner, type Temper } from './tempers';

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
  held: number;
  pace?: number | undefined;
  turnIn?: number | undefined;
  tickIn?: number | undefined;
  bound?: { x: number; z: number; walked: number } | undefined;
  fright?: Fright | undefined;
  uneasy?: number | undefined;
  wary?: boolean;
}

interface Fright {
  strides: number;
  taken: number;
  turns: readonly number[];
  strideLeft: number;
  blocked: boolean;
  aim: number;
  from?: Spot | undefined;
}

export interface Scare {
  from: Spot;
  within: number;
  way?: number;
  seconds?: Span;
  uneasy?: number;
}

export const FARMER_START: Spot = { x: 0, z: 0 };

const FARMER_PROBE = 0.1;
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
    return { id, ...places[id]!, kind, heading, mode, walked: 0, left, due, held: 0 };
  });
}

const fencedHen = ({ x, z }: Spot): Spot => ({
  x: Math.min(Math.max(x, -EDGE.x), EDGE.x),
  z: Math.min(Math.max(z, -EDGE.z), EDGE.z),
});

function push(hen: FlockHen, from: Spot, within: number): Spot {
  const distance = apart(hen, from);
  if (distance >= within) return { x: 0, z: 0 };
  const weight = (within - distance) / (distance || 1);
  return { x: (hen.x - from.x || 1e-3) * weight, z: (hen.z - from.z) * weight };
}

function slid(hen: Spot, farmer: Spot, side: number, distance: number) {
  const aside = Math.atan2(hen.x - farmer.x, hen.z - farmer.z) + (side * Math.PI) / 2;
  const x = hen.x + Math.sin(aside) * distance;
  const to = fencedHen({ x, z: hen.z + Math.cos(aside) * distance });
  if (apart(hen, to) <= distance / 2 || crowdsFarmer(farmer, hen, to)) return undefined;
  return { to, heading: Math.atan2(to.x - hen.x, to.z - hen.z) };
}

function aroundFarmer(hen: Spot, farmer: Spot, heading: number): number {
  const x = hen.x + Math.sin(heading) * FARMER_PROBE;
  const ahead = { x, z: hen.z + Math.cos(heading) * FARMER_PROBE };
  if (!crowdsFarmer(farmer, hen, ahead)) return heading;
  const ways = [1, -1].flatMap((side) => slid(hen, farmer, side, FARMER_PROBE)?.heading ?? []);
  return ways.find((way) => Math.cos(way - heading) > 0) ?? ways[0] ?? heading;
}

function urge(hen: FlockHen, others: readonly FlockHen[], farmer: Spot): number | undefined {
  const hungry = hen.due <= 0;
  const near = others.filter((other) => other.id !== hen.id && apart(hen, other) < KEEP_APART);
  const crowded = near.length > 0;
  const pushes = near.map((other) => push(hen, other, KEEP_APART));
  if (!crowded && !hungry) {
    pushes.push(push(hen, farmer, hen.kind === 'shy' ? SHY_DISTANCE : KEEP_APART));
  }
  let x = pushes.reduce((sum, each) => sum + each.x, 0);
  let z = pushes.reduce((sum, each) => sum + each.z, 0);
  const length = Math.hypot(x, z);
  if (length === 0) return undefined;
  if (Math.abs(hen.x) > EDGE.x - FENCE_ROOM && x * hen.x > 0) x = 0;
  if (Math.abs(hen.z) > EDGE.z - FENCE_ROOM && z * hen.z > 0) z = 0;
  return Math.hypot(x, z) > length / 10 ? aroundFarmer(hen, farmer, Math.atan2(x, z)) : undefined;
}

const SIDEWAYS = [1, 2, 3].flatMap((part) => [(part * Math.PI) / 6, (-part * Math.PI) / 6]);
const NO_TIME = 1e-9;
const TICK_SECONDS = 1 / 30;
const LOOK_AHEAD = 0.3;
const PART_EARLY = 0.05;

function clear(hen: FlockHen, others: readonly FlockHen[], heading: number): boolean {
  const ahead = {
    x: hen.x + Math.sin(heading) * LOOK_AHEAD,
    z: hen.z + Math.cos(heading) * LOOK_AHEAD,
  };
  if (Math.abs(ahead.x) > EDGE.x || Math.abs(ahead.z) > EDGE.z) return false;
  return others.every((other) => {
    const gap = apart(ahead, other);
    return other.id === hen.id || gap >= TURN_AWAY_DISTANCE || gap >= apart(hen, other);
  });
}

function clearWay(hen: FlockHen, others: readonly FlockHen[], wanted: number): number | undefined {
  const turn = [0, ...SIDEWAYS].find((each) => clear(hen, others, wanted + each));
  return turn === undefined ? undefined : wanted + turn;
}

function lasting(hen: FlockHen, mode: Mode, random: () => number, manner: Manner): number {
  const times = mode === 'walk' ? manner.walksLast : manner.stopsLast;
  return modeSeconds(hen.kind, mode, random) * times;
}

function paced(hen: FlockHen, random: () => number, { onTheWay }: Manner): FlockHen {
  if (!onTheWay) return hen;
  const pace = within(onTheWay.pace, random);
  return { ...hen, pace, turnIn: within(onTheWay.turnEvery, random) };
}

function suited(hen: FlockHen, random: () => number, manner: Manner): FlockHen {
  if (!manner.onTheWay) {
    if (hen.tickIn === undefined && hen.pace === undefined) return hen;
    return { ...hen, pace: undefined, turnIn: undefined, tickIn: undefined, bound: undefined };
  }
  return hen.mode === 'walk' && hen.pace === undefined ? paced(hen, random, manner) : hen;
}

function roomAhead(hen: Spot, heading: number): number {
  const until = (at: number, edge: number, way: number) =>
    way === 0 ? Infinity : (Math.sign(way) * edge - at) / way;
  return Math.min(until(hen.x, EDGE.x, Math.sin(heading)), until(hen.z, EDGE.z, Math.cos(heading)));
}

function roomiestWay(hen: Spot, random: () => number, { waysLookedAt }: Manner): number {
  const ways = Array.from({ length: waysLookedAt }, () => random() * 2 * Math.PI);
  return ways.reduce((best, way) => (roomAhead(hen, way) > roomAhead(hen, best) ? way : best));
}

const speedOf = (hen: FlockHen) => Math.min(HEN_SPEEDS[hen.kind] * (hen.pace ?? 1), FASTEST_WALK);

function detoured(
  hen: FlockHen,
  others: readonly FlockHen[],
  random: () => number,
  manner: Manner,
): FlockHen {
  const heading = clearWay(hen, others, hen.heading);
  if (heading === undefined) return begun(hen, 'stand', random, manner);
  return heading === hen.heading ? hen : { ...hen, heading, held: HEADING_HELD_SECONDS };
}

const freshlyChosen = (hen: FlockHen) => hen.held > HEADING_HELD_SECONDS - HEADING_KEPT_SECONDS;

function walkedTo(hen: FlockHen, to: Spot, heading: number): FlockHen {
  return { ...hen, x: to.x, z: to.z, heading, walked: hen.walked + apart(hen, to) };
}

function moved(hen: FlockHen, farmer: Spot, seconds: number): FlockHen {
  const distance = speedOf(hen) * seconds;
  let dx = Math.sin(hen.heading);
  let dz = Math.cos(hen.heading);
  if (Math.abs(hen.x + dx * distance) > EDGE.x) dx = -Math.sign(hen.x) * Math.abs(dx);
  if (Math.abs(hen.z + dz * distance) > EDGE.z) dz = -Math.sign(hen.z) * Math.abs(dz);
  const to = fencedHen({ x: hen.x + dx * distance, z: hen.z + dz * distance });
  if (!crowdsFarmer(farmer, hen, to)) return walkedTo(hen, to, Math.atan2(dx, dz));
  const side = Math.sin(hen.heading - Math.atan2(hen.x - farmer.x, hen.z - farmer.z)) < 0 ? -1 : 1;
  const way = slid(hen, farmer, side, distance);
  return way ? walkedTo(hen, way.to, way.heading) : hen;
}

const ESCAPES = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map(
  (part) => (part * Math.PI) / 8,
);

function parted(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
): FlockHen | undefined {
  const crowding = others.filter(
    (other) => other.id !== hen.id && apart(hen, other) < KEEP_APART + PART_EARLY,
  );
  if (crowding.length === 0 || freshlyChosen(hen)) return undefined;
  const room = (at: Spot) => Math.min(...crowding.map((other) => apart(at, other)));
  const distance = speedOf(hen) * seconds;
  const ways = ESCAPES.map((turn) => {
    const x = hen.x + Math.sin(hen.heading + turn) * distance;
    const to = fencedHen({ x, z: hen.z + Math.cos(hen.heading + turn) * distance });
    const open = !crowdsFarmer(farmer, hen, to) && room(to) > room(hen);
    return { to, open, heading: hen.heading + turn };
  }).filter((way) => way.open);
  const nearest = ways[0];
  if (!nearest || nearest.heading === hen.heading) return undefined;
  if (Math.cos(nearest.heading - hen.heading) >= 0)
    return walkedTo(hen, nearest.to, nearest.heading);
  if (hen.held > 0) return hen;
  return { ...walkedTo(hen, nearest.to, nearest.heading), held: HEADING_HELD_SECONDS };
}

function bumps(hen: FlockHen, to: Spot, others: readonly FlockHen[]): boolean {
  return others.some((other) => {
    const gap = apart(to, other);
    return other.id !== hen.id && gap < KEEP_APART && gap < apart(hen, other);
  });
}

function strolled(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
): FlockHen {
  const aside = parted(hen, others, farmer, seconds);
  if (aside) return aside;
  const on = moved(hen, farmer, seconds);
  const careful = hen.wary || hen.pace !== undefined;
  return careful && bumps(hen, on, others) ? hen : on;
}

function lived(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
  random: () => number,
  manner: Manner,
): FlockHen {
  const spent = Math.min(seconds, hen.left);
  const walking = hen.mode === 'walk' ? strolled(hen, others, farmer, spent) : hen;
  const after = { ...walking, left: hen.left - spent };
  if (after.left > 0) return after;
  const mode = NEXT_MODE[hen.mode];
  const heading = mode === 'walk' ? roomiestWay(after, random, manner) : after.heading;
  const due = hen.mode === 'peck' ? secondsUntilPeckIsDue(random) : after.due;
  const begins = { ...after, mode, heading, due, left: lasting(hen, mode, random, manner) };
  const next = mode === 'walk' ? paced(begins, random, manner) : begins;
  return seconds > spent ? lived(next, others, farmer, seconds - spent, random, manner) : next;
}

function begun(hen: FlockHen, mode: Mode, random: () => number, manner: Manner): FlockHen {
  if (hen.mode === mode) return hen;
  const begins = { ...hen, mode, left: lasting(hen, mode, random, manner) };
  return mode === 'walk' ? paced(begins, random, manner) : begins;
}

function closing(hen: FlockHen, others: readonly FlockHen[]): boolean {
  const [x, z] = [Math.sin(hen.heading), Math.cos(hen.heading)];
  return others.some((other) => {
    const ahead = x * (other.x - hen.x) + z * (other.z - hen.z) > 0;
    return other.id !== hen.id && ahead && apart(hen, other) < KEEP_APART;
  });
}

function turnedWhenDue(hen: FlockHen, random: () => number, manner: Manner): FlockHen {
  if (!manner.onTheWay || hen.turnIn === undefined || hen.turnIn > 0) return hen;
  const heading = hen.heading + (random() * 2 - 1) * manner.onTheWay.widestTurn;
  return paced({ ...hen, heading }, random, manner);
}

function steered(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  random: () => number,
  manner: Manner,
): FlockHen {
  if (hen.mode === 'walk' && hen.held > 0 && (freshlyChosen(hen) || !closing(hen, others)))
    return hen;
  const urged = urge(hen, others, farmer);
  if (urged !== undefined) {
    const crowded = others.some((other) => other.id !== hen.id && apart(hen, other) < KEEP_APART);
    const heading = crowded ? urged : clearWay(hen, others, urged);
    if (heading === undefined) return begun(hen, 'stand', random, manner);
    return { ...begun(hen, 'walk', random, manner), heading, held: HEADING_HELD_SECONDS };
  }
  if (hen.due <= 0) return begun(hen, 'peck', random, manner);
  if (hen.mode !== 'walk') return hen;
  return detoured(turnedWhenDue(hen, random, manner), others, random, manner);
}

function decided(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
  random: () => number,
  manner: Manner,
): FlockHen {
  const ready = steered(suited(hen, random, manner), others, farmer, random, manner);
  const turnIn = ready.turnIn === undefined ? undefined : ready.turnIn - seconds;
  const aged = { ...ready, due: ready.due - seconds, held: ready.held - seconds, turnIn };
  const after = lived(aged, others, farmer, seconds, random, manner);
  const setsOut = ready.mode !== 'walk' && after.mode === 'walk';
  return setsOut ? detoured(after, others, random, manner) : after;
}

const STRIDES_PER_SECOND = 30;
const STRIDE_SECONDS = 1 / STRIDES_PER_SECOND;
const WIDEST_FLIGHT = Math.PI / 2;
const TURN_PER_STRIDE = Math.PI / 5;
const ROOM_TO_FLEE = 1;
const STRIDES_PER_TURN = Math.round(FRIGHT_TURN_SECONDS * STRIDES_PER_SECOND);

export function isFrightened(hen: FlockHen): boolean {
  return hen.fright !== undefined;
}

const mannerOf = (hen: FlockHen, temper: Temper) => (hen.uneasy ? UNEASY : MANNERS[temper]);

function upset(hen: FlockHen, seconds: number | undefined, random: () => number): FlockHen {
  if (!seconds) return hen;
  const stops = hen.mode === 'walk' ? hen.left : lasting(hen, hen.mode, random, UNEASY);
  const left = Math.min(hen.left, stops);
  return { ...hen, left, uneasy: seconds, pace: undefined, turnIn: undefined };
}

const settled = (hen: FlockHen): FlockHen =>
  hen.uneasy === undefined || hen.uneasy > NO_TIME
    ? hen
    : { ...hen, uneasy: undefined, pace: undefined, turnIn: undefined };

export function shortenWalks(flock: readonly FlockHen[], random: () => number): FlockHen[] {
  return flock.map((hen) => {
    if (hen.mode !== 'walk') return hen;
    const left = Math.min(hen.left, modeSeconds(hen.kind, 'walk', random));
    return { ...hen, left, pace: undefined };
  });
}

export function frighten(
  flock: readonly FlockHen[],
  scare: Scare,
  random: () => number,
  temper: Temper = 'calm',
): FlockHen[] {
  const lasts = scare.seconds ?? FRIGHT_SECONDS;
  const mostTurns = Math.ceil(lasts[1] / FRIGHT_TURN_SECONDS);
  const reaches = (hen: FlockHen) => apart(hen, scare.from) <= scare.within;
  const wary = flock.some(reaches);
  return flock.map((each) => {
    const hen = { ...upset(each, scare.uneasy, random), wary: each.wary || wary };
    if (isFrightened(hen) || !reaches(hen)) return hen;
    const heading = scare.way ?? Math.atan2(hen.x - scare.from.x, hen.z - scare.from.z);
    const from = scare.way === undefined ? { x: scare.from.x, z: scare.from.z } : undefined;
    const seconds = within(lasts, random);
    const turns = Array.from({ length: mostTurns }, () => (random() * 2 - 1) * FRIGHT_TURN);
    const strides = Math.round(seconds * STRIDES_PER_SECOND);
    const fright = { strides, taken: 0, turns, strideLeft: 0, blocked: false, aim: heading, from };
    const left = lasting(hen, 'stand', random, mannerOf(hen, temper));
    return { ...hen, mode: 'walk', heading, held: 0, left, fright, bound: undefined };
  });
}

function strideEnd(hen: FlockHen): Spot {
  const { fright } = hen;
  if (!fright || fright.blocked || fright.strideLeft <= NO_TIME) return hen;
  const distance = FRIGHT_SPEED * fright.strideLeft;
  const x = hen.x + Math.sin(hen.heading) * distance;
  return fencedHen({ x, z: hen.z + Math.cos(hen.heading) * distance });
}

function runsFree(
  hen: FlockHen,
  others: readonly FlockHen[],
  farmer: Spot,
  heading: number,
): boolean {
  const distance = FRIGHT_SPEED * STRIDE_SECONDS;
  const x = hen.x + Math.sin(heading) * distance;
  const to = { x, z: hen.z + Math.cos(heading) * distance };
  if (Math.abs(to.x) > EDGE.x || Math.abs(to.z) > EDGE.z) return false;
  if (crowdsFarmer(farmer, hen, to)) return false;
  return others.every((other) => {
    const gap = apart(to, strideEnd(other));
    return other.id === hen.id || gap >= KEEP_APART || gap > apart(hen, other);
  });
}

function aimed(hen: FlockHen, { from, taken, turns, aim }: Fright): number {
  if (taken % STRIDES_PER_TURN !== 0) return aim;
  const wanted = hen.heading + (turns[taken / STRIDES_PER_TURN] ?? 0);
  if (!from) return wanted;
  const away = Math.atan2(hen.x - from.x, hen.z - from.z);
  const fleeing = away + clamped(swung(away, wanted), WIDEST_FLIGHT);
  return roomAhead(hen, fleeing) < ROOM_TO_FLEE ? hen.heading : fleeing;
}

function nextStride(hen: FlockHen, others: readonly FlockHen[], farmer: Spot): FlockHen {
  const { fright } = hen;
  if (!fright || fright.strideLeft > NO_TIME) return hen;
  const aim = aimed(hen, fright);
  const wanted = hen.heading + clamped(swung(hen.heading, aim), TURN_PER_STRIDE);
  const ways = [wanted, ...ESCAPES.map((each) => hen.heading + each)];
  const free = ways.find((way) => runsFree(hen, others, farmer, way));
  const stride = {
    ...fright,
    taken: fright.taken + 1,
    strideLeft: STRIDE_SECONDS,
    blocked: free === undefined,
    aim: free === wanted ? aim : (free ?? hen.heading),
  };
  return { ...hen, heading: free ?? hen.heading, fright: stride };
}

function ran(hen: FlockHen, seconds: number): FlockHen {
  const { fright } = hen;
  if (!fright) return hen;
  const distance = fright.blocked ? 0 : FRIGHT_SPEED * seconds;
  const x = hen.x + Math.sin(hen.heading) * distance;
  const to = fencedHen({ x, z: hen.z + Math.cos(hen.heading) * distance });
  const strideLeft = fright.strideLeft - seconds;
  const over = fright.taken === fright.strides && strideLeft <= NO_TIME;
  const after = { ...walkedTo(hen, to, hen.heading), due: hen.due - seconds };
  return over
    ? { ...after, mode: 'stand', fright: undefined }
    : { ...after, fright: { ...fright, strideLeft } };
}

function afterRunning(flock: readonly FlockHen[], farmer: Spot, seconds: number): FlockHen[] {
  let hens = [...flock];
  let rest = seconds;
  while (rest > NO_TIME && hens.some(isFrightened)) {
    hens.forEach((hen, at) => {
      hens[at] = nextStride(hen, hens, farmer);
    });
    const part = Math.min(rest, ...hens.flatMap((hen) => hen.fright?.strideLeft ?? []));
    hens = hens.map((hen) => ran(hen, part));
    rest -= part;
  }
  return hens;
}

function ticked(
  flock: readonly FlockHen[],
  farmer: Spot,
  random: () => number,
  temper: Temper,
): FlockHen[] {
  const hens = [...flock];
  hens.forEach((hen, at) => {
    if (!isFrightened(hen)) {
      hens[at] = decided(hen, hens, farmer, TICK_SECONDS, random, mannerOf(hen, temper));
    }
  });
  return hens.map((hen, at) => {
    const uneasy = hen.uneasy && hen.uneasy - TICK_SECONDS;
    if (isFrightened(hen)) return { ...hen, uneasy, tickIn: TICK_SECONDS };
    const { x, z, walked } = flock[at]!;
    const bound = { x: hen.x, z: hen.z, walked: hen.walked };
    return { ...hen, x, z, walked, bound, uneasy, tickIn: TICK_SECONDS };
  });
}

function carried(hen: FlockHen, seconds: number): FlockHen {
  const { bound, tickIn = 0 } = hen;
  const left = tickIn - seconds;
  if (!bound) return { ...hen, tickIn: left };
  if (left <= NO_TIME) return { ...hen, ...bound, tickIn: left };
  const share = seconds / tickIn;
  const towards = (from: number, to: number) => from + (to - from) * share;
  const x = towards(hen.x, bound.x);
  const z = towards(hen.z, bound.z);
  return { ...hen, x, z, walked: towards(hen.walked, bound.walked), tickIn: left };
}

const onTheClock = (flock: readonly FlockHen[], temper: Temper) =>
  !!MANNERS[temper].onTheWay || flock.some((hen) => hen.uneasy);

function wandered(
  flock: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
  random: () => number,
  temper: Temper,
): FlockHen[] {
  let hens = [...flock];
  let rest = Math.min(seconds, LONGEST_FRAME_SECONDS);
  while (rest > NO_TIME && hens.length > 0) {
    if ((hens[0]?.tickIn ?? 0) <= NO_TIME) {
      hens = hens.map(settled);
      if (!onTheClock(hens, temper)) return stepFlock(hens, farmer, rest, random, temper);
      hens = ticked(hens, farmer, random, temper);
    }
    const strides = hens.flatMap((hen) => hen.fright?.strideLeft ?? []);
    const moments = [hens[0]!.tickIn!, ...strides].filter((moment) => moment > NO_TIME);
    const part = Math.min(rest, ...moments);
    hens = afterRunning(hens, farmer, part).map((hen) => carried(hen, part));
    rest -= part;
  }
  return hens;
}

export function stepFlock(
  flock: readonly FlockHen[],
  farmer: Spot,
  seconds: number,
  random: () => number,
  temper: Temper = 'calm',
): FlockHen[] {
  if (onTheClock(flock, temper)) return wandered(flock, farmer, seconds, random, temper);
  const manner = MANNERS[temper];
  let hens = [...flock];
  for (const step of steps(seconds)) {
    const running = hens.map(isFrightened);
    hens = afterRunning(hens, farmer, step);
    hens.forEach((hen, at) => {
      if (!running[at]) hens[at] = decided(hen, hens, farmer, step, random, manner);
    });
  }
  return hens;
}
