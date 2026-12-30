import { describe, expect, it } from 'vitest';
import {
  frighten,
  isFrightened,
  startingFlock,
  stepFlock,
  type FlockHen,
  type Scare,
} from '../../../src/logic/hens/flock';
import {
  CROWDED_SECONDS_LIMIT,
  FARMER_ROOM,
  FRIGHT_SPEED,
  FRIGHT_TURN,
  HEN_LENGTH,
  HEN_SPEED_LIMIT,
  KEEP_APART,
  PECK_AT_LEAST_EVERY_SECONDS,
  YARD,
} from '../../../src/logic/hens/rules';
import { walkTowards, type Spot } from '../../../src/logic/hens/steering';
import { MANNERS, UNEASY, type Temper } from '../../../src/logic/hens/tempers';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FRAME = 1 / 30;
const STONE_REACH = 3;
const CLOSEST = 0.4;
const FAR_CORNER: Spot = { x: 4, z: 6.5 };
const EDGE = { x: (YARD.width - HEN_LENGTH) / 2, z: (YARD.length - HEN_LENGTH) / 2 };
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const outside = (hen: Spot) => Math.max(Math.abs(hen.x) - EDGE.x, Math.abs(hen.z) - EDGE.z);
const turnBetween = (a: number, b: number) => Math.acos(Math.min(Math.cos(a - b), 1));

function resting(hen: Partial<FlockHen> = {}): FlockHen {
  const standing = { id: 0, x: 0, z: 0, kind: 'wanderer', heading: 0, mode: 'peck' } as const;
  return { ...standing, walked: 0, left: 20, due: 20, held: 0, ...hen };
}

function advance(
  hens: readonly FlockHen[],
  seconds: number,
  rate = 30,
  farmer = FAR_CORNER,
  random = seeded(1),
  temper?: Temper,
) {
  let now = [...hens];
  for (let frame = 0; frame < Math.round(seconds * rate); frame++) {
    now = stepFlock(now, farmer, 1 / rate, random, temper);
  }
  return now;
}

function wholeRun(hens: readonly FlockHen[], farmer = FAR_CORNER) {
  const seen = [[...hens]];
  while (seen.at(-1)!.some(isFrightened) && seen.length < 100) {
    seen.push(stepFlock(seen.at(-1)!, farmer, FRAME, seeded(1)));
  }
  return seen;
}

describe('a scare', () => {
  it('makes a hen at 2.9 metres run away and leaves one at 3.1 alone', () => {
    const scare = { from: { x: 0, z: 0 }, within: STONE_REACH };
    for (const seed of SEEDS) {
      const hens = [resting({ x: 2.9 }), resting({ id: 1, x: -3.1 })];
      const scared = frighten(hens, scare, seeded(seed));
      expect(scared.map(isFrightened)).toEqual([true, false]);
      const [near, far] = advance(scared, 0.3);
      expect(apart(near!, scare.from)).toBeGreaterThan(3.4);
      expect(far).toMatchObject({ x: -3.1, z: 0, mode: 'peck' });
    }
  });

  it('sends hens its own way when it has one, give or take 40 degrees', () => {
    const way = -2;
    for (const seed of SEEDS) {
      const scared = frighten(
        [resting({ x: 1 })],
        { from: { x: 0, z: 0 }, within: 9, way },
        seeded(seed),
      );
      const [hen] = advance(scared, FRAME);
      const went = Math.atan2(hen!.x - 1, hen!.z);
      expect(turnBetween(went, way)).toBeLessThanOrEqual(FRIGHT_TURN + 1e-9);
    }
  });

  it('does not frighten a running hen again', () => {
    const scare = { from: { x: 0, z: -1 }, within: STONE_REACH };
    const running = advance(frighten([resting()], scare, seeded(1)), 0.2);
    const again = frighten(running, { from: { x: 0, z: 2 }, within: STONE_REACH }, () => {
      throw new Error('no random number is needed');
    });
    expect(again).toEqual(running);
  });

  it('leaves the flock it was given as it was', () => {
    const hens = startingFlock(5, seeded(1));
    const before = structuredClone(hens);
    frighten(hens, { from: hens[0]!, within: STONE_REACH }, seeded(2));
    expect(hens).toEqual(before);
  });
});

