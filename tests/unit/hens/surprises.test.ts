import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  FARMER_START,
  frighten,
  isFrightened,
  startingFlock,
  stepFlock,
} from '../../../src/logic/hens/flock';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { HUD_BAR_PX, YARD } from '../../../src/logic/hens/rules';
import {
  askedSurprise,
  CHILD_BEHIND_FENCE,
  CHILD_HEIGHT,
  startSurprises,
  stepSurprises,
  STONE_SECONDS,
  whereabouts,
  type Asked,
  type RoundNow,
  type Surprises,
} from '../../../src/logic/hens/surprises';

const HENS = [
  { x: 1, z: 2 },
  { x: -3, z: -5 },
];
const NOW: RoundNow = { hens: HENS, side: 'short', running: true, over: false };
const STEP = 1 / 30;

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const start = (asked: Asked, level = 1) => startSurprises({ level, asked, random: seeded(level) });

function run(
  from: Surprises,
  seconds: number,
  now: Partial<RoundNow> = {},
  step = STEP,
  random = seeded(1),
) {
  let surprises = from;
  const events: { at: number; scares: object[]; sound: string | null }[] = [];
  const starts: number[] = [];
  const steps = Math.round(seconds / step);
  for (let i = 1; i <= steps; i++) {
    const before = surprises.going;
    const stepped = stepSurprises(surprises, { ...NOW, ...now }, step, random);
    surprises = stepped.surprises;
    if (!before && surprises.going) starts.push(i * step - surprises.going.seconds);
    if (stepped.sound || stepped.scares.length > 0)
      events.push({ at: i * step, scares: stepped.scares, sound: stepped.sound });
  }
  return { surprises, events, starts };
}

describe('the address option', () => {
  it('knows the three kinds and none, and ignores anything else', () => {
    expect(['stone', 'gust', 'bird', 'none'].map(askedSurprise)).toEqual([
      'stone',
      'gust',
      'bird',
      'none',
    ]);
    expect(['', 'Stone', 'dog', null].map(askedSurprise)).toEqual([null, null, null, null]);
  });

  it.each([1, 5])(
    'brings a stone after 1 second, and again 2 after it ended, level %i',
    (level) => {
      const { starts, events } = run(start('stone', level), 14);
      expect(starts).toHaveLength(3);
      [1, 7.2, 13.4].forEach((at, i) => expect(starts[i]).toBeCloseTo(at, 5));
      expect(events.map(({ sound }) => sound)).toEqual(['stone', 'stone']);
      expect(events[0]!.at).toBeGreaterThanOrEqual(3.7 - 1e-9);
      expect(events[0]!.at).toBeLessThanOrEqual(3.7 + STEP + 1e-9);
    },
  );

  it('none brings nothing, on any level', () => {
    for (const level of [1, 2, 5]) expect(run(start('none', level), 60).starts).toEqual([]);
  });
});

describe('by chance', () => {
  const COARSE = 0.1;
  const rounds = (level: number) =>
    Array.from({ length: 200 }, (_, i) => {
      const random = seeded((i + 1) * 7919);
      const begun = startSurprises({ level, asked: null, random });
      return run(begun, 60, {}, COARSE, random).starts;
    });

  function expectSpread(waits: number[], from: number, to: number) {
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(from - 1e-6);
    expect(Math.min(...waits)).toBeLessThan(from + 0.5);
    expect(Math.max(...waits)).toBeLessThanOrEqual(to + 1e-6);
    expect(Math.max(...waits)).toBeGreaterThan(to - 0.5);
  }

  it.each([2, 7])('level %i waits 4 to 9 seconds, then 8 to 15 after each end', (level) => {
    const all = rounds(level);
    expect(all.every(({ length }) => length >= 3)).toBe(true);
    expectSpread(
      all.map(([first]) => first!),
      4,
      9,
    );
    const pauses = all.flatMap((starts) =>
      starts.slice(1).map((at, i) => at - starts[i]! - STONE_SECONDS.gone),
    );
    expectSpread(pauses, 8, 15);
  });

  it('level 1 stays calm', () => {
    expect(rounds(1).flat()).toEqual([]);
  });
});

it('lets no waiting time pass until the timer runs', () => {
  for (const begun of [start('stone'), start(null, 2)]) {
    expect(run(begun, 30, { running: false }).surprises).toEqual(begun);
  }
});

