import { YARD } from './rules';

export interface Plant {
  x: number;
  z: number;
  height: number;
  radius: number;
  sway: number;
}

export interface Garden {
  trees: readonly Plant[];
  bushes: readonly Plant[];
  tuftsOutside: readonly Plant[];
  tuftsInside: readonly Plant[];
}

const HALF = { x: YARD.width / 2, z: YARD.length / 2 };

const SWAY_SHARE = { tree: 0.27, bush: 0.3, tuft: 0.35 };

const TREES = [
  [-4.9, -8.5, 3, 1.1],
  [-2.2, -8.9, 3.2, 1.2],
  [2.1, -8.6, 2.8, 1.05],
  [4.8, -8.9, 3.1, 1.15],
  [6.5, -8.4, 2.4, 0.9],
  [-6.4, -5.3, 2.7, 1.05],
  [-6.1, -2.3, 2.6, 1],
  [-6.5, 2.4, 3, 1.15],
  [-6, 5.1, 2.5, 0.95],
  [-6.3, 7.9, 2.8, 1.1],
] as const;

const BUSHES = [
  [6, -4.7, 0.65, 0.5],
  [5.8, 1.1, 0.5, 0.4],
  [6.2, 5.6, 0.7, 0.55],
  [-3.1, 8.4, 0.6, 0.45],
  [1.2, 8.6, 0.7, 0.55],
  [4.1, 8.3, 0.5, 0.4],
] as const;

const OUTSIDE = {
  count: 1500,
  nearest: 0.2,
  farthest: 3.5,
  crowding: 2.2,
  lowest: 0.2,
  highest: 0.45,
  radiusShare: 0.4,
};
export const TALLEST_INSIDE = 0.118;
const INSIDE = {
  count: 120,
  nearest: 0.22,
  farthest: 0.9,
  lowest: 0.085,
  highest: TALLEST_INSIDE,
  radiusShare: 1.4,
};
const CLEAR_OF_YARD = { nearSides: 1.15, farSides: 0.78 };
const BARE_EARTH = { x: HALF.x * 0.66 * 1.35, z: HALF.z * 0.6 * 1.35 };
const SEED = 44;

export function chances(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

const planted =
  (swayShare: number) =>
  ([x, z, height, radius]: readonly [number, number, number, number]): Plant => ({
    x,
    z,
    height,
    radius,
    sway: height * swayShare,
  });

function alongFence(chance: number, outwards: number) {
  const x = HALF.x + outwards;
  const z = HALF.z + outwards;
  const along = chance * 4 * (x + z);
  if (along < 2 * x) return { x: along - x, z: -z };
  if (along < 2 * x + 2 * z) return { x, z: along - 2 * x - z };
  if (along < 4 * x + 2 * z) return { x: along - 3 * x - 2 * z, z };
  return { x: -x, z: along - 4 * x - 3 * z };
}

const between = (low: number, high: number, share: number) => low + (high - low) * share;

function tuft(place: { x: number; z: number }, height: number, radiusShare: number): Plant {
  return {
    ...place,
    height,
    radius: height * radiusShare,
    sway: height * SWAY_SHARE.tuft,
  };
}

const inBush = (place: { x: number; z: number }) =>
  BUSHES.some(([x, z, , radius]) => Math.hypot(place.x - x, place.z - z) < radius);

const onNearSides = ({ x, z }: { x: number; z: number }) => x > HALF.x || z > HALF.z;

function tuftsOutside(random: () => number): Plant[] {
  const { count, nearest, farthest, crowding, lowest, highest, radiusShare } = OUTSIDE;
  const tufts: { outwards: number; plant: Plant }[] = [];
  while (tufts.length < count) {
    const outwards = between(nearest, farthest, random() ** crowding);
    const place = alongFence(random(), outwards);
    const height = between(lowest, highest, random());
    if (inBush(place)) continue;
    const clear = onNearSides(place) ? CLEAR_OF_YARD.nearSides : CLEAR_OF_YARD.farSides;
    const plant = tuft(place, Math.min(height, outwards / clear), radiusShare);
    tufts.push({ outwards, plant });
  }
  return tufts.sort((one, other) => one.outwards - other.outwards).map(({ plant }) => plant);
}

const onBareEarth = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x / BARE_EARTH.x, z / BARE_EARTH.z) < 1;

function tuftsInside(random: () => number): Plant[] {
  const { count, nearest, farthest, lowest, highest, radiusShare } = INSIDE;
  const tufts: Plant[] = [];
  while (tufts.length < count) {
    const place = alongFence(random(), -between(nearest, farthest, random()));
    const height = between(lowest, highest, random());
    if (!onBareEarth(place)) tufts.push(tuft(place, height, radiusShare));
  }
  return tufts;
}

export function plantGarden(): Garden {
  const random = chances(SEED);
  return {
    trees: TREES.map(planted(SWAY_SHARE.tree)),
    bushes: BUSHES.map(planted(SWAY_SHARE.bush)),
    tuftsOutside: tuftsOutside(random),
    tuftsInside: tuftsInside(random),
  };
}