describe('a frightened hen', () => {
  const behind = { from: { x: 0, z: -1 }, within: STONE_REACH };

  it.each(SEEDS)('runs 2.6 metres a second for 1 to 2 seconds, turning, seed %i', (seed) => {
    const seen = wholeRun(frighten([resting({ z: -2 })], { ...behind, way: 0 }, seeded(seed)));
    const seconds = (seen.length - 1) * FRAME;
    expect(seconds).toBeGreaterThanOrEqual(1 - FRAME);
    expect(seconds).toBeLessThanOrEqual(2 + FRAME);
    let sinceTurn = 0;
    for (const [at, [hen]] of seen.slice(1).entries()) {
      const last = seen[at]![0]!;
      expect(apart(hen!, last) / FRAME).toBeCloseTo(FRIGHT_SPEED);
      expect(hen!.walked - last.walked).toBeCloseTo(apart(hen!, last));
      sinceTurn = hen!.heading === last.heading ? sinceTurn + FRAME : 0;
      expect(sinceTurn).toBeLessThan(0.4 + 1e-9);
    }
  });

  it('ends elsewhere with other random numbers', () => {
    const ends = SEEDS.slice(0, 2).map(
      (seed) => wholeRun(frighten([resting()], behind, seeded(seed))).at(-1)![0]!,
    );
    expect(apart(ends[0]!, ends[1]!)).toBeGreaterThan(0.5);
  });

  it('stands a moment after her run, then wanders on', () => {
    const [over] = wholeRun(frighten([resting()], behind, seeded(3))).at(-1)!;
    expect(over!.mode).toBe('stand');
    expect(advance([over!], 0.3)[0]).toMatchObject({ x: over!.x, z: over!.z, mode: 'stand' });
    const later = advance([over!], 4)[0]!;
    expect(isFrightened(later)).toBe(false);
    expect(later.walked).toBeGreaterThan(over!.walked);
  });

  it.each(SEEDS)('stays inside the fence, also in a corner, seed %i', (seed) => {
    for (const from of [
      { x: 3, z: -5.5 },
      { x: 4, z: -4 },
      { x: 2, z: -6 },
    ]) {
      const seen = wholeRun(
        frighten([resting({ x: 3.8, z: -6.2 })], { from, within: STONE_REACH }, seeded(seed)),
      );
      expect(Math.max(...seen.map(([hen]) => outside(hen!)))).toBeLessThanOrEqual(1e-9);
      expect(seen.at(-1)![0]!.walked).toBeGreaterThan(1);
    }
  });

  it('stands while no way is free, and runs once one is', () => {
    const ring = Array.from({ length: 6 }, (_, at) => {
      const angle = (at * Math.PI) / 3;
      const place = { x: 0.71 * Math.sin(angle), z: 0.71 * Math.cos(angle) };
      return resting({ id: at + 1, ...place });
    });
    const [scared] = frighten([resting()], { ...behind, way: 0 }, seeded(1));
    const boxed = advance([scared!, ...ring], 0.3);
    expect(boxed[0]).toMatchObject({ x: 0, z: 0, walked: 0 });
    expect(isFrightened(boxed[0]!)).toBe(true);
    const [freed] = advance([boxed[0]!, ...boxed.filter((hen) => hen.z < -0.1)], 0.3);
    expect(freed!.walked).toBeGreaterThan(0.5);
  });

  it('runs round the farmer, not into him', () => {
    const farmer = { x: 0, z: 1 };
    for (const seed of SEEDS) {
      const seen = wholeRun(frighten([resting()], { ...behind, way: 0 }, seeded(seed)), farmer);
      const nearest = Math.min(...seen.map(([hen]) => apart(hen!, farmer)));
      expect(nearest).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
      expect(seen.at(-1)![0]!.walked).toBeGreaterThan(1);
    }
  });
});