it.each([
  ['the child walks up', 0.5],
  ['the child winds up', 1.6],
  ['the stone flies', 2.3],
])('a round that ends while %s scares no hen, makes no sound and brings no new stone', (_, at) => {
  const going = run({ ...start(null, 2), wait: 0 }, at).surprises;
  expect(going.going!.seconds).toBeCloseTo(at, 5);
  const landed = run(going, 3 - at, { over: true });
  expect(whereabouts(landed.surprises.going!).stone!.y).toBeLessThan(0.1);
  const later = run(landed.surprises, 60, { over: true });
  expect(later.surprises.going).toBeNull();
  expect([landed, later].flatMap(({ events, starts }) => [...events, ...starts])).toEqual([]);
});

it('ends a throw in the same place however it is cut', () => {
  const rates = [4, 30, 120];
  for (const seconds of [2, 3.5, 4.5]) {
    const [slow, ...others] = rates.map((rate) =>
      whereabouts(run(start('stone'), seconds, {}, 1 / rate).surprises.going!),
    );
    expect(slow!.child).toBeDefined();
    expect(slow!.stone !== undefined).toBe(seconds > 3);
    for (const other of others) {
      for (const actor of ['child', 'stone'] as const) {
        const [a, b] = [slow![actor], other[actor]];
        expect(a === undefined).toBe(b === undefined);
        if (a && b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.05);
      }
    }
  }
});

it.each(['short', 'long'] as const)(
  'brings the child from behind the trees and back, %s side',
  (side) => {
    const behind = ({ x, z }: { x: number; z: number }) =>
      side === 'short' ? -z - YARD.length / 2 : -x - YARD.width / 2;
    const along = ({ x, z }: { x: number; z: number }) => Math.abs(side === 'short' ? x : z);
    for (let seed = 1; seed <= 20; seed++) {
      const random = seeded(seed);
      const begun = run({ ...start('stone'), wait: 0 }, 0.001, { side }, 0.001, random).surprises;
      const child = (seconds: number) => whereabouts({ ...begun.going!, seconds }).child!;
      for (const hidden of [child(0), child(STONE_SECONDS.gone)]) {
        expect(Math.abs(behind(hidden) - 2.7)).toBeLessThan(0.2);
        expect(Math.abs(along(hidden) - 2.1)).toBeLessThan(0.2);
      }
      for (const seconds of [STONE_SECONDS.stands, STONE_SECONDS.throws, STONE_SECONDS.lands]) {
        expect(behind(child(seconds))).toBeCloseTo(CHILD_BEHIND_FENCE, 5);
        expect(along(child(seconds))).toBeLessThan(0.3);
      }
    }
  },
);

it('stands from 1.2 seconds and throws at 2', () => {
  const begun = run({ ...start('stone'), wait: 0 }, 0.05, {}, 0.05);
  const at = (seconds: number) =>
    whereabouts(run(begun.surprises, seconds - 0.05, {}, 0.05).surprises.going!);
  const { x, z } = begun.surprises.going!.from;
  const fromPlace = ({ child }: ReturnType<typeof at>) => Math.hypot(child!.x - x, child!.z - z);
  expect(fromPlace(at(1.1))).toBeGreaterThan(0.1);
  expect(fromPlace(at(1.2))).toBeCloseTo(0, 5);
  expect(at(1.95).stone).toBeUndefined();
  expect(at(2.05).stone).toBeDefined();
});

it('moves the stone without a jump from the hand to the ground', () => {
  const random = seeded(3);
  let surprises = run(start('stone'), 3, {}, 1 / 120, random).surprises;
  let last = whereabouts(surprises.going!).stone;
  while (surprises.going) {
    surprises = stepSurprises(surprises, NOW, 1 / 120, random).surprises;
    const stone = surprises.going && whereabouts(surprises.going).stone;
    if (stone && last) {
      expect(Math.hypot(stone.x - last.x, stone.y - last.y, stone.z - last.z)).toBeLessThan(0.25);
    }
    if (stone) last = stone;
  }
  expect(last!.y).toBeLessThan(0.1);
});

const WINDOWS = [
  [375, 667],
  [667, 375],
  [768, 1024],
  [1440, 900],
] as const;

