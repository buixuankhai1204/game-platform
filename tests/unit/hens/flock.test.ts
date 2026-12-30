import { describe, expect, it } from 'vitest';
import {
  FARMER_START,
  startingFlock,
  stepFlock,
  type FlockHen,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  FARMER_ROOM,
  HEADING_HELD_SECONDS,
  HEADING_KEPT_SECONDS,
  HEN_LENGTH,
  HEN_SPEEDS,
  KEEP_APART,
  MOST_HENS,
  PECK_AT_LEAST_EVERY_SECONDS,
  REACH,
  SHY_DISTANCE,
  YARD,
} from '../../../src/logic/hens/rules';
import { drawnHen } from '../../../src/logic/hens/gait';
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

const FRAME = 1 / 30;
const MOST_REVERSALS_IN_A_SECOND = 8;
const MOST_REVERSALS_AT_120 = 10;
const MOST_TWITCHES_A_MINUTE = 12.5;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
type Farmer = (time: number, hens: readonly FlockHen[], at: Spot, frame: number) => Spot;

const still: Farmer = () => FARMER_START;
const circling: Farmer = (time) => ({ x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) });
const afterTheShyHen: Farmer = (_, hens, at, frame) =>
  walkTowards(
    at,
    hens.find((hen) => hen.kind === 'shy')!,
    frame,
  );
const afterEachHen: Farmer = (time, hens, at, frame) =>
  walkTowards(at, hens[Math.floor(time / 6) % hens.length]!, frame, hens);
const FARMERS = [still, circling, afterTheShyHen, afterEachHen];

function lone(hen: Partial<FlockHen>): FlockHen {
  const standing = { id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'walk' } as const;
  return { ...standing, walked: 0, left: 10, due: 10, held: 0, ...hen };
}

function watch(count: number, seed: number, walking: Farmer, frame = FRAME) {
  const random = seeded(seed);
  let hens = startingFlock(count, random);
  let farmer = FARMER_START;
  const crowded = new Float64Array(count * count);
  const pecking = hens.map(() => 0);
  const pecked = hens.map(() => 0);
  const reversed: number[][] = hens.map(() => []);
  const worst = { crowded: 0, unpecked: 0, outside: 0, speed: 0, reversals: 0 };
  for (let time = frame; time <= 60; time += frame) {
    farmer = walking(time, hens, farmer, frame);
    const next = stepFlock(hens, farmer, frame, random);
    for (const [at, hen] of next.entries()) {
      const moved = apart(hen, hens[at]!);
      if (Math.cos(hen.heading - hens[at]!.heading) < 0) {
        reversed[at] = [...reversed[at]!.filter((when) => when > time - 1), time];
        worst.reversals = Math.max(worst.reversals, reversed[at].length);
      }
      worst.speed = Math.max(worst.speed, moved / frame / HEN_SPEEDS[hen.kind]);
      worst.outside = Math.max(
        worst.outside,
        Math.abs(hen.x) - (YARD.width - HEN_LENGTH) / 2,
        Math.abs(hen.z) - (YARD.length - HEN_LENGTH) / 2,
      );
      pecking[at] = hen.mode === 'peck' && moved === 0 ? pecking[at]! + frame : 0;
      if (pecking[at]! >= 0.4) pecked[at] = time;
      worst.unpecked = Math.max(worst.unpecked, time - pecked[at]!);
      for (let to = at + 1; to < count; to++) {
        const x = hen.x - next[to]!.x;
        const z = hen.z - next[to]!.z;
        const pair = at * count + to;
        crowded[pair] = x * x + z * z < KEEP_APART ** 2 ? crowded[pair]! + frame : 0;
        worst.crowded = Math.max(worst.crowded, crowded[pair]);
      }
    }
    hens = next;
  }
  return { hens, worst };
}

