import { describe, expect, it } from 'vitest';
import {
  createBeach,
  FIELD,
  pick,
  thingAt,
  uncoveredThings,
  type Beach,
  type Kind,
  type Thing,
} from '../../../src/logic/low-tide/beach';

const LOWEST = () => 0;
const MIDDLE = () => 0.5;
const HIGHEST = () => 1 - Number.EPSILON;
const SEEDS = Array.from({ length: 50 }, (_, index) => index + 1);
const MOST_PICKS = 2000;

function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

function inTurn(...numbers: number[]): () => number {
  let next = 0;
  return () => numbers[next++ % numbers.length]!;
}

const apart = (...kinds: Kind[]): Thing[] =>
  kinds.map((kind, id) => ({ id, kind, x: id * 200, y: 0 }));

const jarsHolding = (...held: number[]) =>
  held.map((count, kind) => ({ kind: kind as Kind, held: count }));

const beachWith = (changes: Partial<Beach>): Beach => ({
  pile: apart(0, 1, 2, 3, 3, 3),
  jars: jarsHolding(0, 0, 0),
  pockets: [],
  filled: 0,
  picksLeft: 5,
  nextId: 100,
  ...changes,
});

const almostFull = (changes: Partial<Beach>) =>
  beachWith({ jars: jarsHolding(2, 0, 0), ...changes });

const typesOf = ({ happened }: ReturnType<typeof pick>) => happened.map(({ type }) => type);

it('a finger hits the topmost thing within 62 units', () => {
  const [under, over] = apart(0, 1) as [Thing, Thing];
  const beach = beachWith({ pile: [under, { ...over, x: 50 }] });
  const idAt = (x: number) => thingAt(beach, { x, y: 0 })?.id;
  expect([-62.1, -62, -12.1, -12, 112, 112.1].map(idAt)).toEqual([
    undefined,
    0,
    0,
    1,
    1,
    undefined,
  ]);
});

describe('covered things', () => {
  it('lie less than 96 units under a later one', () => {
    const [under, over] = apart(0, 1) as [Thing, Thing];
    const uncoveredAt = (x: number) =>
      uncoveredThings(beachWith({ pile: [under, { ...over, x }] })).map(({ id }) => id);
    expect(uncoveredAt(95.9)).toEqual([1]);
    expect(uncoveredAt(96)).toEqual([0, 1]);
  });

  it('are refused and change nothing', () => {
    const [under, over] = apart(0, 1) as [Thing, Thing];
    const beach = beachWith({ pile: [under, { ...over, x: 50 }] });
    const outcome = pick(beach, under.id, MIDDLE);
    expect(outcome.beach).toBe(beach);
    expect(outcome.happened).toEqual([{ type: 'refused', thing: under }]);
  });
});

describe('a pick', () => {
  it('goes into the jar that asks for it, also when the pockets are full', () => {
    const beach = beachWith({ pockets: [3, 3, 3, 3], picksLeft: 2 });
    const outcome = pick(beach, 1, MIDDLE);
    expect(outcome.beach).toEqual({
      ...beach,
      pile: beach.pile.filter(({ id }) => id !== 1),
      jars: jarsHolding(0, 1, 0),
      picksLeft: 1,
    });
    expect(outcome.happened).toEqual([
      { type: 'picked', thing: beach.pile[1], into: 'jar', place: 1 },
    ]);
  });

  it('goes into the last free pocket when no jar asks for it', () => {
    const beach = beachWith({ pockets: [3, 3, 3] });
    const outcome = pick(beach, 3, MIDDLE);
    expect(outcome.beach.pockets).toEqual([3, 3, 3, 3]);
    expect(outcome.beach.jars).toEqual(beach.jars);
    expect(outcome.beach.picksLeft).toBe(4);
    expect(outcome.happened).toEqual([
      { type: 'picked', thing: beach.pile[3], into: 'pocket', place: 3 },
    ]);
  });

  it('is lost without a jar or a free pocket, and brings no wave', () => {
    const beach = beachWith({ pockets: [3, 3, 3, 3], picksLeft: 1 });
    const outcome = pick(beach, 3, MIDDLE);
    expect(outcome.beach).toBe(beach);
    expect(outcome.happened).toEqual([{ type: 'lost', thing: beach.pile[3] }]);
  });

  it('of a thing that is gone does nothing', () => {
    const beach = beachWith({});
    expect(pick(beach, 77, MIDDLE)).toEqual({ beach, happened: [] });
  });
});

