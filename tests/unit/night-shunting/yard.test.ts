import { describe, expect, it } from 'vitest';
import {
  choose,
  createYard,
  PLACES,
  SIDINGS,
  wagonsThatFit,
  type Colour,
  type Siding,
  type Turn,
  type Yard,
} from '../../../src/logic/night-shunting/yard';

const COLOURS: readonly Colour[] = [0, 1, 2, 3, 4, 5];
const FULL: Siding = [0, 1, 0, 1, 2];
const lowest = () => 0;
const highest = () => 1;

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function yardOf(sidings: readonly Siding[], changes: Partial<Yard> = {}): Yard {
  const next = { siding: 4, colour: 2, movesLeft: 3 } as const;
  return { sidings, chosen: 0, next, trains: 0, ...changes };
}

const whatHappened = ({ happened }: Turn) => happened.map(({ happening }) => happening);

function isOver(turn: Turn): boolean {
  return whatHappened(turn).some(({ kind }) => kind === 'full');
}

describe('the first yard', () => {
  const randoms = [lowest, highest, ...Array.from({ length: 20 }, (_, seed) => seeded(seed))];

  it.each(randoms)('is mixed and leaves the last siding empty', (random) => {
    const yard = createYard(random);
    expect(yard.sidings).toHaveLength(SIDINGS);
    expect(yard.sidings.flat()).toHaveLength(8);
    expect(yard.sidings[4]).toEqual([]);
    for (const siding of yard.sidings) {
      expect(siding.length).toBeLessThanOrEqual(3);
      expect(siding.every((colour, place) => colour < 3 && colour !== siding[place + 1])).toBe(
        true,
      );
    }
    expect(yard).toMatchObject({ chosen: null, trains: 0, next: { movesLeft: 3 } });
  });
});

describe('choosing', () => {
  const yard = yardOf([[1], [0], [], [], []], { chosen: null });

  it('takes a siding with wagons and not an empty one', () => {
    expect(choose(yard, 1, lowest)).toEqual({ yard: { ...yard, chosen: 1 }, happened: [] });
    expect(choose(yard, 2, lowest)).toEqual({ yard, happened: [] });
  });

  it('sets the group down when the same siding is chosen again', () => {
    const again = choose({ ...yard, chosen: 1 }, 1, lowest);
    expect(again).toEqual({ yard, happened: [] });
  });
});

describe('a move', () => {
  it.each<[string, Siding, Siding, Siding, Siding, number]>([
    ['the whole group onto an empty siding', [0, 1, 1], [], [0], [1, 1], 2],
    ['the whole group onto its colour', [0, 1, 1], [2, 1], [0], [2, 1, 1, 1], 2],
    ['as many wagons as fit', [0, 1, 1], [0, 2, 0, 1], [0, 1], [0, 2, 0, 1, 1], 1],
  ])('takes %s', (_, from, to, fromAfter, toAfter, count) => {
    const turn = choose(yardOf([from, to, [], [], []]), 1, lowest);
    expect(turn.yard.sidings.slice(0, 2)).toEqual([fromAfter, toAfter]);
    expect(turn.yard).toMatchObject({ chosen: null, trains: 0, next: { movesLeft: 2 } });
    expect(whatHappened(turn)).toEqual([{ kind: 'moved', from: 0, to: 1, count }]);
  });

  it.each<[string, Siding]>([
    ['ends in another colour', [1, 2]],
    ['is full, though it ends in the same colour', [0, 2, 0, 2, 1]],
  ])('is refused by a siding that %s, which is chosen instead', (_, target) => {
    const yard = yardOf([[0, 1], target, [], [], []]);
    const turn = choose(yard, 1, lowest);
    expect(turn.yard).toEqual({ ...yard, chosen: 1 });
    expect(whatHappened(turn)).toEqual([{ kind: 'refused', siding: 1 }]);
  });

  it('sends off the four at the open end and leaves the wagons behind them', () => {
    const turn = choose(yardOf([[1, 1], [0, 1, 1], [], [], []]), 1, lowest);
    expect(turn.yard.sidings).toEqual([[], [0], [], [], []]);
    expect(turn.yard.trains).toBe(1);
    expect(whatHappened(turn)).toEqual([
      { kind: 'moved', from: 0, to: 1, count: 2 },
      { kind: 'trainLeft', siding: 1, colour: 1 },
    ]);
  });

  it('leaves the fifth of one colour behind', () => {
    const turn = choose(yardOf([[1, 1, 1], [1, 1], [], [], []]), 1, lowest);
    expect(turn.yard.sidings[1]).toEqual([1]);
    expect(turn.yard.trains).toBe(1);
  });
});

