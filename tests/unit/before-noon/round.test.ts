import { describe, expect, it } from 'vitest';
import { CELLS, shareLeft, strike, wholeBall } from '../../../src/logic/before-noon/ball';
import type { Beam } from '../../../src/logic/before-noon/ball';
import {
  act,
  BALL_Y,
  createRound,
  hold,
  letGo,
  pause,
  resume,
  stay,
  steerBy,
  steerByKeys,
  step,
  type Happening,
  type Round,
} from '../../../src/logic/before-noon/round';

const FRAME_MS = 1000 / 60;

function seeded(seed: number): () => number {
  let state = seed * 7_919_317;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

const playing = () => act(createRound());
const withCells = (count: number) => CELLS.map((_, index) => index < count);
const overCell = (index: number): Beam => ({ x: 375 + CELLS[index]!.x, angle: 0, halfWidth: 1 });
const struckBy = (round: Round, beams: Beam[]) =>
  step({ ...round, announced: { beams, waysOut: [], totalMs: 100, leftMs: 100 } }, 100, seeded(1));

const over = (): Round => struckBy({ ...playing(), snow: withCells(10) }, [overCell(0)]).round;

interface Seen {
  before: Round;
  after: Round;
  happening: Happening;
}

function play(seed: number, ms: number, steer: (round: Round) => Round): Seen[] {
  const random = seeded(seed);
  const seen: Seen[] = [];
  let round = playing();
  for (let played = 0; played < ms; played += FRAME_MS) {
    const before = round;
    const stepped = step(steer(round), FRAME_MS, random);
    round = stepped.round;
    for (const happening of stepped.happened) seen.push({ before, after: round, happening });
  }
  return seen;
}

const toTheWayOut = (round: Round) =>
  round.announced ? steerBy(round, round.announced.waysOut[0]! - round.target) : round;

describe('phases', () => {
  it('waits when ready, plays at an act, and a further act changes nothing', () => {
    const ready = createRound();
    expect(step(ready, 1000, seeded(1))).toEqual({ round: ready, happened: [] });
    expect(act(ready)).toEqual({ ...ready, phase: 'playing' });
    expect(act(playing())).toEqual(playing());
  });

  it('stands still while paused, goes on with the same round, and forgets where it was steered', () => {
    const { round } = step(steerBy(playing(), 200), 900, seeded(1));
    const moving = steerBy(round, -200);
    const paused = pause(moving);
    expect(paused).toEqual({ ...moving, phase: 'paused', target: moving.x });
    expect(step(steerBy(paused, 50), 5000, seeded(1))).toEqual({ round: paused, happened: [] });
    expect(resume(paused)).toEqual(stay(moving));
    expect(act(paused)).toEqual(stay(moving));
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(), over(), pause(playing())])
      expect(pause(round)).toEqual(round);
    for (const round of [createRound(), over(), playing()]) expect(resume(round)).toEqual(round);
  });

  it('starts afresh half a second after the end and no sooner', () => {
    const hurried = step(over(), 499, seeded(1)).round;
    expect(hurried.phase).toBe('over');
    expect(act(hurried)).toEqual(hurried);
    expect(act(step(hurried, 1, seeded(1)).round)).toEqual(createRound());
  });
});

describe('steering', () => {
  it('goes as far as it is steered, at 1100 units a second at most', () => {
    const steered = steerBy(playing(), -220);
    expect(step(steered, 100, seeded(1)).round.x).toBeCloseTo(265);
    expect(step(steered, 200, seeded(1)).round.x).toBeCloseTo(155);
    expect(step(steered, 600, seeded(1)).round.x).toBe(155);
  });

  it.each([
    [-900, 105],
    [900, 645],
  ])('steered by %i stops at the edge, %i, and turns back at once', (units, edge) => {
    const atEdge = step(steerBy(playing(), units), 600, seeded(1)).round;
    expect(atEdge.x).toBe(edge);
    const back = -Math.sign(units) * 50;
    expect(steerBy(atEdge, back).target).toBe(edge + back);
  });

  it('stays where the ball is when it is let go', () => {
    const moved = step(steerBy(playing(), 270), 100, seeded(1)).round;
    expect(step(stay(moved), 300, seeded(1)).round.x).toBe(moved.x);
  });
});

describe('steering by keys', () => {
  it.each([
    ['left', 155],
    ['right', 595],
  ] as const)('rolls %s at top speed while held, and stops when let go', (side, x) => {
    const held = steerByKeys(playing(), [side]);
    const long = step(held, 200, seeded(1)).round;
    expect(long.x).toBeCloseTo(x);
    let short = held;
    for (let played = 0; played < 200; played += 10)
      short = step(steerByKeys(short, [side]), 10, seeded(1)).round;
    expect(short.x).toBeCloseTo(x);
    const stopped = steerByKeys(long, []);
    expect(step(stopped, 300, seeded(1)).round.x).toBe(long.x);
  });

  it('ends at the edge of the slope, and rolls back from there at once', () => {
    const atEdge = step(steerByKeys(playing(), ['left']), 600, seeded(1)).round;
    expect(atEdge.x).toBe(105);
    const back = step(steerByKeys(atEdge, ['right']), 100, seeded(1)).round;
    expect(back.x).toBeCloseTo(215);
  });

  it('follows the key pressed last, and the other one again when that is let go', () => {
    const both = hold(hold([], 'left'), 'right');
    expect(steerByKeys(playing(), both).target).toBe(645);
    expect(steerByKeys(playing(), hold(both, 'left')).target).toBe(645);
    expect(steerByKeys(playing(), letGo(both, 'right')).target).toBe(105);
    expect(steerByKeys(playing(), letGo(both, 'left')).target).toBe(645);
    expect(letGo(letGo(both, 'left'), 'right')).toEqual([]);
  });

  it('moves no ball but that of a round being played', () => {
    for (const round of [createRound(), pause(playing()), over()])
      expect(steerByKeys(round, ['left'])).toEqual(round);
  });
});