describe('a full jar', () => {
  it('is counted and asks for the kind that is neither its own nor another jar’s', () => {
    for (const random of [LOWEST, MIDDLE, HIGHEST]) {
      const { beach, happened } = pick(almostFull({ pile: apart(0, 0, 0, 0, 3) }), 0, random);
      expect(beach.filled).toBe(1);
      expect(beach.jars[0]).toEqual({ kind: 3, held: 0 });
      expect(happened[1]).toEqual({ type: 'jarFull', jar: 0, kind: 0, next: 3 });
    }
  });

  it('gives way to a jar that takes its things from the pockets', () => {
    const { beach, happened } = pick(almostFull({ filled: 3, pockets: [3, 4, 3] }), 0, LOWEST);
    expect(beach.jars[0]).toEqual({ kind: 3, held: 2 });
    expect(beach.pockets).toEqual([4]);
    expect(happened.slice(2)).toEqual([
      { type: 'fromPocket', pocket: 0, jar: 0, kind: 3 },
      { type: 'fromPocket', pocket: 1, jar: 0, kind: 3 },
    ]);
  });

  it('is followed by a second one when the pockets fill the new jar, and the fourth stays', () => {
    const outcome = pick(almostFull({ pockets: [3, 3, 3, 3] }), 0, LOWEST);
    expect(outcome.beach.filled).toBe(2);
    expect(outcome.beach.pockets).toEqual([3]);
    expect(outcome.beach.jars[0]).toEqual({ kind: 0, held: 0 });
    expect(typesOf(outcome).join(' ')).toBe(
      'picked jarFull fromPocket fromPocket fromPocket jarFull',
    );
  });

  it('draws among the kinds that pile and pockets hold three of', () => {
    const beach = almostFull({ filled: 6, pile: apart(0, 3, 4, 4, 5, 5, 5), pockets: [4] });
    expect(pick(beach, 0, LOWEST).beach.jars[0]?.kind).toBe(4);
    expect(pick(beach, 0, HIGHEST).beach.jars[0]?.kind).toBe(5);
  });

  it('asks for what there is most of when no kind has three, on a tie the earlier', () => {
    const beach = almostFull({ filled: 6, pile: apart(0, 3, 5, 5, 4, 4) });
    expect(pick(beach, 0, HIGHEST).beach.jars[0]?.kind).toBe(4);
  });

  it('may ask for a kind that this very jar brought into play', () => {
    const beach = almostFull({ filled: 2, pile: apart(0, 4, 4, 4) });
    expect(pick(beach, 0, LOWEST).beach.jars[0]?.kind).toBe(4);
  });
});

describe('a wave', () => {
  it('lays seven new things on top after the last pick, and counts anew', () => {
    const before = beachWith({ picksLeft: 1 });
    const { beach, happened } = pick(before, 0, seeded(1));
    const washedUp = beach.pile.slice(5);
    expect(beach.pile.slice(0, 5)).toEqual(before.pile.slice(1));
    expect(washedUp.map(({ id }) => id)).toEqual([100, 101, 102, 103, 104, 105, 106]);
    expect(beach.nextId).toBe(107);
    expect(beach.picksLeft).toBe(7);
    expect(happened[1]).toEqual({ type: 'wave', things: washedUp });
  });

  it('comes early to an empty beach, and counts anew', () => {
    const { beach } = pick(beachWith({ pile: apart(0), picksLeft: 6 }), 0, MIDDLE);
    expect(beach.pile).toHaveLength(7);
    expect(beach.picksLeft).toBe(7);
  });

  it('never makes the pile larger than 44', () => {
    const pile = apart(...Array.from({ length: 40 }, () => 0 as const));
    const { beach } = pick(beachWith({ pile, picksLeft: 1 }), 0, MIDDLE);
    expect(beach.pile).toHaveLength(44);
    expect(beach.nextId).toBe(105);
  });

  it('follows the number of jars filled by the pick that brought it', () => {
    const { beach } = pick(almostFull({ filled: 11, picksLeft: 1 }), 0, HIGHEST);
    expect(beach.picksLeft).toBe(4);
    expect(beach.pile.at(-1)?.kind).toBe(7);
  });

  it('drops a thing at the less crowded of two places, on a tie at the first', () => {
    const { beach } = pick(beachWith({ pile: apart(0) }), 0, inTurn(0, 0, 0, 0.9, 0.9));
    const far = 0.9 * FIELD.width;
    expect(beach.pile.map(({ x }) => x)).toEqual([0, far, 0, far, 0, far, 0]);
  });
});

describe('a new beach', () => {
  it('has 26 things of four kinds in the field, and three empty jars of different kinds', () => {
    for (const random of [LOWEST, MIDDLE, HIGHEST, ...SEEDS.map(seeded)]) {
      const { pile, jars, ...rest } = createBeach(random);
      expect(rest).toEqual({ pockets: [], filled: 0, picksLeft: 7, nextId: 26 });
      expect(pile.map(({ id }) => id)).toEqual(Array.from({ length: 26 }, (_, id) => id));
      expect(pile.every(({ kind }) => kind < 4)).toBe(true);
      expect(pile.every(({ x, y }) => x >= 0 && x <= 476 && y >= 0 && y <= 356)).toBe(true);
      expect(new Set(jars.map(({ kind }) => kind)).size).toBe(3);
      expect(jars.every(({ held }) => held === 0)).toBe(true);
    }
  });
});

describe('whole rounds', () => {
  type Choose = (beach: Beach, random: () => number) => Thing;

  const anyOf = (things: readonly Thing[], random: () => number) =>
    things[Math.floor(random() * things.length)]!;

  const careless: Choose = (beach, random) => anyOf(uncoveredThings(beach), random);

  const careful: Choose = (beach, random) => {
    const free = uncoveredThings(beach);
    const wanted = free.filter(({ kind }) => beach.jars.some((jar) => jar.kind === kind));
    return anyOf(wanted.length > 0 ? wanted : free, random);
  };

  function jarsFilled(choose: Choose, random: () => number): number {
    let beach = createBeach(random);
    for (let picks = 0; picks < MOST_PICKS; picks++) {
      const outcome = pick(beach, choose(beach, random).id, random);
      if (outcome.happened[0]?.type === 'lost') return beach.filled;
      beach = outcome.beach;
    }
    throw new Error(`still going after ${MOST_PICKS} picks`);
  }

  const middleCase = (choose: Choose) =>
    SEEDS.map((seed) => jarsFilled(choose, seeded(seed))).sort((a, b) => a - b)[25]!;

  it('end, and fill more jars when wanted things are taken first', () => {
    expect(middleCase(careful)).toBeGreaterThan(middleCase(careless));
  });

  it('end also when every random number is the same', () => {
    for (const random of [LOWEST, MIDDLE, HIGHEST]) {
      expect(jarsFilled(careful, random)).toBeGreaterThan(0);
    }
  });
});
