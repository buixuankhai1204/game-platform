import type { WebSize } from './morning';
import { HEDGE, isFree, isInReach, withKnotAt } from './reach';
import { distanceBetween, tangleMark, tanglesOf, type Point, type Web } from './tangles';

const PLACES_APART = 130;
const CLEAR_BY = 30;
const MOST_THREADS_AT_KNOT = 5;
const LEAST_THREADS_AT_KNOT = 2;
const LIMIT_TO_LENGTH = 1.7;
const SHORTEST_LIMIT = 320;
const GRID = 42;
const LEAST_MOVE = 150;
const SPARE_AT_LIMIT = 8;
const SPARE_APART = 104;
const PLACES_TO_DRAW_FROM = 8;
const MOST_DRAWS = 20;

const COLUMNS = Math.floor((HEDGE.right - HEDGE.left) / GRID) + 1;
const ROWS = Math.floor((HEDGE.bottom - HEDGE.top) / GRID) + 1;
const GRID_OF_HEDGE: readonly Point[] = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
  x: HEDGE.left + (i % COLUMNS) * GRID,
  y: HEDGE.top + Math.floor(i / COLUMNS) * GRID,
}));

type Random = () => number;

export interface Move {
  readonly knot: number;
  readonly from: Point;
  readonly to: Point;
}

export interface Woven {
  readonly web: Web;
  readonly madeBy: readonly Move[];
}

interface Choice {
  readonly place: Point;
  readonly tangles: number;
}

interface Pair {
  readonly from: number;
  readonly to: number;
}

export function weave(size: WebSize, random: Random): Woven {
  for (let draw = 0; draw < MOST_DRAWS; draw += 1) {
    const woven = weaveOnce(size, random);
    if (isGoodWeb(woven.web, size)) return woven;
  }
  return weaveOnce(size, () => 0.5);
}

function weaveOnce(size: WebSize, random: Random): Woven {
  const places = drawPlaces(size.knots, random);
  const tied = shuffled(indexes(places), random).slice(0, size.onTwigs);
  const threads = tieThreads(places, size.threads, random).map(({ from, to }) => {
    const length = distanceBetween(places[from]!, places[to]!);
    return { from, to, limit: Math.max(SHORTEST_LIMIT, LIMIT_TO_LENGTH * length) };
  });
  const knots = places.map((place, i) => ({ ...place, onTwig: tied.includes(i) }));
  return moveApart({ knots, threads }, size, random);
}

function drawPlaces(count: number, random: Random): Point[] {
  const columns = count <= 8 ? 2 : 3;
  const rows = Math.max(3, Math.ceil(count / columns));
  const width = (HEDGE.right - HEDGE.left) / columns;
  const height = (HEDGE.bottom - HEDGE.top) / rows;
  const cells = Array.from({ length: columns * rows }, (_, i) => i);
  return shuffled(cells, random)
    .slice(0, count)
    .map((cell) => ({
      x: HEDGE.left + ((cell % columns) + 0.5) * width + (random() - 0.5) * (width - PLACES_APART),
      y:
        HEDGE.top +
        (Math.floor(cell / columns) + 0.5) * height +
        (random() - 0.5) * (height - PLACES_APART),
    }));
}

function tieThreads(places: readonly Point[], wanted: number, random: Random): Pair[] {
  const pairs = indexes(places)
    .flatMap((to) => indexes(places.slice(0, to)).map((from) => ({ from, to })))
    .map((pair) => ({
      ...pair,
      rank: distanceBetween(places[pair.from]!, places[pair.to]!) * (0.8 + 0.4 * random()),
    }))
    .sort((a, b) => a.rank - b.rank);
  const tied: Pair[] = [];
  const tiedAt = places.map(() => 0);
  const partOf = indexes(places);
  const passes: ((pair: Pair) => boolean)[] = [
    ({ from, to }) => partOf[from] !== partOf[to],
    ({ from, to }) => Math.min(tiedAt[from]!, tiedAt[to]!) < LEAST_THREADS_AT_KNOT,
    () => true,
  ];
  for (const isWanted of passes) {
    for (const pair of pairs) {
      const { from, to } = pair;
      const isFull = Math.max(tiedAt[from]!, tiedAt[to]!) >= MOST_THREADS_AT_KNOT;
      if (tied.length === wanted || isFull || tied.includes(pair) || !isWanted(pair)) continue;
      if (tied.some((other) => tangleMark(places, pair, other, CLEAR_BY))) continue;
      tied.push(pair);
      tiedAt[from]! += 1;
      tiedAt[to]! += 1;
      const [joined, kept] = [partOf[to]!, partOf[from]!];
      partOf.forEach((part, i) => part === joined && (partOf[i] = kept));
    }
  }
  return tied;
}