describe('a wandering flock', () => {
  describe.each([5, MOST_HENS])('of %i hens', (count) => {
    it.each(SEEDS)('stays fenced, apart and pecking for 60 seconds, seed %i', (seed) => {
      for (const farmer of FARMERS) {
        const { worst } = watch(count, seed, farmer);
        expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
        expect(worst.unpecked).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
        expect(worst.outside).toBeLessThanOrEqual(1e-9);
        expect(worst.speed).toBeLessThanOrEqual(1 + 1e-9);
        expect(worst.reversals).toBeLessThanOrEqual(MOST_REVERSALS_IN_A_SECOND);
      }
    });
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

  it('moves as it did before hens could be frightened', () => {
    const random = seeded(3);
    let hens = startingFlock(MOST_HENS, random);
    for (let frame = 0; frame < 300; frame++) {
      hens = stepFlock(hens, { x: 1, z: 1 }, FRAME, random);
    }
    const sum = (of: 'x' | 'z' | 'walked') => hens.reduce((total, hen) => total + hen[of], 0);
    expect(sum('x')).toBeCloseTo(10.4952878, 6);
    expect(sum('z')).toBeCloseTo(7.4207605, 6);
    expect(sum('walked')).toBeCloseTo(165.3341296, 6);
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

const run = (hens: FlockHen[], farmer: Spot, frames: number) => {
  const random = seeded(1);
  const seen = [hens];
  for (let frame = 0; frame < frames; frame++) {
    seen.push(stepFlock(seen.at(-1)!, farmer, FRAME, random));
  }
  return seen;
};

function drawnTwitches(rate: number, seed: number, seconds: number) {
  const random = seeded(seed);
  let hens = startingFlock(MOST_HENS, random);
  let drawn = hens.map((hen) => drawnHen(undefined, hen, 0));
  const turns = hens.map(() => ({ way: 0, angle: 0, since: 0, big: false }));
  const lastBig = hens.map(() => ({ way: 0, until: -Infinity }));
  let twitches = 0;
  for (let time = 1 / rate; time <= seconds; time += 1 / rate) {
    hens = stepFlock(hens, FARMER_START, 1 / rate, random);
    drawn = hens.map((hen, at) => {
      const next = drawnHen(drawn[at], hen, 1 / rate);
      const swing = next.heading - drawn[at]!.heading;
      const way = Math.abs(swing) > 1e-4 ? Math.sign(swing) : 0;
      let turn = turns[at]!;
      if (way !== turn.way) {
        if (turn.big) lastBig[at] = { way: turn.way, until: time - 1 / rate };
        turn = turns[at] = { way, angle: 0, since: time, big: false };
      }
      turn.angle += Math.abs(swing);
      if (way !== 0 && !turn.big && turn.angle > Math.PI / 3) {
        turn.big = true;
        if (lastBig[at]!.way === -way && turn.since - lastBig[at]!.until <= 0.3) twitches++;
      }
      return next;
    });
  }
  return (twitches * 60) / seconds;
}

describe('a flock of thirty as drawn', () => {
  it('seldom turns a hen round and back, over twelve walks at three frame rates', () => {
    const counts = [30, 60, 120].flatMap((rate) =>
      SEEDS.slice(0, 4).map((seed) => drawnTwitches(rate, seed, 60)),
    );
    const average = counts.reduce((sum, count) => sum + count, 0) / counts.length;
    expect(average).toBeLessThan(MOST_TWITCHES_A_MINUTE);
  }, 60_000);
});

describe('a crowded flock', () => {
  it.each([
    [4, 89],
    [4, 91],
    [60, 37],
    [60, 55],
    [120, 14],
    [120, 57],
    [120, 25],
  ])('stays apart and calm at %i frames per second, seed %i', (rate, seed) => {
    const { worst } = watch(MOST_HENS, seed, afterEachHen, 1 / rate);
    expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
    expect(worst.reversals).toBeLessThanOrEqual(
      rate === 120 ? MOST_REVERSALS_AT_120 : MOST_REVERSALS_IN_A_SECOND,
    );
  });
});

describe('a flock of thirty at 120 frames per second', () => {
  describe.each([
    ['still', still],
    ['walking after each hen', afterEachHen],
  ])('and the farmer %s', (_, farmer) => {
    it.each(SEEDS)('flips no hen over and over, seed %i', (seed) => {
      const { worst } = watch(MOST_HENS, seed, farmer, 1 / 120);
      expect(worst.reversals).toBeLessThanOrEqual(MOST_REVERSALS_AT_120);
      expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
    });
  });
});

describe('a walking hen with a hen ahead', () => {
  const resting = { mode: 'peck', left: 10 } as const;
  const walker = () => lone({ heading: Math.PI / 2 });

  it('turns aside, not round', () => {
    const hens = [walker(), lone({ ...resting, id: 1, x: 0.85 })];
    const [first] = run(hens, { x: 4, z: 6 }, 1).at(-1)!;
    const turn = Math.cos(first!.heading - Math.PI / 2);
    expect(turn).toBeLessThan(0.9);
    expect(turn).toBeGreaterThan(-0.1);
  });

  it('stands, facing as she did, when every way on is taken', () => {
    const hens = [
      walker(),
      lone({ ...resting, id: 1, x: 0.8 }),
      lone({ ...resting, id: 2, z: 0.8 }),
      lone({ ...resting, id: 3, z: -0.8 }),
    ];
    const [first] = run(hens, { x: 4, z: 6 }, 1).at(-1)!;
    expect(first).toMatchObject({ mode: 'stand', heading: Math.PI / 2, x: 0, z: 0 });
  });
});

describe('a hen and a standing farmer', () => {
  it('walks round him, not into him', () => {
    const farmer = { x: 0.1, z: 0 };
    const seen = run([lone({ x: -1, heading: Math.PI / 2, held: 10 })], farmer, 90);
    for (const [hen] of seen) expect(apart(hen!, farmer)).toBeGreaterThanOrEqual(FARMER_ROOM);
    expect(Math.abs(seen.at(-1)![0]!.z)).toBeGreaterThan(1);
  });

  it('takes the side of him that lies on her way', () => {
    const hens = [
      lone({ due: 2 }),
      lone({ id: 1, x: -0.3, z: 0.1, mode: 'peck' as const, left: 10 }),
    ];
    const [first] = run(hens, { x: 0.45, z: 0 }, 1).at(-1)!;
    expect(first!.z).toBeLessThan(0);
  });

  it('leaves a neighbour room by going round him, when she cannot go through', () => {
    const hens = [
      lone({ x: 4.07, z: -5.91, kind: 'shy', due: 2 }),
      lone({ id: 1, x: 4.08, z: -6.16, heading: Math.PI, kind: 'sprinter', due: 2 }),
    ];
    const [first, second] = run(hens, { x: 3.94, z: -5.43 }, 30).at(-1)!;
    expect(apart(first!, second!)).toBeGreaterThanOrEqual(KEEP_APART);
  });
});

describe('a hen that has chosen a way', () => {
  const headingAfter = (hens: FlockHen[], seconds: number) =>
    run(hens, { x: 4, z: 6 }, Math.round(seconds / FRAME)).at(-1)![0]!.heading;
  const towards = (held: number) => [
    lone({ heading: Math.PI / 2, held }),
    lone({ id: 1, x: 0.6, mode: 'peck', left: 10 }),
  ];
  const alone = (held: number) => [
    lone({ heading: Math.PI / 2, held }),
    lone({ id: 1, x: -0.6, mode: 'peck', left: 10 }),
  ];

  it('keeps it for a while', () => {
    expect(headingAfter(alone(HEADING_HELD_SECONDS), FRAME)).toBeCloseTo(Math.PI / 2);
    expect(headingAfter(towards(HEADING_HELD_SECONDS), FRAME)).toBeCloseTo(Math.PI / 2);
  });

  it('gives it up early when it leads into another hen', () => {
    const kept = HEADING_HELD_SECONDS - HEADING_KEPT_SECONDS;
    expect(headingAfter(towards(kept), FRAME)).toBeCloseTo(-Math.PI / 2);
  });
});

describe('reaching a hen without walking through any', () => {
  const corner = () => {
    const still = { mode: 'peck', left: 100, due: 100 } as const;
    return [
      lone({ ...still, x: 4.1, z: 6.6 }),
      lone({ ...still, id: 1, x: 3.4, z: 6.6 }),
      lone({ ...still, id: 2, x: 4.1, z: 5.9 }),
      lone({ ...still, id: 3, x: 3.55, z: 6.05 }),
    ];
  };

  function secondsToReach(start: FlockHen[], id: number, random: () => number) {
    let hens = start;
    let farmer = FARMER_START;
    for (let time = FRAME; time < 20; time += FRAME) {
      farmer = walkTowards(farmer, hens[id]!, FRAME, hens);
      hens = stepFlock(hens, farmer, FRAME, random);
      if (apart(farmer, hens[id]!) <= REACH) return time;
    }
    return Infinity;
  }

  it('gets to one in a corner behind others', () => {
    expect(secondsToReach(corner(), 0, seeded(1))).toBeLessThan(5);
  });

  it.each([1, 2, 3])('gets to every one of %i-seeded thirty', (seed) => {
    const start = startingFlock(MOST_HENS, seeded(seed));
    for (const { id } of start) {
      expect(secondsToReach(start, id, seeded(seed))).toBeLessThan(15);
    }
  });
});
