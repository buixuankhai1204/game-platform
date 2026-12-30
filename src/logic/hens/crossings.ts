import type { Scare } from './flock';
import type { Point3 } from './framing';
import { YARD } from './rules';
import type { Spot } from './steering';
import type { Surprise } from './surprises';
import { GUST_SECONDS, WIND_WAY } from './wind';

export const GUST_HEIGHT = 1.2;
export const BIRD_HEIGHTS = { highest: 5, lowest: 2.2 };
export const BIRD_WINGS = 1.4;

const GUST_FROM_MIDDLE = 11;
const BIRD_SPEED = 4.2;
const BIRD_RUSH = { faster: 3.4, seconds: 0.45, before: 0.12 };
const BIRD_DROP = { longest: 7, share: 0.95 };
const BIRD_LOWEST = { insideFence: 2, fromHen: 3 };
const BIRD_WAYS = 64;
const HALVINGS = 40;
const BIRD_REACH = 2;
const BIRD_LOOKS_PER_SECOND = 30;
const ROUNDING = 1e-6;
const BIRD_OUTSIDE_FENCE = 3;
const BIRD_EDGE = {
  x: YARD.width / 2 + BIRD_OUTSIDE_FENCE,
  z: YARD.length / 2 + BIRD_OUTSIDE_FENCE,
};
const LOWEST_EDGE = {
  x: YARD.width / 2 - BIRD_LOWEST.insideFence,
  z: YARD.length / 2 - BIRD_LOWEST.insideFence,
};

export const BIRD_ALONG = { drops: 0.25, lowest: 0.5, climbed: 0.75 };

interface BirdFlight {
  lowest: Spot;
  metres: { before: number; after: number };
  seconds: { drops: number; lowest: number; climbed: number; over: number };
}

const wayTo = ({ x, z }: Spot) => Math.atan2(x, z);

export function begunGust(): Surprise {
  const at = (metres: number): Spot => ({ x: WIND_WAY.x * metres, z: WIND_WAY.z * metres });
  return {
    kind: 'gust',
    seconds: 0,
    from: at(-GUST_FROM_MIDDLE),
    to: at(GUST_FROM_MIDDLE),
    way: wayTo(WIND_WAY),
  };
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function onwards(from: Spot, way: number, edge: Spot): number {
  const x = Math.sin(way);
  const z = Math.cos(way);
  return Math.min(
    (edge.x - from.x * Math.sign(x)) / Math.abs(x),
    (edge.z - from.z * Math.sign(z)) / Math.abs(z),
  );
}

const moved = ({ x, z }: Spot, way: number, metres: number): Spot => ({
  x: x + Math.sin(way) * metres,
  z: z + Math.cos(way) * metres,
});

function lowestNear(over: Spot, way: number): Spot | null {
  const ahead = onwards(over, way, LOWEST_EDGE);
  const behind = -onwards(over, way + Math.PI, LOWEST_EDGE);
  if (ahead < behind) return null;
  const metres = Math.min(Math.max(0, behind), ahead);
  return Math.abs(metres) <= BIRD_LOWEST.fromHen ? moved(over, way, metres) : null;
}

export function begunBird(hens: readonly Spot[], random: () => number): Surprise {
  const over = hens[Math.floor(random() * hens.length)] ?? { x: 0, z: 0 };
  const turn = random() * 2 * Math.PI;
  const flights = Array.from({ length: BIRD_WAYS }, (_, i) => {
    const way = turn + (i * 2 * Math.PI) / BIRD_WAYS;
    return { way, lowest: lowestNear(over, way) };
  }).filter(({ lowest }) => lowest !== null);
  const { way, lowest } = flights[Math.floor(random() * flights.length)] ?? {
    way: wayTo({ x: -over.x, z: -over.z }),
    lowest: { x: 0, z: 0 },
  };
  return {
    kind: 'bird',
    seconds: 0,
    from: moved(over, way + Math.PI, onwards(over, way + Math.PI, BIRD_EDGE)),
    to: moved(over, way, onwards(over, way, BIRD_EDGE)),
    way,
    ...(lowest && { lowest }),
  };
}

function metresPastLowest(seconds: number): number {
  const { faster, seconds: lasts, before } = BIRD_RUSH;
  const rushed = Math.tanh((seconds + before) / lasts) - Math.tanh(before / lasts);
  return BIRD_SPEED * seconds + faster * lasts * rushed;
}

function secondsPastLowest(metres: number): number {
  let early = Math.min(metres, 0) / BIRD_SPEED;
  let late = Math.max(metres, 0) / BIRD_SPEED;
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (early + late) / 2;
    if (metresPastLowest(middle) > metres) late = middle;
    else early = middle;
  }
  return late;
}