describe('a run at 4, 30 and 120 frames per second', () => {
  const inTheWay = [
    resting({ id: 1, x: -1.5, z: 1.5 }),
    resting({ id: 2, z: 2.2 }),
    resting({ id: 3, x: 1.5, z: 1.5 }),
  ];
  const crowd = [
    resting(),
    resting({ id: 1, x: 0.8 }),
    resting({ id: 2, x: -0.8, z: 0.3 }),
    resting({ id: 3, z: 1.2 }),
  ];
  it.each([
    ['in the open', [resting({ z: -2 })], FAR_CORNER],
    ['along a fence', [resting({ x: 3.5, z: 6 })], { x: -4, z: -6.5 }],
    ['past hens and farmer', [resting(), ...inTheWay], { x: 0.8, z: 0.6 }],
    ['of four together', crowd, FAR_CORNER],
  ])('%s ends in the same place', (_, hens, farmer) => {
    for (const seed of SEEDS) {
      const [first] = hens;
      const from = { x: first!.x - 0.5, z: first!.z - 0.5 };
      const reached = hens === crowd ? STONE_REACH : 1;
      const scared = frighten(hens, { from, within: reached }, seeded(seed));
      for (const seconds of [0.5, 1, 2]) {
        const ends = [4, 30, 120].map((rate) => advance(scared, seconds, rate, farmer));
        for (const end of ends) {
          for (const [at, hen] of end.entries()) {
            if (!isFrightened(scared[at]!)) continue;
            expect(apart(hen, ends[0]![at]!)).toBeLessThan(0.05);
          }
        }
      }
    }
  });
});

function watcher(count: number, rate: number) {
  const crowded = new Map<number, number>();
  const pecked = Array.from({ length: count }, () => 0);
  const worst = { gap: Infinity, crowded: 0, outside: -Infinity, unpecked: 0, speed: 0 };
  const see = (before: readonly FlockHen[], hens: readonly FlockHen[], time: number) => {
    for (const [at, hen] of hens.entries()) {
      worst.outside = Math.max(worst.outside, outside(hen));
      if (hen.mode === 'peck') pecked[at] = time;
      worst.unpecked = Math.max(worst.unpecked, time - pecked[at]!);
      if (!isFrightened(before[at]!)) {
        worst.speed = Math.max(worst.speed, apart(hen, before[at]!) * rate);
      }
      for (let to = at + 1; to < count; to++) {
        const pair = at * count + to;
        const gap = apart(hen, hens[to]!);
        const lasted = gap < KEEP_APART ? (crowded.get(pair) ?? 0) + 1 / rate : 0;
        crowded.set(pair, lasted);
        worst.crowded = Math.max(worst.crowded, lasted);
        worst.gap = Math.min(worst.gap, gap);
      }
    }
  };
  return { worst, see };
}

function expectNoMixUp({ worst }: ReturnType<typeof watcher>) {
  expect(worst.gap).toBeGreaterThanOrEqual(CLOSEST);
  expect(worst.crowded).toBeLessThan(CROWDED_SECONDS_LIMIT);
  expect(worst.outside).toBeLessThanOrEqual(1e-9);
  expect(worst.unpecked).toBeLessThan(PECK_AT_LEAST_EVERY_SECONDS);
}

describe.each([6, 15, 30])('a flock of %i with a scare every 3 seconds', (count) => {
  it.each(SEEDS)('never mixes two hens up in 60 seconds, seed %i', (seed) => {
    const random = seeded(seed);
    const watched = watcher(count, 30);
    let hens = startingFlock(count, random);
    for (let frame = 1; frame <= 60 * 30; frame++) {
      const time = frame / 30;
      if (frame % 90 === 0) {
        const near = hens[Math.floor(random() * count)]!;
        const from = { x: near.x + random() - 0.5, z: near.z + random() - 0.5 };
        hens = frighten(hens, { from, within: STONE_REACH }, random);
        expect(hens.some(isFrightened)).toBe(true);
      }
      const before = hens;
      const farmer = { x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) };
      hens = stepFlock(hens, farmer, FRAME, random);
      watched.see(before, hens, time);
    }
    expectNoMixUp(watched);
  });
});

