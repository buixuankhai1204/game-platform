import { distanceBetween, type Point, type Web } from './tangles';

export const LIFT_IN_MS = 120;

const TOUCH_WITHIN = 96;
const DRAG_FROM = 16;
const ABOVE_FINGER = 110;

export interface Hold {
  readonly knot: number;
  readonly start: Point;
  readonly takenFrom: Point;
  readonly wanted: Point;
  readonly lifts: boolean;
  readonly isDragged: boolean;
  readonly liftMs: number;
}

export function knotNear({ knots }: Web, finger: Point): number | null {
  const near = knots
    .map((knot, index) => ({ index, onTwig: knot.onTwig, away: distanceBetween(knot, finger) }))
    .filter(({ away }) => away < TOUCH_WITHIN)
    .sort((a, b) => a.away - b.away || Number(a.onTwig) - Number(b.onTwig));
  return near[0]?.index ?? null;
}

export function takeHold(web: Web, knot: number, finger: Point, lifts: boolean): Hold {
  const { x, y } = web.knots[knot]!;
  const takenFrom = { x, y };
  return {
    knot,
    start: finger,
    takenFrom,
    wanted: takenFrom,
    lifts,
    isDragged: false,
    liftMs: 0,
  };
}

export function follow(hold: Hold, finger: Point): Hold {
  const { start, takenFrom, lifts } = hold;
  if (!lifts) {
    const wanted = {
      x: takenFrom.x + finger.x - start.x,
      y: takenFrom.y + finger.y - start.y,
    };
    return { ...hold, isDragged: true, liftMs: LIFT_IN_MS, wanted };
  }
  if (!hold.isDragged && distanceBetween(start, finger) < DRAG_FROM) return hold;
  return { ...hold, isDragged: true, wanted: { x: finger.x, y: finger.y - ABOVE_FINGER } };
}

export function lift(hold: Hold, elapsedMs: number): Hold {
  if (!hold.isDragged || hold.liftMs >= LIFT_IN_MS) return hold;
  return { ...hold, liftMs: Math.min(LIFT_IN_MS, hold.liftMs + elapsedMs) };
}

export function placeOf({ takenFrom, wanted, liftMs }: Hold): Point {
  if (liftMs >= LIFT_IN_MS) return wanted;
  const share = liftMs / LIFT_IN_MS;
  return {
    x: takenFrom.x + share * (wanted.x - takenFrom.x),
    y: takenFrom.y + share * (wanted.y - takenFrom.y),
  };
}