describe('an arrival', () => {
  it('comes after the last announced move and announces the next one', () => {
    const next = { siding: 4, colour: 2, movesLeft: 1 } as const;
    const turn = choose(yardOf([[1], [], [], FULL, []], { next }), 1, highest);
    expect(turn.yard.sidings).toEqual([[], [1], [], FULL, [2]]);
    expect(turn.yard.next).toEqual({ siding: 4, colour: 2, movesLeft: 3 });
    expect(whatHappened(turn)).toEqual([
      { kind: 'moved', from: 0, to: 1, count: 1 },
      { kind: 'arrived', siding: 4, colour: 2 },
      { kind: 'announced', siding: 4, colour: 2 },
    ]);
  });

  it('completes a train, by which the next announcement is already harder', () => {
    const next = { siding: 4, colour: 2, movesLeft: 1 } as const;
    const yard = yardOf([[1], [], [], [], [0, 2, 2, 2]], { next, trains: 2 });
    const turn = choose(yard, 1, highest);
    expect(turn.yard.sidings[4]).toEqual([0]);
    expect(turn.yard).toMatchObject({ trains: 3, next: { colour: 3, movesLeft: 2 } });
    expect(whatHappened(turn).map(({ kind }) => kind)).toEqual([
      'moved',
      'arrived',
      'trainLeft',
      'announced',
    ]);
  });

  it('ends the round at a full siding and changes nothing there', () => {
    const next = { siding: 3, colour: 2, movesLeft: 1 } as const;
    const turn = choose(yardOf([[1], [], [], FULL, []], { next }), 1, lowest);
    expect(turn.yard.sidings).toEqual([[], [1], [], FULL, []]);
    expect(whatHappened(turn).at(-1)).toEqual({ kind: 'full', siding: 3 });
  });

  it.each<[string, Siding]>([
    ['of another colour', [0, 1, 0, 0, 0]],
    ['with only two of its colour at the end', [2, 2, 1, 2, 2]],
  ])('ends the round at a full siding %s', (_, full) => {
    const next = { siding: 3, colour: 2, movesLeft: 1 } as const;
    const turn = choose(yardOf([[1], [], [], full, []], { next }), 1, lowest);
    expect(turn.yard).toMatchObject({ trains: 0, next: { siding: 3, colour: 2 } });
    expect(turn.yard.sidings[3]).toEqual(full);
    expect(whatHappened(turn).slice(1)).toEqual([{ kind: 'full', siding: 3 }]);
  });

  it('completes a train at a full siding too, and the round goes on', () => {
    const next = { siding: 3, colour: 2, movesLeft: 1 } as const;
    const yard = yardOf([[1], [], [], [0, 1, 2, 2, 2], []], { next, trains: 2 });
    const turn = choose(yard, 1, highest);
    expect(turn.yard.sidings).toEqual([[], [1], [], [0, 1], []]);
    expect(turn.yard).toMatchObject({ trains: 3, next: { siding: 4, colour: 3, movesLeft: 2 } });
    expect(whatHappened(turn)).toEqual([
      { kind: 'moved', from: 0, to: 1, count: 1 },
      { kind: 'arrived', siding: 3, colour: 2 },
      { kind: 'trainLeft', siding: 3, colour: 2 },
      { kind: 'announced', siding: 4, colour: 3 },
    ]);
  });

  it('follows at once, one after the other, until a move is possible', () => {
    const next = { siding: 4, colour: 1, movesLeft: 3 } as const;
    const turn = choose(yardOf([[0, 2], [0, 1, 0, 2], FULL, FULL, [1]], { next }), 1, lowest);
    expect(turn.yard.sidings).toEqual([[], [0, 1, 0, 2, 2], FULL, FULL, [1, 1]]);
    const arrived = { kind: 'arrived', siding: 0, colour: 0 };
    const announced = { kind: 'announced', siding: 0, colour: 0 };
    expect(whatHappened(turn)).toEqual([
      { kind: 'moved', from: 0, to: 1, count: 1 },
      { kind: 'arrived', siding: 4, colour: 1 },
      announced,
      ...[arrived, announced, arrived, announced, arrived],
      { kind: 'trainLeft', siding: 0, colour: 0 },
      announced,
    ]);
  });

  it('ends the round even when chance only ever brings one colour', () => {
    const next = { siding: 0, colour: 0, movesLeft: 3 } as const;
    const turn = choose(yardOf([[1, 2], [0, 1, 0, 2], FULL, FULL, FULL], { next }), 1, lowest);
    expect(turn.yard.trains).toBeGreaterThan(1);
    expect(isOver(turn)).toBe(true);
  });

  it('announces the first siding and ends the round when every siding is full', () => {
    const next = { siding: 3, colour: 1, movesLeft: 3 } as const;
    const yard = yardOf([FULL, [0, 1, 0, 2], FULL, [0, 1, 0, 2], FULL], { next, chosen: 3 });
    const turn = choose(yard, 1, lowest);
    expect(turn.yard.sidings.every((siding) => siding.length === PLACES)).toBe(true);
    expect(whatHappened(turn).slice(1)).toEqual([
      { kind: 'arrived', siding: 3, colour: 1 },
      { kind: 'announced', siding: 3, colour: 0 },
      { kind: 'arrived', siding: 3, colour: 0 },
      { kind: 'announced', siding: 0, colour: 0 },
      { kind: 'full', siding: 0 },
    ]);
  });

  it('goes on when all sidings are full and it completes a train in the first', () => {
    const next = { siding: 3, colour: 1, movesLeft: 3 } as const;
    const sidings: Siding[] = [[0, 1, 0, 0, 0], [0, 1, 0, 2], FULL, [1, 2, 1, 2], FULL];
    const turn = choose(yardOf(sidings, { next, chosen: 3 }), 1, lowest);
    expect(turn.yard.sidings).toEqual([[0, 1, 0], [0, 1, 0, 2, 2], FULL, [1, 2, 1, 1, 0], FULL]);
    expect(turn.yard.trains).toBe(1);
    const arrived = { kind: 'arrived', siding: 0, colour: 0 };
    const announced = { kind: 'announced', siding: 0, colour: 0 };
    expect(whatHappened(turn).slice(1)).toEqual([
      { kind: 'arrived', siding: 3, colour: 1 },
      { kind: 'announced', siding: 3, colour: 0 },
      { kind: 'arrived', siding: 3, colour: 0 },
      announced,
      ...[arrived, { kind: 'trainLeft', siding: 0, colour: 0 }, announced],
      ...[arrived, announced],
    ]);
  });

  it('ends the round even when every fifth wagon is saved by a train from a full siding', () => {
    const next = { siding: 0, colour: 0, movesLeft: 3 } as const;
    const yard = yardOf([[2, 1, 2], [0, 1, 0, 2], FULL, FULL, FULL], { next });
    const turn = choose(yard, 1, lowest);
    const kinds = whatHappened(turn).map(({ kind }) => kind);
    const arrivals = kinds.filter((kind) => kind === 'arrived').length;
    expect(turn.yard.trains).toBeGreaterThan(1);
    expect(kinds.at(-1)).toBe('full');
    expect(arrivals).toBeGreaterThanOrEqual(100);
    expect(arrivals).toBeLessThanOrEqual(100 + SIDINGS * PLACES);
  });
});