const TEMPERS: Temper[] = ['calm', 'lively', 'wild'];
const RATES = [4, 30, 60, 120];
const AWAY = { x: 99, z: 99 };
const stoneAt = (from: Spot): Scare => ({ from, within: 5, seconds: [2, 3.5], uneasy: 8 });
const GUST: Scare = { from: { x: 0, z: 0 }, within: Infinity, way: Math.PI / 2 };
const walking = (hen: Partial<FlockHen> = {}) => resting({ mode: 'walk', left: 5, ...hen });

describe('a stone', () => {
  it('sends hens within 5 metres running and leaves those beyond uneasy only', () => {
    const hens = [resting({ z: -1.1 }), resting({ id: 1, z: -0.9 })];
    const scared = frighten(hens, stoneAt({ x: 0, z: 4 }), seeded(1));
    expect(scared.map(isFrightened)).toEqual([false, true]);
    expect(scared.map(({ uneasy }) => uneasy)).toEqual([8, 8]);
  });

  it('makes them run for 2 to 3.5 seconds, turning to the end', () => {
    const lengths = Array.from({ length: 40 }, (_, seed) => {
      const seen = wholeRun(
        frighten([resting({ z: -2 })], stoneAt({ x: 0, z: -3 }), seeded(seed)),
        AWAY,
      );
      let sinceTurn = 0;
      for (const [at, [hen]] of seen.slice(1).entries()) {
        const turns = hen!.heading !== seen[at]![0]!.heading;
        sinceTurn = turns || outside(hen!) > -1.2 ? 0 : sinceTurn + FRAME;
        expect(sinceTurn).toBeLessThan(0.4 + 1e-9);
      }
      return (seen.length - 1) * FRAME;
    });
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(2 - FRAME);
    expect(Math.min(...lengths)).toBeLessThan(2.3);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(3.5 + FRAME);
    expect(Math.max(...lengths)).toBeGreaterThan(3.2);
  });

  it('makes hens beyond its reach walk 1.5 times as far as calm ones for 8 seconds', () => {
    const walked = (stone: boolean) => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const random = seeded(seed);
        const hens = advance(startingFlock(6, random), 3, 30, AWAY, random);
        const scare = stoneAt({ x: 0, z: 6.7 });
        const far = hens.filter((hen) => apart(hen, scare.from) > scare.within);
        const start = stone ? frighten(far, scare, random) : far;
        const end = advance(start, 8, 30, AWAY, random);
        sum += end.reduce((total, hen, at) => total + hen.walked - start[at]!.walked, 0);
      }
      return sum;
    };
    expect(walked(true)).toBeGreaterThanOrEqual(1.5 * walked(false));
  });

  it('makes hens turn more often than calm ones', () => {
    const turnsASecond = (stone: boolean) => {
      let [turns, seconds] = [0, 0];
      for (let seed = 1; seed <= 40; seed++) {
        const random = seeded(seed);
        const flock = [walking({ left: 9, due: 9 })];
        let hens = stone ? frighten(flock, { ...stoneAt(AWAY), within: 0 }, random) : flock;
        for (let frame = 0; frame < 8 * 30; frame++) {
          const [before] = hens;
          hens = stepFlock(hens, AWAY, FRAME, random);
          const [hen] = hens;
          const walks = before!.mode === 'walk' && hen!.mode === 'walk';
          if (!walks || outside(before!) > -0.5) continue;
          seconds += FRAME;
          if (turnBetween(hen!.heading, before!.heading) > 0.1) turns++;
        }
      }
      return turns / seconds;
    };
    expect(turnsASecond(true)).toBeGreaterThan(2 * turnsASecond(false));
  });

  it('seldom lets one of 30 lively hens end nearer to it than she began', () => {
    let [runners, nearer] = [0, 0];
    for (let seed = 1; seed <= 25; seed++) {
      const random = seeded(seed);
      const flock = startingFlock(30, random);
      const from = { x: flock[0]!.x + 0.6, z: flock[0]!.z + 0.4 };
      const start = frighten(flock, stoneAt(from), random, 'lively');
      let hens = start;
      const ends = new Map<number, number>();
      while (hens.some(isFrightened)) {
        hens = stepFlock(hens, { x: 0, z: 0 }, FRAME, random, 'lively');
        for (const hen of hens) if (isFrightened(hen)) ends.set(hen.id, apart(hen, from));
      }
      runners += ends.size;
      nearer += start.filter((hen) => ends.get(hen.id)! < apart(hen, from)).length;
    }
    expect(runners).toBeGreaterThan(200);
    expect(nearer / runners).toBeLessThanOrEqual(0.1);
  });

  it.each([
    ['a stone', stoneAt({ x: 0, z: -1 })],
    ['the eagle', { from: { x: 0, z: -1 }, within: 2 }],
  ])('never turns a hen back to %s but by the fence', (_, scare) => {
    const alwaysLeft = () => 0.999;
    const chances = [alwaysLeft, ...Array.from({ length: 60 }, (_, seed) => seeded(seed))];
    for (const random of chances) {
      const seen = wholeRun(frighten([resting()], scare, random), AWAY);
      for (const [at, [hen]] of seen.slice(1).entries()) {
        const [last] = seen[at]!;
        if (outside(last!) > -1) break;
        expect(apart(hen!, scare.from)).toBeGreaterThanOrEqual(apart(last!, scare.from) - 1e-3);
      }
    }
  });

  it('lets a hen beside the fence run on along it, not into it', () => {
    const [scared] = frighten([resting({ x: 4 })], stoneAt({ x: 0, z: 2 }), () => 0.5);
    const along = wholeRun([{ ...scared!, heading: 0 }], AWAY).slice(0, 40);
    expect(Math.max(...along.map(([hen]) => Math.abs(hen!.heading)))).toBeLessThan(1e-9);
  });

  it('cuts a stop short, and never makes one longer', () => {
    const hens = [resting({ kind: 'dawdler', left: 6 }), resting({ id: 1, x: 2, left: 0.1 })];
    const [long, short] = frighten(hens, stoneAt({ x: 0, z: 6 }), seeded(1));
    expect(long!.left).toBeLessThanOrEqual(7 * UNEASY.stopsLast);
    expect(short!.left).toBe(0.1);
  });
});

