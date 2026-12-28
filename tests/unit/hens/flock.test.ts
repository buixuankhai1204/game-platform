import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createHenDrawing } from '../../../src/farm/view';
import {
  FARMER_START,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  HEN_LENGTH,
  HEN_SPEEDS,
  KEEP_APART,
  MOST_HENS,
  PECK_AT_LEAST_EVERY_SECONDS,
  REACH,
  SHY_DISTANCE,
  YARD,
} from '../../../src/logic/hens/rules';
import { walk, walkTowards, type Spot } from '../../../src/logic/hens/steering';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

it.each([5, MOST_HENS])('%i hens start apart, inside the fence, out of reach', (count) => {
  for (let run = 0; run < 200; run++) {
    const hens = startingFlock(count, Math.random);
    expect(hens.map((hen) => hen.id)).toEqual([...Array(count).keys()]);
    for (const hen of hens) {
      expect(Math.abs(hen.x)).toBeLessThanOrEqual((YARD.width - HEN_LENGTH) / 2);
      expect(Math.abs(hen.z)).toBeLessThanOrEqual((YARD.length - HEN_LENGTH) / 2);
      expect(apart(hen, FARMER_START)).toBeGreaterThan(REACH);
      for (const other of hens.slice(hen.id + 1)) {
        expect(apart(hen, other)).toBeGreaterThanOrEqual(KEEP_APART);
      }
    }
  }
});

it('draws as many hens as the latest round has, each in her place', () => {
  const drawing = createHenDrawing();
  for (const count of [5, MOST_HENS, 6]) {
    const hens = startingFlock(count, Math.random);
    drawing.show(hens);
    expect(drawing.mesh.count).toBe(count);
    const matrix = new Matrix4();
    drawing.mesh.getMatrixAt(count - 1, matrix);
    const drawn = new Vector3().setFromMatrixPosition(matrix);
    expect(apart(drawn, hens.at(-1)!)).toBeCloseTo(0);
  }
});

const FRAME = 1 / 30;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
type Farmer = (time: number, hens: readonly FlockHen[], at: Spot) => Spot;

const still: Farmer = () => FARMER_START;
const circling: Farmer = (time) => ({ x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) });
const afterTheShyHen: Farmer = (_, hens, at) =>
  walkTowards(
    at,
    hens.find((hen) => hen.kind === 'shy')!,
    FRAME,
  );
const afterEachHen: Farmer = (time, hens, at) =>
  walkTowards(at, hens[Math.floor(time / 6) % hens.length]!, FRAME);
const FARMERS = [still, circling, afterTheShyHen, afterEachHen];

function lone(hen: Partial<FlockHen>): FlockHen {
  const standing = { id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'walk' } as const;
  return { ...standing, walked: 0, left: 10, due: 10, ...hen };
}

function watch(count: number, seed: number, walking: Farmer) {
  const random = seeded(seed);
  let hens = startingFlock(count, random);
  let farmer = FARMER_START;
  const crowded = new Map<string, number>();
  const pecking = hens.map(() => 0);
  const pecked = hens.map(() => 0);
  const worst = { crowded: 0, unpecked: 0, outside: 0, speed: 0 };
  for (let time = FRAME; time <= 60; time += FRAME) {
    farmer = walking(time, hens, farmer);
    const next = stepFlock(hens, farmer, FRAME, random);
    for (const [at, hen] of next.entries()) {
      const moved = apart(hen, hens[at]!);
      worst.speed = Math.max(worst.speed, moved / FRAME / HEN_SPEEDS[hen.kind]);
      worst.outside = Math.max(
        worst.outside,
        Math.abs(hen.x) - (YARD.width - HEN_LENGTH) / 2,
        Math.abs(hen.z) - (YARD.length - HEN_LENGTH) / 2,
      );
      pecking[at] = hen.mode === 'peck' && moved === 0 ? pecking[at]! + FRAME : 0;
      if (pecking[at]! >= 0.4) pecked[at] = time;
      worst.unpecked = Math.max(worst.unpecked, time - pecked[at]!);
      for (const other of next.slice(at + 1)) {
        const pair = `${hen.id}-${other.id}`;
        const lasted = apart(hen, other) < KEEP_APART ? (crowded.get(pair) ?? 0) + FRAME : 0;
        crowded.set(pair, lasted);
        worst.crowded = Math.max(worst.crowded, lasted);
      }
    }
    hens = next;
  }
  return { hens, worst };
}

