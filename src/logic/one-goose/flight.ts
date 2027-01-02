import type { Level } from './level';

export const TICKS_PER_SECOND = 120;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
export const NO_RETURN_TICKS = 60;
export const WAY_IN_TICKS = 108;
export const CLOUD_START = 60;
export const LOWEST_PLACE = 1230;
export const SMALLEST_GAP = 205;
export const CLOSED_AFTER_FALL = 80;

const SIGN_MS = 900;
const FALL_SPEED = 110;
const OWN_SPEED_AT_START = 500;
const TOUCH = 70;
const CLEAR = 85;
const BEAK = 35;
const FITTING_SPEED = 60;
const FASTEST = 200;
const SLOWEST = -360;
const CALM_CHANGE = 340;
const MUCH = 1.35;
const LITTLE = 0.72;
const ROUNDING = 1e-6;

export type Wind = 'headwind' | 'calm' | 'tailwind';

export interface Fall {
  readonly goose: number;
  readonly signAtMs: number;
  readonly way: number;
}

export interface Flock {
  readonly geese: readonly number[];
  readonly falls: readonly Fall[];
  readonly start: number;
  readonly wind: Wind;
  readonly level: Level;
}

export interface Flight {
  readonly y: number;
  readonly faster: number;
  readonly wayIn: number;
  readonly geese: readonly number[];
  readonly cloud: number;
  readonly fallsMs: number;
  readonly end: 'joined' | 'bumped' | 'sky ended' | null;
}

export const GAIN: Readonly<Record<Wind, number>> = {
  headwind: CALM_CHANGE * LITTLE,
  calm: CALM_CHANGE,
  tailwind: CALM_CHANGE * MUCH,
};

export const LOSS: Readonly<Record<Wind, number>> = {
  headwind: CALM_CHANGE * MUCH,
  calm: CALM_CHANGE,
  tailwind: CALM_CHANGE * LITTLE,
};

export function beginFlight(flock: Flock): Flight {
  return {
    y: flock.start,
    faster: OWN_SPEED_AT_START - flock.level.flockSpeed,
    wayIn: 0,
    geese: flock.geese,
    cloud: CLOUD_START,
    fallsMs: 0,
    end: null,
  };
}

export function tick(flight: Flight, flock: Flock, held: boolean): Flight {
  if (flight.end) return flight;
  const turnedIn = isPastReturn(flight);
  const moved = move(flight, flock.wind, held);
  const fallsMs = turnedIn ? flight.fallsMs : flight.fallsMs + TICK_MS;
  const geese = turnedIn ? flight.geese : geeseAfter(flock, fallsMs);
  const cloud = flight.cloud + flock.level.cloudSpeed / TICKS_PER_SECOND;
  const further = turnedIn || (speedFits(moved.faster) && hasRoom(moved.y, geese));
  const wayIn = further ? flight.wayIn + 1 : Math.max(0, flight.wayIn - 1);
  const next = { ...moved, wayIn, geese, cloud, fallsMs, end: null };
  return { ...next, end: turnedIn ? endOfWayIn(next) : endOfSky(next) };
}

export function speedFits(faster: number): boolean {
  return Math.abs(faster) <= FITTING_SPEED;
}

export function placeOf(geese: readonly number[], goose: number): number {
  return geese[goose] ?? NaN;
}

export function hasGapBehind(geese: readonly number[], goose: number): boolean {
  return placeOf(geese, goose + 1) - placeOf(geese, goose) >= SMALLEST_GAP - ROUNDING;
}

export function hasRoom(y: number, geese: readonly number[]): boolean {
  const ahead = geese.findIndex((goose) => goose > y) - 1;
  return (
    hasGapBehind(geese, ahead) &&
    y - placeOf(geese, ahead) >= CLEAR &&
    placeOf(geese, ahead + 1) - y >= CLEAR
  );
}

export function isPastReturn(flight: Flight): boolean {
  return flight.wayIn >= NO_RETURN_TICKS;
}

export function geeseAfter(flock: Flock, fallsMs: number): readonly number[] {
  const begun = flock.falls.filter((fall) => hasBegun(fall, fallsMs));
  if (begun.length === 0) return flock.geese;
  return begun.reduce(
    (geese, { goose, signAtMs, way }) =>
      movedBack(geese, goose, Math.min(way, ((fallsMs - signAtMs - SIGN_MS) * FALL_SPEED) / 1000)),
    flock.geese,
  );
}

export function hasBegun({ signAtMs }: Fall, fallsMs: number): boolean {
  return fallsMs > signAtMs + SIGN_MS;
}

export function movedBack(geese: readonly number[], tired: number, way: number): readonly number[] {
  return geese.map((place, goose) => (goose === tired ? place + way : place));
}

export function tiredGoose(flock: Flock, fallsMs: number): number | null {
  const fall = flock.falls.find(
    (each) => fallsMs >= each.signAtMs && fallsMs < each.signAtMs + tiredMs(each.way),
  );
  return fall?.goose ?? null;
}

export function tiredMs(way: number): number {
  return SIGN_MS + (way / FALL_SPEED) * 1000;
}

export function msToCloud(y: number, cloud: number, cloudSpeed: number): number {
  return ((y - BEAK - cloud) / cloudSpeed) * 1000;
}

function move(flight: Flight, wind: Wind, held: boolean): Pick<Flight, 'y' | 'faster'> {
  const change = (held ? GAIN[wind] : -LOSS[wind]) / TICKS_PER_SECOND;
  const faster = Math.min(FASTEST, Math.max(SLOWEST, flight.faster + change));
  const y = flight.y - faster / TICKS_PER_SECOND;
  return y < LOWEST_PLACE ? { y, faster } : { y: LOWEST_PLACE, faster: 0 };
}

function endOfWayIn({ y, geese, wayIn }: Flight): Flight['end'] {
  if (geese.some((goose) => Math.abs(goose - y) < TOUCH)) return 'bumped';
  return wayIn >= WAY_IN_TICKS ? 'joined' : null;
}

function endOfSky(flight: Flight): Flight['end'] {
  return !isPastReturn(flight) && flight.cloud >= flight.y - BEAK ? 'sky ended' : null;
}