describe.each(TEMPERS)('an uneasy hen in a %s flock', (temper) => {
  const upset = (hens: readonly FlockHen[], seed = 1) =>
    frighten(hens, { ...stoneAt(AWAY), within: 0 }, seeded(seed), temper);
  const goOn = (hens: readonly FlockHen[], seconds: number, rate = 30, farmer = AWAY) =>
    advance(hens, seconds, rate, farmer, seeded(1), temper);
  const uneasyPace = (hen: FlockHen) => hen.pace! >= 1.5 && hen.pace! <= 2.4;

  it('drops her old pace at once and takes that of the round again after 8 seconds', () => {
    const [ambling] = goOn([walking({ left: 20 })], 0.1);
    const [hen] = goOn(upset([ambling!]), 0.1);
    expect(hen).toSatisfy(uneasyPace);
    for (let seed = 1; seed <= 20; seed++) {
      const hens = upset([walking({ left: 60, due: 60 })], seed);
      expect(goOn(hens, 7.9)[0]!.uneasy).toBeGreaterThan(0);
      const [after] = goOn(hens, 8.1);
      expect(after!.uneasy).toBeUndefined();
      const { onTheWay } = MANNERS[temper];
      if (!onTheWay) expect([after!.pace, after!.turnIn]).toEqual([undefined, undefined]);
      else if (after!.mode === 'walk') {
        expect(after!.pace).toBeLessThanOrEqual(onTheWay.pace[1]);
        expect(after!.pace).toBeGreaterThanOrEqual(onTheWay.pace[0]);
        expect(after!.turnIn).toBeLessThanOrEqual(onTheWay.turnEvery[1]);
      }
    }
  });

  it('begins her 8 seconds anew with a second stone', () => {
    const again = upset(goOn(upset([resting()]), 5));
    expect(goOn(again, 7.9)[0]!.uneasy).toBeGreaterThan(0);
    expect(goOn(again, 8.1)[0]!.uneasy).toBeUndefined();
  });

  it('stays uneasy through a gust', () => {
    const [hen] = frighten(goOn(upset([resting()]), 5), GUST, seeded(1), temper);
    expect(isFrightened(hen!)).toBe(true);
    expect(hen!.uneasy).toBeCloseTo(3);
  });

  it('runs on from where a gust finds her between two decisions', () => {
    const between = goOn(upset([walking()]), 7 / 60, 60);
    const seen = [frighten(between, GUST, seeded(1), temper)];
    for (let frame = 0; frame < 30; frame++) seen.push(goOn(seen.at(-1)!, 1 / 60, 60));
    for (const [at, [hen]] of seen.slice(1).entries()) {
      expect(apart(hen!, seen[at]![0]!)).toBeCloseTo(FRIGHT_SPEED / 60);
    }
  });

  it('loses no time in the frame in which her 8 seconds end', () => {
    let hens = upset([walking({ left: 60, due: 60 })]);
    const random = seeded(1);
    for (let frame = 0; frame < 36; frame++) hens = stepFlock(hens, AWAY, 0.23, random, temper);
    expect(hens[0]!.uneasy).toBeUndefined();
    expect(Math.abs(60 - 36 * 0.23 - hens[0]!.due)).toBeLessThan(FRAME + 1e-9);
  });

  it('walks uneasily once she has stopped running', () => {
    const scared = frighten([resting()], stoneAt({ x: 0, z: -1 }), seeded(2), temper);
    let hens = scared;
    while (hens.some(isFrightened)) hens = goOn(hens, FRAME);
    expect(hens[0]!.uneasy).toBeGreaterThan(4);
    expect(hens[0]!.left).toBeLessThanOrEqual(1.5 * UNEASY.stopsLast);
    while (hens[0]!.mode !== 'walk') hens = goOn(hens, FRAME);
    expect(hens[0]!).toSatisfy(uneasyPace);
  });

  const reaches = (run: number, distance: number, aside = 0) => ({
    x: distance * Math.sin(run + aside),
    z: distance * Math.cos(run + aside),
  });
  it.each([
    {
      where: 'reaching the fence',
      seconds: 7.5,
      set: () => ({ hens: [walking({ x: 3.2, heading: Math.PI / 2 })], farmer: AWAY }),
      met: ([hen]: FlockHen[]) => EDGE.x - Math.abs(hen!.x) < 0.35,
    },
    {
      where: 'past a standing hen',
      seconds: 2.5,
      set: (run: number) => {
        const other = { ...reaches(run, 1.2, 0.2), id: 1, due: -1, left: 90, uneasy: undefined };
        return { hens: [walking({ heading: run }), resting(other)], farmer: AWAY };
      },
      met: ([hen, other]: FlockHen[]) => apart(hen!, other!) < 1,
    },
    {
      where: 'towards a walking hen',
      seconds: 2.5,
      set: (run: number) => ({
        hens: [
          walking({ heading: run }),
          walking({ ...reaches(run, 1.6), id: 1, heading: run + Math.PI }),
        ],
        farmer: AWAY,
      }),
      met: ([hen, other]: FlockHen[]) => apart(hen!, other!) < 1,
    },
    {
      where: 'round a standing farmer',
      seconds: 2.5,
      set: (run: number) => ({
        hens: [walking({ heading: run })],
        farmer: reaches(run, 1.2, 0.2),
      }),
      met: ([hen]: FlockHen[], farmer: Spot) => apart(hen!, farmer) < 1,
    },
  ])('goes the same way at any frame rate, $where', ({ seconds, set, met }) => {
    let meetings = 0;
    for (let run = 1; run <= 24; run++) {
      const { hens, farmer } = set(run);
      const start = upset(hens, run);
      const ends = RATES.map((rate) => {
        let [now, close] = [start, false];
        const random = seeded(run);
        for (let frame = 0; frame < seconds * rate; frame++) {
          now = stepFlock(now, farmer, 1 / rate, random, temper);
          close ||= met(now, farmer);
        }
        if (rate === 30 && close) meetings++;
        return now;
      });
      for (const end of ends) {
        for (const [at, hen] of end.entries()) expect(apart(hen, ends[0]![at]!)).toBeLessThan(0.05);
      }
    }
    expect(meetings).toBeGreaterThan(12);
  });

  it('goes the same way at any frame rate in full yards a stone fell into, but where rounding grows', () => {
    const same = SEEDS.slice(0, 6).filter((seed) => {
      const hens = startingFlock(30, seeded(seed));
      const scared = frighten(hens, stoneAt(hens[0]!), seeded(seed + 1), temper);
      const ends = RATES.map((rate) => goOn(scared, 8, rate, { x: 0, z: 0 }));
      return ends.every((end) => end.every((hen, at) => apart(hen, ends[0]![at]!) < 0.05));
    });
    expect(same.length).toBeGreaterThanOrEqual(2);
  }, 30_000);
});