describe('whole rounds', () => {
  type Player = (yard: Yard, moves: readonly Move[], random: () => number) => Move;
  type Move = readonly [from: number, to: number];
  const SEEDS = 50;
  const MOST_TURNS = 2000;

  const atRandom: Player = (_, moves, random) => moves[Math.floor(random() * moves.length)] as Move;

  const withCare: Player = (yard, moves) => {
    const untidiness = ([from, to]: Move) => {
      const quietly = { ...yard, chosen: from, next: { ...yard.next, movesLeft: 99 } };
      const { sidings } = choose(quietly, to, lowest).yard;
      const changes = sidings.flatMap((siding) =>
        siding.filter((colour, place) => place > 0 && colour !== siding[place - 1]),
      ).length;
      return changes + (sidings[yard.next.siding]?.length === PLACES ? 10 : 0);
    };
    return moves.reduce((best, move) => (untidiness(move) < untidiness(best) ? move : best));
  };

  function movesIn(yard: Yard): Move[] {
    const indexes = [...yard.sidings.keys()];
    return indexes
      .flatMap((from) => indexes.map((to) => [from, to] as const))
      .filter(([from, to]) => wagonsThatFit(yard, from, to) > 0);
  }

  function play(
    seed: number,
    player: Player,
    check: (before: Yard, turn: Turn) => void = () => {},
  ) {
    const random = seeded(seed);
    let yard = createYard(random);
    for (let turns = 1; turns <= MOST_TURNS; turns += 1) {
      const [from, to] = player(yard, movesIn(yard), random);
      const turn = choose({ ...yard, chosen: from }, to, random);
      check(yard, turn);
      yard = turn.yard;
      if (isOver(turn)) return yard.trains;
    }
    throw new Error(`seed ${seed} goes on after ${MOST_TURNS} moves`);
  }

  function wagonsByColour(yard: Yard): number[] {
    return COLOURS.map((colour) => yard.sidings.flat().filter((each) => each === colour).length);
  }

  it('lose and make no wagon', () => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      play(seed, atRandom, (before, turn) => {
        const expected = wagonsByColour(before);
        for (const happening of whatHappened(turn)) {
          if (happening.kind === 'arrived') expected[happening.colour]! += 1;
          if (happening.kind === 'trainLeft') expected[happening.colour]! -= 4;
        }
        expect(wagonsByColour(turn.yard)).toEqual(expected);
      });
    }
  });

  it('end, and reward care over chance', () => {
    const middleOf = (player: Player) =>
      Array.from({ length: SEEDS }, (_, seed) => play(seed, player)).sort((a, b) => a - b)[
        SEEDS / 2
      ];
    expect(middleOf(withCare)).toBeGreaterThan(middleOf(atRandom)!);
  });
});