const dropMetres = (metres: number) => Math.min(metres * BIRD_DROP.share, BIRD_DROP.longest);

function birdFlight({ from, to, lowest: lowestAt }: Surprise): BirdFlight {
  const end = to ?? from;
  const lowest = lowestAt ?? { x: (from.x + end.x) / 2, z: (from.z + end.z) / 2 };
  const metres = { before: apart(from, lowest), after: apart(lowest, end) };
  const comes = -secondsPastLowest(-metres.before);
  return {
    lowest,
    metres,
    seconds: {
      drops: comes + secondsPastLowest(-dropMetres(metres.before)),
      lowest: comes,
      climbed: comes + secondsPastLowest(dropMetres(metres.after)),
      over: comes + secondsPastLowest(metres.after),
    },
  };
}

export function birdAlong(bird: Surprise): number {
  const { drops, lowest, climbed, over } = birdFlight(bird).seconds;
  const stages = [
    [0, 0],
    [drops, BIRD_ALONG.drops],
    [lowest, BIRD_ALONG.lowest],
    [climbed, BIRD_ALONG.climbed],
    [over, 1],
  ] as const;
  const next = stages.findIndex(([seconds]) => seconds > bird.seconds);
  if (next < 1) return next === 0 ? 0 : 1;
  const [[since, from], [until, to]] = [stages[next - 1]!, stages[next]!];
  return from + ((to - from) * (bird.seconds - since)) / (until - since);
}

function birdPlace(bird: Surprise): Point3 {
  const { lowest, metres, seconds } = birdFlight(bird);
  const past = metresPastLowest(Math.min(bird.seconds, seconds.over) - seconds.lowest);
  const share = Math.min(Math.abs(past) / dropMetres(past < 0 ? metres.before : metres.after), 1);
  const risen = share ** 2 * (3 - 2 * share);
  const { highest, lowest: height } = BIRD_HEIGHTS;
  return { ...moved(lowest, bird.way, past), y: height + (highest - height) * risen };
}

export function crossingSeconds(surprise: Surprise): number {
  return surprise.kind === 'gust' ? GUST_SECONDS.over : birdFlight(surprise).seconds.over;
}

export function crossingPlace(surprise: Surprise): Point3 {
  if (surprise.kind === 'bird') return birdPlace(surprise);
  const { seconds, from } = surprise;
  const to = surprise.to ?? from;
  const share = Math.min(seconds / crossingSeconds(surprise), 1);
  return {
    x: from.x + (to.x - from.x) * share,
    y: GUST_HEIGHT,
    z: from.z + (to.z - from.z) * share,
  };
}

const looksBy = (seconds: number) => Math.floor(seconds * BIRD_LOOKS_PER_SECOND + ROUNDING);

export function crossingScares(before: number, now: Surprise): Scare[] {
  if (now.kind === 'bird') {
    const first = looksBy(before) + 1;
    return Array.from({ length: looksBy(now.seconds) - looksBy(before) }, (_, i) => {
      const { x, z } = crossingPlace({ ...now, seconds: (first + i) / BIRD_LOOKS_PER_SECOND });
      return { from: { x, z }, within: BIRD_REACH };
    });
  }
  const blows = before < GUST_SECONDS.risen && now.seconds >= GUST_SECONDS.risen;
  return blows ? [{ from: { x: 0, z: 0 }, within: Infinity, way: now.way }] : [];
}
