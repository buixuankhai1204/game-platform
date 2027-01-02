import { distanceBetween, type Point, type Web } from './tangles';

export const HEDGE = { left: 60, right: 690, top: 280, bottom: 1120 };
export const KNOTS_APART = 96;

const AT_LIMIT_FROM = 1;
const ROUNDING = 1e-6;
const RING_WIDTH = 8;
const WIDEST_RING = 240;
const PLACES_ON_RING = 48;
const POINTS_ON_RIM = 72;

interface Circle {
  readonly middle: Point;
  readonly radius: number;
}

export function withKnotAt(web: Web, knot: number, { x, y }: Point): Web {
  return { ...web, knots: web.knots.map((old, i) => (i === knot ? { ...old, x, y } : old)) };
}

export function isInReach(web: Web, knot: number, place: Point, spare = 0): boolean {
  return (
    place.x >= HEDGE.left &&
    place.x <= HEDGE.right &&
    place.y >= HEDGE.top &&
    place.y <= HEDGE.bottom &&
    web.threads.every(({ from, to, limit }) => {
      if (from !== knot && to !== knot) return true;
      return distanceBetween(place, web.knots[from === knot ? to : from]!) <= limit - spare;
    })
  );
}

export function isFree(web: Web, knot: number, place: Point, apart = KNOTS_APART): boolean {
  return web.knots.every((other, i) => i === knot || distanceBetween(place, other) >= apart);
}

export function nearestInReach(web: Web, knot: number, wanted: Point): Point {
  if (isInReach(web, knot, wanted)) return { x: wanted.x, y: wanted.y };
  const circles = limitsOf(web, knot).map((c) => ({ ...c, radius: c.radius - ROUNDING }));
  const places = [
    clampedToHedge(wanted),
    ...circles.map((circle) => nearestOnCircle(circle, wanted)),
    ...circles.flatMap(whereCircleMeetsHedge),
    ...circles.flatMap((circle, i) =>
      circles.slice(i + 1).flatMap((other) => whereCirclesMeet(circle, other)),
    ),
  ];
  const { x, y } = web.knots[knot]!;
  return places
    .filter((place) => isInReach(web, knot, place))
    .reduce(
      (best, place) =>
        distanceBetween(place, wanted) < distanceBetween(best, wanted) ? place : best,
      { x, y },
    );
}

export function nearestFree(web: Web, knot: number, place: Point, takenFrom: Point): Point {
  const canLie = (there: Point) => isFree(web, knot, there) && isInReach(web, knot, there);
  if (canLie(place)) return { x: place.x, y: place.y };
  for (let away = RING_WIDTH; away <= WIDEST_RING; away += RING_WIDTH) {
    const found = directions(PLACES_ON_RING)
      .map((way) => along(place, way, away))
      .find(canLie);
    if (found) return found;
  }
  return { x: takenFrom.x, y: takenFrom.y };
}

export function threadsAtLimit(web: Web, knot: number): number[] {
  return web.threads.flatMap(({ from, to, limit }, i) => {
    if (from !== knot && to !== knot) return [];
    const length = distanceBetween(web.knots[from]!, web.knots[to]!);
    return length >= limit - AT_LIMIT_FROM ? [i] : [];
  });
}

export function rimOfReach(web: Web, knot: number): Point[] {
  const from = web.knots[knot]!;
  const circles = limitsOf(web, knot);
  return directions(POINTS_ON_RIM).map((way) => {
    const farthest = Math.min(
      farthestInHedge(from.x, way.x, HEDGE.left, HEDGE.right),
      farthestInHedge(from.y, way.y, HEDGE.top, HEDGE.bottom),
      ...circles.map((circle) => farthestInCircle(circle, from, way)),
    );
    return clampedToHedge(along(from, way, Math.max(0, farthest - ROUNDING)));
  });
}

function limitsOf({ knots, threads }: Web, knot: number): Circle[] {
  return threads.flatMap(({ from, to, limit }) => {
    if (from !== knot && to !== knot) return [];
    return [{ middle: knots[from === knot ? to : from]!, radius: limit }];
  });
}

function clampedToHedge({ x, y }: Point): Point {
  return {
    x: Math.min(HEDGE.right, Math.max(HEDGE.left, x)),
    y: Math.min(HEDGE.bottom, Math.max(HEDGE.top, y)),
  };
}

function along(from: Point, way: Point, distance: number): Point {
  return { x: from.x + way.x * distance, y: from.y + way.y * distance };
}

function directions(count: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    return { x: withoutRounding(Math.cos(angle)), y: withoutRounding(Math.sin(angle)) };
  });
}

function withoutRounding(part: number): number {
  return Math.round(part * 1e12) / 1e12;
}

function farthestInHedge(from: number, way: number, low: number, high: number): number {
  if (way === 0) return Infinity;
  return ((way > 0 ? high : low) - from) / way;
}

function farthestInCircle({ middle, radius }: Circle, from: Point, way: Point): number {
  const x = from.x - middle.x;
  const y = from.y - middle.y;
  const towards = x * way.x + y * way.y;
  return Math.sqrt(Math.max(0, towards ** 2 - x ** 2 - y ** 2 + radius ** 2)) - towards;
}

function nearestOnCircle({ middle, radius }: Circle, wanted: Point): Point {
  const share = radius / Math.max(radius, distanceBetween(middle, wanted));
  return {
    x: middle.x + share * (wanted.x - middle.x),
    y: middle.y + share * (wanted.y - middle.y),
  };
}

function whereCircleMeetsHedge({ middle, radius }: Circle): Point[] {
  const halfChord = (distance: number) => Math.sqrt(radius ** 2 - distance ** 2);
  const sides = [HEDGE.left, HEDGE.right].flatMap((x) => {
    const half = halfChord(x - middle.x);
    return [middle.y - half, middle.y + half].map((y) => ({ x, y }));
  });
  const ends = [HEDGE.top, HEDGE.bottom].flatMap((y) => {
    const half = halfChord(y - middle.y);
    return [middle.x - half, middle.x + half].map((x) => ({ x, y }));
  });
  return [...sides, ...ends];
}

function whereCirclesMeet(one: Circle, other: Circle): Point[] {
  const apart = distanceBetween(one.middle, other.middle);
  const way = {
    x: (other.middle.x - one.middle.x) / apart,
    y: (other.middle.y - one.middle.y) / apart,
  };
  const forward = (apart ** 2 + one.radius ** 2 - other.radius ** 2) / (2 * apart);
  const aside = Math.sqrt(one.radius ** 2 - forward ** 2);
  const between = along(one.middle, way, forward);
  return [aside, -aside].map((distance) => along(between, { x: -way.y, y: way.x }, distance));
}
