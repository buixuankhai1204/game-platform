import {
  CLOSED_AFTER_FALL,
  hasGapBehind,
  LOWEST_PLACE,
  movedBack,
  placeOf,
  tiredMs,
  type Fall,
  type Flock,
  type Wind,
} from './flight';
import { levelAfter, type Level } from './level';
import { gapForSteadyFlyer } from './steady';

export const FIRST_PLACE = 190;

const TRIES = 30;
const BESIDE_START = 45;
const LINE_AHEAD = -300;
const LINE_BEHIND = 1634;
const PLAIN_START = 740;
const PLAIN_CLOSED = 90;
const FEWEST_FOR_MIXED_GAPS = 6;
const WINDS: readonly Wind[] = ['headwind', 'calm', 'tailwind'];
const ONE_EACH_SIDE = [1, 1] as const;
const MIXED_GAPS = [[0, 1], [0, 2], [1, 0], ONE_EACH_SIDE, [1, 2], [2, 0], [2, 1]] as const;

type Random = () => number;

export function nextFlock(joined: number, random: Random): Flock {
  for (let tried = 0; tried < TRIES; tried++) {
    const flock = drawFlock(joined, random);
    if (flock && gapForSteadyFlyer(flock) !== null) return flock;
  }
  return plainFlock(joined);
}

export function plainFlock(joined: number): Flock {
  const level = levelAfter(joined);
  const closed = () => PLAIN_CLOSED;
  const geese = [
    ...lineFrom(PLAIN_START, -1, [PLAIN_CLOSED, level.gap], closed).reverse(),
    ...lineFrom(PLAIN_START, 1, [level.gap], closed),
  ];
  return { geese, falls: [], start: PLAIN_START, wind: 'calm', level };
}

function drawFlock(joined: number, random: Random): Flock | null {
  const level = levelAfter(joined);
  const start = between(600, 860, random);
  const [ahead, behind] = joined < FEWEST_FOR_MIXED_GAPS ? ONE_EACH_SIDE : pick(MIXED_GAPS, random);
  const closed = () => between(80, 100, random);
  const places = (gaps: number) =>
    Array.from({ length: gaps }, () => [
      ...Array.from({ length: Math.floor(random() * 3) }, closed),
      level.gap,
    ]).flat();
  const geese = [
    ...lineFrom(start, -1, places(ahead), closed).reverse(),
    ...lineFrom(start, 1, places(behind), closed),
  ];
  if (!gapsAreInView(geese)) return null;
  const falls = drawFalls(geese, level, random);
  return { geese, falls, start, wind: level.windy ? pick(WINDS, random) : 'calm', level };
}

function lineFrom(
  start: number,
  way: 1 | -1,
  places: readonly number[],
  closed: () => number,
): number[] {
  let place = start + way * BESIDE_START;
  const geese = [place];
  for (const width of places) geese.push((place += way * width));
  while (place > LINE_AHEAD && place < LINE_BEHIND) geese.push((place += way * closed()));
  return geese;
}

function gapsAreInView(geese: readonly number[]): boolean {
  return geese.every(
    (ahead, goose) =>
      !hasGapBehind(geese, goose) ||
      (ahead >= FIRST_PLACE && placeOf(geese, goose + 1) <= LOWEST_PLACE),
  );
}

function drawFalls(standing: readonly number[], level: Level, random: Random): Fall[] {
  let geese = standing;
  const falls: Fall[] = [];
  let signAtMs = between(500, 1400, random);
  while (falls.length < level.falls) {
    const tiring = [...geese.keys()].filter((goose) => canFall(geese, goose));
    if (tiring.length === 0) break;
    const goose = pick(tiring, random);
    const way = placeOf(geese, goose + 1) - placeOf(geese, goose) - CLOSED_AFTER_FALL;
    falls.push({ goose, signAtMs, way });
    geese = movedBack(geese, goose, way);
    signAtMs += tiredMs(way) + between(300, 1000, random);
  }
  return falls;
}

function canFall(geese: readonly number[], goose: number): boolean {
  return (
    placeOf(geese, goose - 1) >= FIRST_PLACE &&
    !hasGapBehind(geese, goose - 1) &&
    hasGapBehind(geese, goose)
  );
}

function between(least: number, most: number, random: Random): number {
  return least + (most - least) * random();
}

function pick<T>(choices: readonly T[], random: Random): T {
  return choices[Math.floor(random() * choices.length)] as T;
}