describe('the order of things', () => {
  it.each([1, 2, 3, 4, 5])(
    'is the same in one long step and in many short ones, seed %i',
    (seed) => {
      const ms = 14_400;
      const start = steerBy(playing(), seed * 60 - 180);
      const long = step(start, ms, seeded(seed));
      const random = seeded(seed);
      const happened: Happening[] = [];
      let short = start;
      for (let played = 0; played < ms; played += 4) {
        const stepped = step(short, 4, random);
        short = stepped.round;
        happened.push(...stepped.happened);
      }
      expect(happened.length).toBeGreaterThan(6);
      expect(JSON.stringify(happened, rounded)).toBe(JSON.stringify(long.happened, rounded));
      expect(JSON.stringify(short, rounded)).toBe(JSON.stringify(long.round, rounded));
      expect(long.round.metres).toBeGreaterThan(0);
    },
  );

  it('strikes with the announced beams, and takes the snow that lies in them', () => {
    const strikes = play(3, 30_000, toTheWayOut).filter(
      ({ happening }) => happening.kind === 'struck',
    );
    expect(strikes.length).toBeGreaterThan(8);
    for (const { before, after, happening } of strikes) {
      if (happening.kind !== 'struck') continue;
      expect(happening.beams).toBe(before.announced!.beams);
      expect(after.announced).toBeNull();
      expect(after.snow).toEqual(strike(before.snow, after.x, happening.beams));
    }
  });

  it('lets a ball that takes every way out roll on whole, long past noon', () => {
    const seen = play(5, 200_000, toTheWayOut);
    const { after } = seen.at(-1)!;
    expect(after.phase).toBe('playing');
    expect(after.snow).toEqual(wholeBall());
  });

  it('ends the round of a ball that never moves', () => {
    for (const seed of [1, 2, 3])
      expect(step(playing(), 60_000, seeded(seed)).round.phase).toBe('over');
  });
});

describe('a patch', () => {
  it('comes with the third announcement and every third one after it, 380 ms before the strike', () => {
    let announcements = 0;
    const withPatch: number[] = [];
    for (const { after, happening } of play(7, 40_000, toTheWayOut)) {
      if (happening.kind !== 'announced') continue;
      announcements++;
      const passesInMs = after.patch?.passesInMs ?? null;
      if (passesInMs === null) continue;
      withPatch.push(announcements);
      expect(after.announced!.waysOut).toHaveLength(2);
      expect(Math.abs(after.announced!.leftMs - passesInMs - 380)).toBeLessThan(1);
    }
    expect(withPatch.slice(0, 4)).toEqual([3, 6, 9, 12]);
  });

  it.each([
    [90, 140, ['patch']],
    [91, 100, []],
  ])(
    '%i units beside the ball leaves %i cells, at the moment it passes the line',
    (beside, cells, kinds) => {
      const patch = { x: 375 + beside, y: BALL_Y - 50, passesInMs: 100 };
      const round = { ...playing(), snow: withCells(100), patch };
      expect(step(round, 99, seeded(1)).round.snow).toEqual(round.snow);
      const passed = step(round, 100, seeded(1));
      expect(passed.round.snow.filter(Boolean)).toHaveLength(cells);
      expect(passed.happened.map(({ kind }) => kind)).toEqual(kinds);
      expect(passed.round.patch === null).toBe(kinds.length === 1);
      expect(step(passed.round, 100, seeded(1)).happened).toEqual([]);
    },
  );

  it('lies on the line of the ball when it passes', () => {
    const passed = play(7, 30_000, toTheWayOut).length;
    expect(passed).toBeGreaterThan(0);
    const random = seeded(7);
    let round = playing();
    while (!round.patch) round = step(toTheWayOut(round), FRAME_MS, random).round;
    expect(step(round, round.patch!.passesInMs! - 1e-6, random).round.patch!.y).toBeCloseTo(
      BALL_Y,
      3,
    );
  });
});

it.each([
  [10_000, 51.667],
  [90_000, 585],
  [100_000, 665],
])('after %i ms it has rolled %f metres', (ms, metres) => {
  let round = playing();
  const random = seeded(2);
  for (let played = 0; played < ms; played += 50)
    round = step(toTheWayOut(round), 50, random).round;
  expect(round.metres).toBeCloseTo(metres, 2);
});

describe('the end', () => {
  it('comes when less than a fifth is left, and counts the rest of the step', () => {
    const enough = struckBy({ ...playing(), snow: withCells(36) }, []);
    expect(enough.round.phase).toBe('playing');
    const lone = {
      ...playing(),
      snow: withCells(36).map((_, index) => index < 35 || index === 176),
    };
    const few = struckBy(lone, [overCell(176)]);
    expect(few.round).toMatchObject({ phase: 'over', overForMs: 0, announced: null, strikes: 1 });
    expect(shareLeft(few.round.snow)).toBeLessThan(0.2);
    expect(step(few.round, 30, seeded(1)).round).toEqual({ ...few.round, overForMs: 30 });
    const inOneStep = step(
      { ...lone, announced: { beams: [overCell(176)], waysOut: [], totalMs: 100, leftMs: 100 } },
      130,
      seeded(1),
    );
    expect(inOneStep.round.overForMs).toBe(30);
  });
});

function rounded(_key: string, value: unknown) {
  return typeof value === 'number' ? Number(value.toFixed(5)) + 0 : value;
}