function eye(width: number, height: number) {
  const { side, position, target } = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(position);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const seen = ({ x, y, z }: { x: number; y: number; z: number }) => {
    const at = new Vector3(x, y, z).project(camera);
    return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
  };
  return { side, seen };
}

it.each(WINDOWS)('throws low enough to stay below the top bar at %i by %i', (width, height) => {
  const { side, seen } = eye(width, height);
  const begun = run({ ...start('stone'), wait: 0 }, STEP, { side }).surprises.going!;
  const far = { x: YARD.width / 2 - 0.3, z: YARD.length / 2 - 0.3 };
  for (const x of [-far.x, 0, far.x]) {
    for (const z of [-far.z, 0, far.z]) {
      for (let seconds = STONE_SECONDS.throws; seconds < STONE_SECONDS.gone; seconds += 0.02) {
        const { stone } = whereabouts({ ...begun, seconds, to: { x, z } });
        const at = seen(stone!);
        expect(at.y).toBeGreaterThan(HUD_BAR_PX);
        expect(at.y).toBeLessThan(height);
        expect(at.x).toBeGreaterThan(0);
        expect(at.x).toBeLessThan(width);
      }
    }
  }
});

it.each(WINDOWS)('keeps child and stone below the top bar at %i by %i', (width, height) => {
  const { side, seen } = eye(width, height);
  for (let seed = 1; seed <= 20; seed++) {
    const random = seeded(seed);
    const hens = startingFlock(6, random);
    let surprises = run(start('stone'), 1, { side, hens }, STEP, random).surprises;
    while (surprises.going) {
      const { child, stone } = whereabouts(surprises.going);
      const { seconds } = surprises.going;
      const stands = seconds >= STONE_SECONDS.stands && seconds <= STONE_SECONDS.lands;
      const points = [
        ...(stands ? [child!, { ...child!, y: CHILD_HEIGHT }] : []),
        ...(stone ? [stone] : []),
      ];
      for (const point of points.map(seen)) {
        expect(point.y).toBeGreaterThan(keptClear(width, height));
        expect(point.y).toBeLessThan(height);
        expect(point.x).toBeGreaterThan(0);
        expect(point.x).toBeLessThan(width);
      }
      surprises = stepSurprises(surprises, { ...NOW, side, hens }, STEP, random).surprises;
    }
  }
});

const THROWS = [6, 15, 30].flatMap((count) => [1, 51, 101, 151].map((from) => [count, from]));

it.each(THROWS)(
  'makes one of %i hens run in every one of 50 throws from seed %i',
  (count, from) => {
    for (let seed = from!; seed < from! + 50; seed++) {
      const random = seeded(seed * 7919);
      const side = seed % 2 ? 'short' : 'long';
      let hens = startingFlock(count!, random);
      let surprises = { ...start('stone'), wait: 0 };
      let thrownAmong: typeof hens | undefined;
      let ran = false;
      for (let i = 0; !ran && i < 100; i++) {
        const stepped = stepSurprises(surprises, { ...NOW, hens, side }, STEP, random);
        if (!surprises.going?.to && stepped.surprises.going?.to) {
          thrownAmong = hens;
          const { seconds, from, to } = stepped.surprises.going;
          expect(seconds).toBeGreaterThanOrEqual(STONE_SECONDS.throws);
          expect(Math.abs(from.x) > YARD.width / 2 || from.z < -YARD.length / 2).toBe(true);
          expect(Math.abs(to!.x)).toBeLessThan(YARD.width / 2);
          expect(Math.abs(to!.z)).toBeLessThan(YARD.length / 2);
          const gaps = thrownAmong.map((hen) => Math.hypot(hen.x - to!.x, hen.z - to!.z));
          expect(Math.min(...gaps)).toBeLessThanOrEqual(1);
        }
        surprises = stepped.surprises;
        for (const scare of stepped.scares) {
          hens = frighten(hens, scare, random);
          expect(scare.within).toBe(3);
          ran = hens.some(isFrightened);
          expect(ran).toBe(true);
        }
        hens = stepFlock(hens, FARMER_START, STEP, random);
      }
      expect(thrownAmong).toBeDefined();
      expect(ran).toBe(true);
    }
  },
);
