import type { Scare } from './flock';
import type { Point3 } from './framing';
import { YARD } from './rules';
import type { Spot } from './steering';
import type { Surprise } from './surprises';
import { GUST_SECONDS, WIND_WAY } from './wind';

export const GUST_HEIGHT = 1.2;
export const BIRD_HEIGHT = 2.2;
export const BIRD_WINGS = 1.4;

const GUST_FROM_MIDDLE = 11;
const BIRD_SPEED = 5;
const BIRD_REACH = 2;
const BIRD_LOOKS_PER_SECOND = 30;
const ROUNDING = 1e-6;
const BIRD_OUTSIDE_FENCE = 3;
const BIRD_EDGE = {
  x: YARD.width / 2 + BIRD_OUTSIDE_FENCE,
  z: YARD.length / 2 + BIRD_OUTSIDE_FENCE,
};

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

function birdEdge(over: Spot, way: number): Spot {
  const x = Math.sin(way);
  const z = Math.cos(way);
  const away = Math.min(
    (BIRD_EDGE.x - over.x * Math.sign(x)) / Math.abs(x),
    (BIRD_EDGE.z - over.z * Math.sign(z)) / Math.abs(z),
  );
  return { x: over.x + x * away, z: over.z + z * away };
}

export function begunBird(hens: readonly Spot[], random: () => number): Surprise {
  const over = hens[Math.floor(random() * hens.length)] ?? { x: 0, z: 0 };
  const way = random() * 2 * Math.PI;
  return {
    kind: 'bird',
    seconds: 0,
    from: birdEdge(over, way + Math.PI),
    to: birdEdge(over, way),
    way,
  };
}

export function crossingSeconds({ kind, from, to }: Surprise): number {
  if (kind === 'gust' || !to) return GUST_SECONDS.over;
  return Math.hypot(to.x - from.x, to.z - from.z) / BIRD_SPEED;
}

export function crossingPlace(surprise: Surprise): Point3 {
  const { kind, seconds, from } = surprise;
  const to = surprise.to ?? from;
  const share = Math.min(seconds / crossingSeconds(surprise), 1);
  return {
    x: from.x + (to.x - from.x) * share,
    y: kind === 'gust' ? GUST_HEIGHT : BIRD_HEIGHT,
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
