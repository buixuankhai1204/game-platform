import { describe, expect, it } from 'vitest';
import {
  dealBee,
  goodOrders,
  plantMeadow,
  withRowsAhead,
} from '../../../src/logic/meadow-gate/dealing';
import { sendBee, type Bee, type Kind, type Meadow } from '../../../src/logic/meadow-gate/meadow';

const SEEDS = Array.from({ length: 50 }, (_, seed) => seed);

type Random = () => number;
type Player = (meadow: Meadow, offers: readonly Bee[], random: Random) => Bee;

interface Table {
  readonly meadow: Meadow;
  readonly offers: readonly Bee[];
}

function seeded(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const without = (offers: readonly Bee[], sent: Bee) => offers.filter((bee) => bee !== sent);

const careful: Player = (meadow, offers) => {
  const wise = offers.find((bee) => {
    const after = sendBee(meadow, bee).meadow;
    return !after.lost && goodOrders(after, without(offers, bee)) > 0;
  });
  if (!wise) throw new Error('no good order is left');
  return wise;
};

const careless: Player = (_, offers, random) => {
  const bee = offers[Math.floor(random() * offers.length)];
  if (!bee) throw new Error('no bee is offered');
  return bee;
};

function start(random: Random): Table {
  const meadow = plantMeadow(random);
  const offers: Bee[] = [];
  for (let id = 0; id < 3; id++) offers.push(dealBee(meadow, offers, id, random));
  return { meadow, offers };
}

function play(random: Random, player: Player, mostBees: number) {
  let { meadow, offers } = start(random);
  let sent = 0;
  while (sent < mostBees && !meadow.lost) {
    const bee = player(meadow, offers, random);
    meadow = sendBee(meadow, bee).meadow;
    sent += 1;
    if (meadow.lost) break;
    meadow = withRowsAhead(meadow, random);
    const others = without(offers, bee);
    offers = [...others, dealBee(meadow, others, sent + 2, random)];
  }
  return { meadow, offers, sent };
}

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

describe('the meadow at the start', () => {
  it('has 8 columns of 6 flowers of 4 kinds, and three rows of 8 ahead', () => {
    const { columns, rowsAhead } = plantMeadow(seeded(1));
    expect(columns.map(({ length }) => length)).toEqual(Array(8).fill(6));
    expect(rowsAhead.map(({ length }) => length)).toEqual([8, 8, 8]);
    expect(new Set([...columns, ...rowsAhead].flat())).toEqual(new Set([0, 1, 2, 3]));
  });

  it('keeps the rows already drawn and draws the missing ones with the kinds of now', () => {
    const meadow = plantMeadow(seeded(1));
    const shown = meadow.rowsAhead.slice(1);
    const later = withRowsAhead({ ...meadow, rowsAhead: shown, home: 15 }, () => 0.999);
    expect(later.rowsAhead).toEqual([...shown, Array(8).fill(6)]);
  });
});

describe('the deal', () => {
  const bee = (id: number, kind: Kind, wants: number): Bee => ({ id, kind, wants });
  const columns: Kind[][] = Array.from({ length: 8 }, (_, index) => [
    index < 2 ? 1 : 0,
    ...Array<Kind>(5).fill(0),
  ]);
  const crowded: Meadow = {
    ...plantMeadow(seeded(1)),
    columns,
    waiting: [bee(1, 2, 5), bee(2, 3, 5), bee(3, 4, 5)],
  };

  it('counts the orders in which no bee is lost', () => {
    const roomForOne = { ...crowded, waiting: crowded.waiting.slice(1) };
    expect(goodOrders(crowded, [bee(4, 1, 2), bee(5, 0, 3)])).toBe(2);
    expect(goodOrders(crowded, [bee(4, 1, 3), bee(5, 0, 3)])).toBe(0);
    expect(goodOrders(roomForOne, [bee(4, 5, 3), bee(5, 6, 3)])).toBe(0);
    expect(goodOrders(roomForOne, [bee(4, 1, 3), bee(5, 0, 3)])).toBe(2);
  });

  it('offers a bee that is full at once when no drawn bee can be sent', () => {
    const onlyOneKindOpen = () => 0.999;
    const dealt = dealBee(crowded, [], 9, onlyOneKindOpen);
    expect(dealt).toEqual(bee(9, 0, 5));
  });

  it('does not count on the next row for a bee that has to be full at once', () => {
    const saved: Meadow = {
      ...crowded,
      columns: [[1, 2, 5], []],
      waiting: [bee(1, 2, 1), bee(2, 3, 5), bee(3, 4, 5)],
      rowsAhead: [[1, 1]],
    };
    expect(dealBee(saved, [], 9, () => 0.999)).toEqual(bee(9, 1, 1));
  });

  it('offers the first of several bees that are equally hard', () => {
    const meadow = plantMeadow(seeded(1));
    const first = dealBee(meadow, [], 9, seeded(2), 1);
    expect(dealBee(meadow, [], 9, seeded(2), 6)).toEqual(first);
  });

  it('offers the last bee drawn when the others cannot be sent any more', () => {
    const stuck = [bee(4, 5, 3), bee(5, 6, 3)];
    const random = seeded(3);
    const drawn = Array.from({ length: 48 }, random).slice(-2);
    const expected = bee(9, drawn[0]! < 0.5 ? 0 : 1, 3 + Math.floor(drawn[1]! * 3));
    expect(dealBee(crowded, stuck, 9, seeded(3))).toEqual(expected);
  });

  it.each([0, 0.5, 1 - Number.EPSILON, 1, NaN])('ends when every random number is %d', (value) => {
    const { meadow, offers } = play(() => value, careful, 30);
    expect(meadow.lost).toBeNull();
    expect(offers).toHaveLength(3);
  });

  it('always leaves a way on for a player who looks for it', () => {
    for (const seed of SEEDS) {
      const { meadow, offers, sent } = play(seeded(seed), careful, 100);
      expect([meadow.lost, offers.length, sent]).toEqual([null, 3, 100]);
    }
  });

  it('is harder the more bees it chooses from', () => {
    const orders = SEEDS.map((seed) => {
      const { meadow, offers } = play(seeded(seed), careful, 20);
      const others = offers.slice(0, 2);
      const ordersWhenKept = (kept: number) =>
        goodOrders(meadow, [...others, dealBee(meadow, others, 99, seeded(seed + 1000), kept)]);
      const late = { ...meadow, home: 40 };
      expect(dealBee(late, others, 99, seeded(seed))).toEqual(
        dealBee(meadow, others, 99, seeded(seed), 6),
      );
      return { one: ordersWhenKept(1), six: ordersWhenKept(6) };
    });
    expect(orders.every(({ one, six }) => six > 0 && six <= one)).toBe(true);
    expect(mean(orders.map(({ six }) => six))).toBeLessThan(mean(orders.map(({ one }) => one)));
  });

  it('lets a player who sends at random last 8 to 20 bees in the middle case', () => {
    const lasted = SEEDS.map((seed) => play(seeded(seed), careless, 200).sent);
    const middle = lasted.sort((a, b) => a - b)[SEEDS.length / 2];
    expect(middle).toBeGreaterThanOrEqual(8);
    expect(middle).toBeLessThanOrEqual(20);
  });
});
