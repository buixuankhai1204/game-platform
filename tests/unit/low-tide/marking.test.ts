import { describe, expect, it } from 'vitest';
import {
  createBeach,
  uncoveredThings,
  type Beach,
  type Point,
} from '../../../src/logic/low-tide/beach';
import {
  createMark,
  hideMark,
  moveMark,
  settleMark,
  showMark,
  type Direction,
} from '../../../src/logic/low-tide/marking';
import {
  act,
  createRound,
  pause,
  pickThing,
  WAVE_MS,
  type Round,
} from '../../../src/logic/low-tide/round';

const MIDDLE = () => 0.5;
const DIRECTIONS: Direction[] = ['left', 'right', 'up', 'down'];

const roundWith = (places: Point[], changes: Partial<Beach> = {}): Round => ({
  ...act(createRound(MIDDLE), MIDDLE),
  beach: {
    ...createBeach(MIDDLE),
    pile: places.map((place, id) => ({ id, kind: 0, ...place })),
    ...changes,
  },
});

const markOn = (round: Round, id: number) => ({ thing: round.beach.pile[id]!, shown: true });
const moved = (round: Round, from: number, direction: Direction) =>
  moveMark(round, markOn(round, from), direction).thing.id;

describe('the mark', () => {
  const round = roundWith([
    { x: 0, y: 0 },
    { x: 200, y: 200 },
    { x: 400, y: 0 },
  ]);

  it('starts hidden on the uncovered thing nearest to the middle of the field', () => {
    expect(createMark(round)).toEqual({ thing: round.beach.pile[1], shown: false });
    const covered = roundWith([
      { x: 238, y: 178 },
      { x: 238, y: 258 },
    ]);
    expect(createMark(covered).thing.id).toBe(1);
  });

  it('is only shown by the first arrow or Space, and moves from the next one on', () => {
    const hidden = createMark(round);
    const shown = moveMark(round, hidden, 'left');
    expect(shown).toEqual({ ...hidden, shown: true });
    expect(showMark(round, hidden)).toEqual(shown);
    expect(moveMark(round, shown, 'left').thing.id).toBe(0);
    expect(hideMark(shown)).toEqual(hidden);
  });

  it('stands still before, between and after play, and in a wave', () => {
    const others: Round[] = [
      { ...round, phase: 'ready' },
      { ...round, phase: 'over' },
      { ...round, waveMs: WAVE_MS },
      pause(round),
    ];
    for (const other of others) {
      const shown = markOn(other, 1);
      expect(moveMark(other, shown, 'left')).toBe(shown);
      const hidden = hideMark(shown);
      expect(moveMark(other, hidden, 'left')).toBe(hidden);
      expect(showMark(other, hidden)).toBe(hidden);
    }
  });

  it('goes to the nearest thing within 45 degrees of the arrow, or stays', () => {
    const around = roundWith([
      { x: 0, y: 0 },
      { x: 100, y: 101 },
      { x: 150, y: -150 },
      { x: 300, y: 0 },
    ]);
    expect(moved(around, 0, 'right')).toBe(2);
    expect(moved(around, 0, 'down')).toBe(1);
    expect(moved(around, 0, 'up')).toBe(2);
    expect(moved(around, 0, 'left')).toBe(0);
  });

  it('goes to the nearest thing on that side when none is within 45 degrees, or stays', () => {
    const aside = roundWith([
      { x: 200, y: 100 },
      { x: 170, y: 300 },
      { x: 240, y: 220 },
      { x: 330, y: 330 },
    ]);
    expect(moved(aside, 0, 'left')).toBe(1);
    expect(moved(aside, 0, 'right')).toBe(2);
    expect(moved(aside, 0, 'up')).toBe(0);
    const straightButFar = roundWith([
      { x: 0, y: 0 },
      { x: 60, y: 100 },
      { x: 400, y: 0 },
    ]);
    expect(moved(straightButFar, 0, 'right')).toBe(2);
  });

  it('goes to the lower id when two are as near, and never to a covered thing', () => {
    const pair = roundWith([
      { x: 0, y: 0 },
      { x: 120, y: 60 },
      { x: 120, y: -60 },
    ]);
    expect(moved(pair, 0, 'right')).toBe(1);
    const pile = roundWith([
      { x: 0, y: 0 },
      { x: 120, y: 0 },
      { x: 200, y: 0 },
    ]);
    expect(moved(pile, 0, 'right')).toBe(2);
  });

  it('goes to the nearest uncovered thing after a pick, and after a wave', () => {
    const row = roundWith([0, 150, 280].map((x) => ({ x, y: 0 })));
    const picked = pickThing(row, 1, MIDDLE).round;
    expect(settleMark(picked, markOn(row, 1))).toEqual({ thing: row.beach.pile[2], shown: true });

    const last = roundWith(
      [
        { x: 0, y: 0 },
        { x: 230, y: 170 },
      ],
      { picksLeft: 1 },
    );
    const wave = pickThing(last, 0, MIDDLE).round;
    const settled = settleMark(wave, markOn(last, 1));
    expect(settled.thing).toEqual(wave.beach.pile.at(-1));
    expect(settleMark(wave, settled)).toEqual(settled);
  });
});

describe('arrow keys', () => {
  const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  const reachedFrom = (start: number, steps: Map<number, number[]>) => {
    const reached = new Set([start]);
    for (const id of reached) for (const next of steps.get(id) ?? []) reached.add(next);
    return reached.size;
  };

  const SIGN = { left: -1, right: 1, up: -1, down: 1 };

  it('move the mark whenever an uncovered thing lies on that side', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const round = act(createRound(seeded(seed)), MIDDLE);
      const free = uncoveredThings(round.beach);
      for (const thing of free) {
        for (const direction of DIRECTIONS) {
          const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
          const step = (other: Point) => (other[axis] - thing[axis]) * SIGN[direction];
          const next = moveMark(round, { thing, shown: true }, direction).thing;
          expect(step(next) > 0, `seed ${seed}, ${thing.id} ${direction}`).toBe(
            free.some((other) => step(other) > 0),
          );
        }
      }
    }
  });

  it('lead from every uncovered thing to every other along 50 rounds', () => {
    let piles = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const random = seeded(seed);
      let round = act(createRound(random), random);
      while (round.phase === 'playing') {
        round = { ...round, waveMs: 0 };
        const now = round;
        const free = uncoveredThings(now.beach);
        const steps = new Map(free.map(({ id }) => [id, [] as number[]]));
        const stepsBack = new Map(free.map(({ id }) => [id, [] as number[]]));
        for (const thing of free) {
          for (const direction of DIRECTIONS) {
            const next = moveMark(now, { thing, shown: true }, direction).thing.id;
            steps.get(thing.id)!.push(next);
            stepsBack.get(next)!.push(thing.id);
          }
        }
        const start = free[0]!.id;
        const reached = [steps, stepsBack].map((ways) => reachedFrom(start, ways));
        expect(reached, `seed ${seed}, pile ${piles}`).toEqual([free.length, free.length]);
        const asked = free.find(({ kind }) => now.beach.jars.some((jar) => jar.kind === kind));
        round = pickThing(now, (asked ?? free[0]!).id, random).round;
        piles++;
      }
    }
    expect(piles).toBeGreaterThan(1000);
  });
});