function scaredEvery11Seconds(
  temper: Temper,
  count: number,
  seed: number,
  scareAt: (time: number, near: Spot) => Scare,
) {
  const random = seeded(seed);
  const watched = watcher(count, 30);
  let hens = startingFlock(count, random);
  let farmer: Spot = { x: 0, z: 0 };
  for (let frame = 1; frame <= 60 * 30; frame++) {
    const time = frame / 30;
    const target = { x: 3 * Math.sin(time / 2), z: 5 * Math.cos(time / 2) };
    farmer = walkTowards(farmer, target, FRAME, hens);
    if (frame % 330 === 0) {
      const near = hens[Math.floor(random() * count)]!;
      hens = frighten(hens, scareAt(time, near), random, temper);
    }
    const before = hens;
    hens = stepFlock(hens, farmer, FRAME, random, temper);
    watched.see(before, hens, time);
  }
  return watched;
}

const besideHer = ({ x, z }: Spot) => stoneAt({ x: x + 0.6, z: z + 0.4 });
const gustEverySecondTime = (time: number, near: Spot) =>
  time % 22 === 0 ? GUST : besideHer(near);

describe.each(TEMPERS)('a %s flock', (temper) => {
  describe.each([6, 15, 30])('of %i hens', (count) => {
    it.each([1, 2, 3, 4])(
      'stays apart, slow and pecking with stones and gusts, seed %i',
      (seed) => {
        for (const scares of [(_: number, near: Spot) => besideHer(near), gustEverySecondTime]) {
          const watched = scaredEvery11Seconds(temper, count, seed, scares);
          expectNoMixUp(watched);
          expect(watched.worst.speed).toBeLessThan(HEN_SPEED_LIMIT);
        }
      },
    );
  });
});

