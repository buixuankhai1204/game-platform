import {
  BALL_RADIUS,
  CELLS,
  distanceFromMiddleLine,
  type Beam,
  type Place,
  type Snow,
} from './ball';
import type { Morning } from './morning';

export const LEFTMOST = 105;
export const RIGHTMOST = 645;
export const TOP_SPEED = 1100;
export const PATCH_PASSES_BEFORE_STRIKE_MS = 380;
const SHARE_OF_REACH = 0.4;
const FARTHEST_FROM_PATCH = 280;
const MARGIN = 6;
const MOST_DRAWS = 40;
const ANGLES_APART = 0.5;
const PATCHES_TO_A_FREE_ONE = 4;

export interface Ball {
  readonly x: number;
  readonly snow: Snow;
}

export interface NumberedPatch {
  readonly x: number;
  readonly number: number;
}

export interface Announcement {
  readonly beams: readonly Beam[];
  readonly waysOut: readonly number[];
  readonly totalMs: number;
  readonly leftMs: number;
}

type Random = () => number;

const between = (from: number, to: number, random: Random) => from + (to - from) * random();

const clearance = (halfWidth: number) => BALL_RADIUS + halfWidth + MARGIN;

function targetOf({ x, snow }: Ball, patch: NumberedPatch | null, random: Random): Place {
  if (patch && patch.number % PATCHES_TO_A_FREE_ONE !== 0) return { x: patch.x, y: 0 };
  const left = CELLS.filter((_, index) => snow[index]);
  const cell = left[Math.floor(random() * left.length)] ?? { x: 0, y: 0 };
  return { x: x + cell.x, y: cell.y };
}

function wayOut(from: number, farthest: number, target: number, gap: number, random: Random) {
  const first = Math.max(LEFTMOST, from - farthest);
  const last = Math.min(RIGHTMOST, from + farthest);
  const leftRoom = Math.max(0, Math.min(last, target - gap) - first);
  const rightRoom = Math.max(0, last - Math.max(first, target + gap));
  const along = random() * (leftRoom + rightRoom);
  return along < leftRoom ? first + along : last - rightRoom + (along - leftRoom);
}

function drawUntil(draw: () => Beam, fits: (beam: Beam) => boolean): Beam | null {
  for (let draws = 0; draws < MOST_DRAWS; draws++) {
    const beam = draw();
    if (fits(beam)) return beam;
  }
  return null;
}

const areApart = (one: Beam, other: Beam) =>
  Math.abs(one.x - other.x) > one.halfWidth + other.halfWidth ||
  Math.abs(one.angle - other.angle) > ANGLES_APART;

export function announce(
  ball: Ball,
  patch: NumberedPatch | null,
  { announceMs, halfWidth, mostBeams, steepest }: Morning,
  random: Random,
): Announcement {
  const target = targetOf(ball, patch, random);
  const gap = clearance(halfWidth);
  const reach = (SHARE_OF_REACH * TOP_SPEED * announceMs) / 1000;
  const waysOut = [wayOut(ball.x, reach, target.x, gap, random)];
  if (patch) waysOut.push(wayOut(patch.x, FARTHEST_FROM_PATCH, target.x, gap, random));

  const keepsClear = (beam: Beam) =>
    waysOut.every((x) => distanceFromMiddleLine(beam, { x, y: 0 }) >= gap);
  const slant = () => between(-steepest, steepest, random);
  const overTarget = (angle: number): Beam => ({
    x: target.x - target.y * Math.tan(angle),
    angle,
    halfWidth,
  });
  const anywhere = (): Beam => ({
    x: between(LEFTMOST - BALL_RADIUS, RIGHTMOST + BALL_RADIUS, random),
    angle: slant(),
    halfWidth,
  });

  const beams = [drawUntil(() => overTarget(slant()), keepsClear) ?? overTarget(0)];
  const wanted = 1 + Math.floor(random() * mostBeams);
  for (let more = 1; more < wanted; more++) {
    const beam = drawUntil(
      anywhere,
      (drawn) => keepsClear(drawn) && beams.every((other) => areApart(drawn, other)),
    );
    if (beam) beams.push(beam);
  }
  return { beams, waysOut, totalMs: announceMs, leftMs: announceMs };
}