describe('a wandering flock', () => {
  it.each([5, MOST_HENS])('keeps %i hens fenced, apart and pecking for 60 seconds', (count) => {
    for (const seed of SEEDS) {
      for (const farmer of FARMERS) {
        const { worst } = watch(count, seed, farmer);
        expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
        expect(worst.unpecked).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
        expect(worst.outside).toBeLessThanOrEqual(1e-9);
        expect(worst.speed).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  it.each([5, MOST_HENS])('of %i covers ground by kind: dawdler, wanderer, sprinter', (count) => {
    for (const seed of SEEDS) {
      const { hens } = watch(count, seed, still);
      const mean = (kind: string) => {
        const some = hens.filter((hen) => hen.kind === kind);
        return some.reduce((sum, hen) => sum + hen.walked, 0) / some.length;
      };
      expect(mean('dawdler')).toBeLessThan(mean('wanderer'));
      expect(mean('sprinter')).toBeGreaterThan(mean('wanderer'));
    }
  });

  it('ends a stretch of walking in the same place at any frame rate', () => {
    const ends = [4, 30, 120].map((rate) => {
      let hens = [lone({ x: -3, z: -5, heading: 0.7, left: 1.7 })];
      for (let frame = 0; frame < rate * 2; frame++) {
        hens = stepFlock(hens, { x: 4, z: -6 }, 1 / rate, seeded(1));
      }
      return hens[0]!;
    });
    for (const end of ends) {
      expect(apart(end, ends[0]!)).toBeLessThan(0.05);
      expect(end.walked).toBeCloseTo(1.7 * HEN_SPEEDS.wanderer);
      expect(end.mode).toBe('peck');
    }
  });

  it('leaves the flock it was given as it was', () => {
    const hens = startingFlock(5, seeded(1));
    const before = structuredClone(hens);
    stepFlock(hens, FARMER_START, FRAME, seeded(2));
    expect(hens).toEqual(before);
  });

  it('steps aside from the farmer', () => {
    const farmer = { x: 0.3, z: 0 };
    let hens = [lone({ mode: 'peck' })];
    for (let frame = 0; frame < 30; frame++) hens = stepFlock(hens, farmer, FRAME, seeded(1));
    expect(apart(hens[0]!, farmer)).toBeGreaterThanOrEqual(KEEP_APART);
  });

  it('keeps room between hens before it leaves the farmer behind one of them', () => {
    let hens = [lone({}), lone({ id: 1, x: 0.5 })];
    for (let frame = 0; frame < 30; frame++) {
      const behind = { x: hens[0]!.x - 0.3, z: hens[0]!.z };
      hens = stepFlock(hens, behind, FRAME, seeded(1));
    }
    expect(apart(hens[0]!, hens[1]!)).toBeGreaterThanOrEqual(KEEP_APART);
  });

  it('has a shy hen, and only her, leave a farmer closer than 2 metres', () => {
    const farmer = { x: 0, z: -1.5 };
    const after = (kind: FlockHen['kind']) => {
      let hens = [lone({ kind, mode: 'stand' })];
      for (let frame = 0; frame < 30; frame++) hens = stepFlock(hens, farmer, FRAME, seeded(1));
      return apart(hens[0]!, farmer);
    };
    expect(after('wanderer')).toBeCloseTo(1.5);
    expect(after('shy')).toBeGreaterThanOrEqual(SHY_DISTANCE);
  });

  it('lets a farmer who walks at a shy hen reach her', () => {
    for (const seed of SEEDS) {
      const random = seeded(seed);
      let hens = startingFlock(5, random).filter((hen) => hen.kind === 'shy');
      let farmer = FARMER_START;
      let reached = false;
      for (let frame = 0; frame < 30 * 8 && !reached; frame++) {
        const hen = hens[0]!;
        farmer = walk(farmer, { x: hen.x - farmer.x, z: hen.z - farmer.z }, FRAME);
        hens = stepFlock(hens, farmer, FRAME, random);
        reached = apart(farmer, hens[0]!) <= REACH / 2;
      }
      expect(reached).toBe(true);
    }
  });
});