function moveApart(drawn: Web, size: WebSize, random: Random): Woven {
  const loose = indexes(drawn.knots).filter((i) => !drawn.knots[i]!.onTwig);
  const order = shuffled(loose, random);
  const madeBy: Move[] = [];
  let web = drawn;
  let tangles = 0;
  for (let turn = 0; turn < size.turns + size.knots; turn += 1) {
    if (turn >= size.turns && tangles >= size.tangles / 2) break;
    const knot = order[turn % order.length]!;
    const turnsLeft = Math.max(1, size.turns - turn);
    const aim = tangles + (size.tangles - tangles) / turnsLeft;
    const choice = drawOne(placesToMoveTo(web, knot, tangles, aim, random), random);
    if (!choice) continue;
    const { x, y } = web.knots[knot]!;
    madeBy.push({ knot, from: { x, y }, to: choice.place });
    web = withKnotAt(web, knot, choice.place);
    tangles = choice.tangles;
  }
  return { web, madeBy };
}

function placesToMoveTo(
  web: Web,
  knot: number,
  tangles: number,
  aim: number,
  random: Random,
): Choice[] {
  const now = web.knots[knot]!;
  const tanglesAt = tangleCounter(web, knot);
  const elsewhere = tangles - tanglesAt(now);
  const places = GRID_OF_HEDGE.filter(
    (place) =>
      distanceBetween(place, now) >= LEAST_MOVE &&
      isFree(web, knot, place, SPARE_APART) &&
      isInReach(web, knot, place, SPARE_AT_LIMIT),
  );
  return shuffled(places, random)
    .map((place) => ({ place, tangles: elsewhere + tanglesAt(place) }))
    .sort((a, b) => Math.abs(a.tangles - aim) - Math.abs(b.tangles - aim))
    .slice(0, PLACES_TO_DRAW_FROM);
}

function tangleCounter({ knots, threads }: Web, knot: number): (place: Point) => number {
  const moved = threads.filter(({ from, to }) => from === knot || to === knot);
  const still = threads.filter((thread) => !moved.includes(thread));
  const pairs = moved.flatMap((thread, i) =>
    [...moved.slice(i + 1), ...still].map((other) => ({ thread, other })),
  );
  return (place) => {
    const there = knots.map((other, i) => (i === knot ? place : other));
    return pairs.filter(({ thread, other }) => tangleMark(there, thread, other)).length;
  };
}

function isGoodWeb(web: Web, size: WebSize): boolean {
  const tangles = tanglesOf(web).length;
  return (
    web.threads.length === size.threads &&
    hangsTogether(web) &&
    web.knots.every((_, knot) => threadsAt(web, knot) >= LEAST_THREADS_AT_KNOT) &&
    tangles >= size.tangles * 0.5 &&
    tangles <= size.tangles * 1.5
  );
}

function threadsAt({ threads }: Web, knot: number): number {
  return threads.filter(({ from, to }) => from === knot || to === knot).length;
}

function hangsTogether({ knots, threads }: Web): boolean {
  const joined = new Set([0]);
  for (const knot of joined) {
    for (const { from, to } of threads) {
      if (from === knot) joined.add(to);
      if (to === knot) joined.add(from);
    }
  }
  return joined.size === knots.length;
}

function indexes(list: readonly unknown[]): number[] {
  return list.map((_, i) => i);
}

function drawOne<T>(list: readonly T[], random: Random): T | undefined {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

function shuffled<T>(list: readonly T[], random: Random): T[] {
  const rest = [...list];
  return list.map(() => {
    const drawn = drawOne(indexes(rest), random)!;
    return rest.splice(drawn, 1)[0]!;
  });
}
