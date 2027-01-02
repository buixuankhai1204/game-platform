import type { Order } from './market';

export const PLACES = 180;
export const DEGREES_A_PLACE = 2;
export const BLADE_DEGREES = 8;
export const GAP_REACH = 30;
export const COUNTED_FROM = 38;
export const MOST_LEFT_STANDING = 16;

const TURN = 360;
const TAKEN_BY_A_PASS = 18;
const KNOT_REACH = 10;
const ROUNDING = 1e-9;
const LEAST_BETWEEN_KNOTS = 110;
const FIRST_KNOT_PASSED_BY = 30;
const LEAST_INNER = 120;
const INNER_SPREAD = 60;
const LEAST_ABOVE_RING = 30;
const ABOVE_RING_SPREAD = 30;
const CRESTS = [2, 3, 5];
const LOWEST_WAVE = 0.3;
const VERY_ROUND = 30;
const ROUND = 40;

export interface Piece {
  readonly wood: readonly number[];
  readonly knots: readonly number[];
  readonly inner: number;
  readonly outer: number;
  readonly degreesPerSecond: number;
  readonly turned: number;
}

export type Chisel = 'up' | 'down';

export interface Spoilt {
  readonly kind: 'split' | 'thin';
  readonly afterDegrees: number;
}

export interface Turned {
  readonly piece: Piece;
  readonly spoilt: Spoilt | null;
}

export function createPiece(order: Order, random: () => number): Piece {
  const inner = LEAST_INNER + random() * INNER_SPREAD;
  const outer = inner + order.ringWidth;
  const mean = outer + LEAST_ABOVE_RING + random() * ABOVE_RING_SPREAD;
  const wood = roughness(random).map((height) => mean + height * order.roughness);
  const knots = spreadKnots(order.knots, random);
  return { wood, knots, inner, outer, degreesPerSecond: order.degreesPerSecond, turned: 0 };
}

export function turn(piece: Piece, degrees: number, chisel: Chisel): Turned {
  if (chisel === 'up') return { piece: turnedBy(piece, degrees), spoilt: null };
  const spoilt = firstSpoilt(piece);
  if (spoilt.afterDegrees > degrees) return { piece: cut(piece, degrees), spoilt: null };
  return { piece: cut(piece, spoilt.afterDegrees), spoilt };
}

export function degreesFromKnot(piece: Piece, degree: number): number {
  return Math.min(
    ...piece.knots.map((knot) => {
      const ahead = within(degree - knot);
      return Math.min(ahead, TURN - ahead);
    }),
  );
}

export function isCounted(piece: Piece, place: number): boolean {
  return degreesFromKnot(piece, place * DEGREES_A_PLACE) >= COUNTED_FROM;
}

export function standsOut(piece: Piece, place: number): boolean {
  return piece.wood[place]! > piece.outer && isCounted(piece, place);
}

export function degreesStandingOut(piece: Piece): number {
  return piece.wood.filter((_, place) => standsOut(piece, place)).length * DEGREES_A_PLACE;
}

export function isFinished(piece: Piece): boolean {
  return degreesStandingOut(piece) <= MOST_LEFT_STANDING;
}

export function coinsFor(piece: Piece): 1 | 2 | 3 {
  const counted = countedWood(piece);
  const unevenness = Math.max(...counted) - Math.min(...counted);
  if (unevenness <= VERY_ROUND) return 3;
  return unevenness <= ROUND ? 2 : 1;
}

function countedWood(piece: Piece): number[] {
  return piece.wood.filter((_, place) => isCounted(piece, place));
}

function within(degrees: number): number {
  return ((degrees % TURN) + TURN) % TURN;
}

function turnedBy(piece: Piece, degrees: number): Piece {
  return { ...piece, turned: within(piece.turned + degrees) };
}

function cut(piece: Piece, degrees: number): Piece {
  const wood = piece.wood.map((radius, place) => {
    const entered = sinceBladeEntered(piece, place);
    const passed = bladePassed(entered + degrees) - bladePassed(entered);
    return radius - (TAKEN_BY_A_PASS * passed) / BLADE_DEGREES;
  });
  return turnedBy({ ...piece, wood }, degrees);
}

function sinceBladeEntered(piece: Piece, place: number): number {
  return within(piece.turned - place * DEGREES_A_PLACE + BLADE_DEGREES / 2);
}

function bladePassed(degrees: number): number {
  return Math.floor(degrees / TURN) * BLADE_DEGREES + Math.min(degrees % TURN, BLADE_DEGREES);
}

function degreesToPass(passed: number): number {
  return Math.floor(passed / BLADE_DEGREES) * TURN + (passed % BLADE_DEGREES);
}

function firstSpoilt(piece: Piece): Spoilt {
  const split = Math.min(...piece.knots.map((knot) => degreesUntilKnot(piece, knot)));
  const thin = Math.min(...piece.wood.map((_, place) => degreesUntilThin(piece, place)));
  return split <= thin
    ? { kind: 'split', afterDegrees: split }
    : { kind: 'thin', afterDegrees: thin };
}

function degreesUntilKnot(piece: Piece, knot: number): number {
  const sinceReached = within(piece.turned - knot + KNOT_REACH);
  return sinceReached <= 2 * KNOT_REACH ? 0 : TURN - sinceReached;
}

function degreesUntilThin(piece: Piece, place: number): number {
  const entered = sinceBladeEntered(piece, place);
  const spare = Math.max(0, piece.wood[place]! - piece.inner) + ROUNDING;
  const needed = (spare * BLADE_DEGREES) / TAKEN_BY_A_PASS;
  return degreesToPass(bladePassed(entered) + needed) - entered;
}

function roughness(random: () => number): number[] {
  const waves = CRESTS.map((crests) => ({
    crests,
    height: (LOWEST_WAVE + (1 - LOWEST_WAVE) * random()) / Math.sqrt(crests),
    start: random() * 2 * Math.PI,
  }));
  const heights = Array.from({ length: PLACES }, (_, place) =>
    waves.reduce(
      (sum, { crests, height, start }) =>
        sum + height * Math.sin((2 * Math.PI * crests * place) / PLACES + start),
      0,
    ),
  );
  const greatest = Math.max(...heights.map(Math.abs));
  return heights.map((height) => height / greatest);
}

function spreadKnots(count: number, random: () => number): number[] {
  if (count === 0) return [];
  const spare = TURN - count * LEAST_BETWEEN_KNOTS;
  const shares = Array.from({ length: count - 1 }, () => random() * spare).sort((a, b) => a - b);
  const distances = [...shares, spare]
    .map((end, index) => LEAST_BETWEEN_KNOTS + end - (shares[index - 1] ?? 0))
    .sort((a, b) => b - a);
  let knot = TURN - FIRST_KNOT_PASSED_BY;
  return distances.map((distance) => {
    const place = within(knot);
    knot += distance;
    return place;
  });
}
