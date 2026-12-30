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
import { plantGarden } from '../../../src/logic/hens/planting';
import { HUD_BAR_PX, YARD } from '../../../src/logic/hens/rules';
import {
  askedSurprise,
  CHILD_BEHIND_FENCE,
  CHILD_HEIGHT,
  childSize,
  secondsOf,
  startledByStone,
  startSurprises,
  stepSurprises,
  STONE_SECONDS,
  whereabouts,
  type Asked,
  type RoundNow,
  type Surprise,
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
  const begun: Surprise[] = [];
  const steps = Math.round(seconds / step);
  for (let i = 1; i <= steps; i++) {
    const before = surprises.going;
    const stepped = stepSurprises(surprises, { ...NOW, ...now }, step, random);
    surprises = stepped.surprises;
    if (!before && surprises.going) {
      starts.push(i * step - surprises.going.seconds);
      begun.push(surprises.going);
    }
    if (stepped.sound || stepped.scares.length > 0)
      events.push({ at: i * step, scares: stepped.scares, sound: stepped.sound });
  }
  return { surprises, events, starts, begun };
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
      return run(begun, 60, {}, COARSE, random);
    });

  function expectSpread(waits: number[], from: number, to: number) {
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(from - 1e-6);
    expect(Math.min(...waits)).toBeLessThan(from + 0.5);
    expect(Math.max(...waits)).toBeLessThanOrEqual(to + 1e-6);
    expect(Math.max(...waits)).toBeGreaterThan(to - 0.5);
  }

  it.each([2, 7])('level %i waits 4 to 9 seconds, then 8 to 15 after each end', (level) => {
    const all = rounds(level);
    expect(all.every(({ starts }) => starts.length >= 3)).toBe(true);
    expectSpread(
      all.map(({ starts }) => starts[0]!),
      4,
      9,
    );
    const pauses = all.flatMap(({ starts, begun }) =>
      starts.slice(1).map((at, i) => at - starts[i]! - secondsOf(begun[i]!)),
    );
    expectSpread(pauses, 8, 15);
  });

  it('brings all three kinds, also first, and never one twice in a row', () => {
    const kinds = rounds(2).map(({ begun }) => begun.map(({ kind }) => kind));
    for (const kind of ['stone', 'gust', 'bird'] as const) {
      expect(kinds.filter(([first]) => first === kind).length).toBeGreaterThan(40);
      expect(kinds.filter(([, second]) => second === kind).length).toBeGreaterThan(40);
    }
    for (const round of kinds) {
      expect(round.slice(1).filter((kind, i) => kind === round[i])).toEqual([]);
    }
  });

  it('level 1 stays calm', () => {
    expect(rounds(1).flatMap(({ starts }) => starts)).toEqual([]);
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
  const going = run({ ...start('stone', 2), wait: 0 }, at).surprises;
  expect(going.going!.seconds).toBeCloseTo(at, 5);
  const landed = run(going, 3 - at, { over: true });
  expect(whereabouts(landed.surprises.going!).stone!.y).toBeLessThan(0.1);
  const later = run(landed.surprises, 60, { over: true });
  expect(later.surprises.going).toBeNull();
  expect([landed, later].flatMap(({ events, starts }) => [...events, ...starts])).toEqual([]);
});

describe.each(['gust', 'bird'] as const)('a %s asked for', (kind) => {
  it.each([1, 5])('comes after 1 second and again 2 after it ended, level %i', (level) => {
    const { starts, begun } = run(start(kind, level), 20);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    expect(begun.every((each) => each.kind === kind)).toBe(true);
    expect(starts[0]).toBeCloseTo(1, 5);
    for (const [i, at] of starts.slice(1).entries()) {
      expect(at - starts[i]! - secondsOf(begun[i]!)).toBeCloseTo(2, 5);
    }
  });

  it.each([STEP, 0.25, 1])('is heard once each time, as it starts, in steps of %f', (step) => {
    const { starts, events } = run(start(kind), 20, {}, step);
    const heard = events.filter(({ sound }) => sound !== null);
    expect(heard.map(({ sound }) => sound)).toEqual(starts.map(() => kind));
    for (const [i, { at }] of heard.entries()) {
      expect(at - starts[i]!).toBeGreaterThanOrEqual(-1e-9);
      expect(at - starts[i]!).toBeLessThan(step + 1e-9);
    }
  });

  it('plays to its end after the round, with no scare, no sound and no next one', () => {
    const { going, ...rest } = run({ ...start(kind), wait: 0 }, 0.5).surprises;
    expect(going!.seconds).toBeCloseTo(0.5, 5);
    const over = run({ ...rest, going }, secondsOf(going!) - 0.6, { over: true });
    expect(over.surprises.going!.seconds).toBeGreaterThan(1);
    expect(whereabouts(over.surprises.going!)[kind]).not.toEqual(whereabouts(going!)[kind]);
    const later = run(over.surprises, 60, { over: true });
    expect(later.surprises.going).toBeNull();
    expect([...over.events, ...later.events, ...over.starts, ...later.starts]).toEqual([]);
  });
});