it('a calm hen stops before she walks into another once a scare has reached the yard', () => {
  const meeting = [
    walking({ heading: Math.PI / 2, held: 0.4 }),
    walking({ id: 1, x: 0.8, heading: -Math.PI / 2, held: 0.4 }),
    resting({ id: 2, x: -3, z: -6 }),
  ];
  const closest = (hens: FlockHen[]) => {
    const seen = [hens];
    for (let frame = 0; frame < 30; frame++) {
      seen.push(stepFlock(seen.at(-1)!, FAR_CORNER, FRAME, seeded(1)));
    }
    return Math.min(...seen.map(([one, other]) => apart(one!, other!)));
  };
  const scare = { from: { x: -3, z: -6.5 }, within: 1 };
  expect(closest(meeting)).toBeLessThan(KEEP_APART - 0.05);
  const scared = frighten(meeting, scare, seeded(1));
  expect(closest(scared)).toBeGreaterThanOrEqual(KEEP_APART);
  const missed = { from: AWAY, within: 1 };
  expect(closest(frighten(scared, missed, seeded(1)))).toBeGreaterThanOrEqual(KEEP_APART);
});

it('two hens too close do not run on side by side and closer still', () => {
  const pair = [resting({ x: 0.52, z: -3.34 }), resting({ id: 1, z: -3 })];
  const straight = () => 0.5;
  const reach = { within: 0.1 };
  const one = frighten(pair, { ...reach, from: pair[0]!, way: 0.52 }, straight);
  const both = frighten(one, { ...reach, from: pair[1]!, way: 0.6 }, straight);
  expect(both.map(isFrightened)).toEqual([true, true]);
  const gaps = wholeRun(both).map(([left, right]) => apart(left!, right!));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(gaps[0]! - 1e-9);
  expect(gaps[15]).toBeGreaterThanOrEqual(KEEP_APART);
});
