const TOO_NEAR = 12;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Knot extends Point {
  readonly onTwig: boolean;
}

export interface Thread {
  readonly from: number;
  readonly to: number;
  readonly limit: number;
}

export interface Web {
  readonly knots: readonly Knot[];
  readonly threads: readonly Thread[];
}

export interface Tangle {
  readonly first: number;
  readonly second: number;
  readonly mark: Point;
}

type Ends = Pick<Thread, 'from' | 'to'>;

export function tanglesOf({ knots, threads }: Web): Tangle[] {
  return threads.flatMap((thread, first) =>
    threads.slice(first + 1).flatMap((other, after) => {
      const mark = tangleMark(knots, thread, other);
      return mark ? [{ first, second: first + 1 + after, mark }] : [];
    }),
  );
}

export function tangleMark(
  knots: readonly Point[],
  thread: Ends,
  other: Ends,
  tooNear = TOO_NEAR,
): Point | null {
  return crossing(knots, thread, other) ?? endTooNear(knots, thread, other, tooNear);
}

export function distanceBetween(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function crossing(knots: readonly Point[], thread: Ends, other: Ends): Point | null {
  const [a, b] = [knots[thread.from]!, knots[thread.to]!];
  const [c, d] = [knots[other.from]!, knots[other.to]!];
  const sideOfA = sideOf(c, d, a);
  const sideOfB = sideOf(c, d, b);
  if (sideOfA * sideOfB >= 0 || sideOf(a, b, c) * sideOf(a, b, d) >= 0) return null;
  const along = sideOfA / (sideOfA - sideOfB);
  return { x: a.x + along * (b.x - a.x), y: a.y + along * (b.y - a.y) };
}

function endTooNear(
  knots: readonly Point[],
  thread: Ends,
  other: Ends,
  tooNear: number,
): Point | null {
  let mark: Point | null = null;
  const look = (end: number, strange: Ends) => {
    if (end === strange.from || end === strange.to) return;
    const { x, y } = knots[end]!;
    if (distanceToThread({ x, y }, knots[strange.from]!, knots[strange.to]!) >= tooNear) return;
    if (!mark || x < mark.x || (x === mark.x && y < mark.y)) mark = { x, y };
  };
  look(thread.from, other);
  look(thread.to, other);
  look(other.from, thread);
  look(other.to, thread);
  return mark;
}

function sideOf(from: Point, to: Point, place: Point): number {
  return (to.x - from.x) * (place.y - from.y) - (to.y - from.y) * (place.x - from.x);
}

function distanceToThread(place: Point, from: Point, to: Point): number {
  const acrossX = to.x - from.x;
  const acrossY = to.y - from.y;
  const length = acrossX ** 2 + acrossY ** 2;
  const ahead = (place.x - from.x) * acrossX + (place.y - from.y) * acrossY;
  const nearest = length === 0 ? 0 : Math.min(1, Math.max(0, ahead / length));
  return distanceBetween(place, { x: from.x + nearest * acrossX, y: from.y + nearest * acrossY });
}