it('a stone scares hens within 5 metres for 2 to 3.5 seconds and leaves all uneasy for 8', () => {
  const { events, surprises } = run({ ...start('stone'), wait: 0 }, 3);
  expect(events.flatMap(({ scares }) => scares)).toEqual([
    { from: surprises.going!.to, within: 5, seconds: [2, 3.5], uneasy: 8 },
  ]);
});

it('a bird says neither how long hens run nor that they are uneasy after it', () => {
  const { events } = run({ ...start('bird'), wait: 0 }, 6);
  const scares = events.flatMap(({ scares }) => scares);
  expect(scares.length).toBeGreaterThan(0);
  for (const scare of scares) {
    expect(scare).not.toHaveProperty('seconds');
    expect(scare).not.toHaveProperty('uneasy');
  }
});

describe('hens startled by a stone', () => {
  const calm = startingFlock(6, seeded(5));
  const { x, z } = calm[2]!;
  const scared = frighten(calm, { from: { x: x + 0.1, z }, within: 0.2 }, seeded(6));
  const stone = run({ ...start('stone'), wait: 0 }, 3).surprises.going;

  it('are those that begin to run while it is there, each once', () => {
    expect(startledByStone(calm, scared, stone).map(({ id }) => id)).toEqual([2]);
    expect(startledByStone(scared, scared, stone)).toEqual([]);
    expect(startledByStone(scared, calm, stone)).toEqual([]);
  });

  it('are none in a gust, under a bird or in a new yard', () => {
    for (const kind of ['gust', 'bird'] as const) {
      const other = run({ ...start(kind), wait: 0 }, 1).surprises.going;
      expect(startledByStone(calm, scared, other)).toEqual([]);
    }
    expect(startledByStone(calm, scared, null)).toEqual([]);
    expect(startledByStone([], scared, stone)).toEqual([]);
  });
});

it('a gust scares every hen once, at 1 second, with the wind', () => {
  const { events } = run({ ...start('gust'), wait: 0 }, 3.4);
  const scares = events.filter(({ scares }) => scares.length > 0);
  expect(scares).toHaveLength(1);
  expect(scares[0]!.at).toBeGreaterThanOrEqual(1 - 1e-9);
  expect(scares[0]!.at).toBeLessThan(1 + STEP + 1e-9);
  expect(scares[0]!.scares).toEqual([{ from: { x: 0, z: 0 }, within: Infinity, way: Math.PI / 2 }]);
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
  'walks the child from one of two trees to the fence and back, past every trunk, %s side',
  (side) => {
    const behind = ({ x, z }: { x: number; z: number }) =>
      side === 'short' ? -z - YARD.length / 2 : -x - YARD.width / 2;
    const along = ({ x, z }: { x: number; z: number }) => (side === 'short' ? x : z);
    const { trees } = plantGarden();
    const sides = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const random = seeded(seed * 7919);
      const begun = run({ ...start('stone'), wait: 0 }, 0.001, { side }, 0.001, random).surprises;
      const child = (seconds: number) => whereabouts({ ...begun.going!, seconds }).child!;
      const [first, last] = [child(0), child(STONE_SECONDS.gone)];
      expect(Math.hypot(first.x - last.x, first.z - last.z)).toBeLessThan(1e-9);
      sides.add(Math.sign(along(first)));
      for (const seconds of [STONE_SECONDS.stands, STONE_SECONDS.throws, STONE_SECONDS.lands]) {
        expect(behind(child(seconds))).toBeCloseTo(CHILD_BEHIND_FENCE, 5);
        expect(Math.abs(along(child(seconds)))).toBeLessThan(0.3);
      }
      for (let seconds = 0; seconds < STONE_SECONDS.gone; seconds += 0.05) {
        const { x, z } = child(seconds);
        const nearest = Math.min(...trees.map((tree) => Math.hypot(tree.x - x, tree.z - z)));
        expect(nearest).toBeGreaterThan(0.5);
      }
    }
    expect([...sides].sort()).toEqual([-1, 1]);
  },
);

it('grows the child in the first quarter of a second and shrinks them in the last', () => {
  const { gone } = STONE_SECONDS;
  expect([0, 0.125, 0.25, 2, gone - 0.25, gone - 0.125, gone].map(childSize)).toEqual([
    0,
    0.5,
    1,
    1,
    1,
    expect.closeTo(0.5),
    0,
  ]);
});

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
          expect(scare.within).toBe(5);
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
