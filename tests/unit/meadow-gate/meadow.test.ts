import { describe, expect, it } from 'vitest';
import {
  nextRow,
  sendBee,
  type Bee,
  type Kind,
  type Meadow,
  type Sent,
} from '../../../src/logic/meadow-gate/meadow';

const FILLER: Kind = 6;
const ROW: readonly Kind[] = [5, 5, 5, 5, 5, 5, 5, 5];

const bee = (id: number, kind: Kind, wants: number): Bee => ({ id, kind, wants });

function meadowOf(fronts: readonly (readonly Kind[])[], changes: Partial<Meadow> = {}): Meadow {
  const columns = Array.from({ length: 8 }, (_, index) => [
    ...(fronts[index] ?? []),
    ...Array<Kind>(4).fill(FILLER),
  ]);
  return { columns, waiting: [], rowsAhead: [ROW], beesToRow: 2, home: 0, lost: null, ...changes };
}

const story = ({ happened }: Sent) =>
  happened.map((event) => {
    if (event.what === 'row') return 'row';
    const where = event.what === 'took' ? ` from ${event.column}` : '';
    return `${event.bee.id} ${event.what}${where}`;
  });

describe('a bee that is sent', () => {
  it('takes only what it wants, from the left, and flies home', () => {
    const sent = sendBee(meadowOf([[1], [0], [0], [0], [0]]), bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 took from 1', '9 took from 2', '9 took from 3', '9 home']);
    expect(sent.meadow).toMatchObject({ home: 1, waiting: [], beesToRow: 1, lost: null });
    expect(sent.meadow.columns.map(([open]) => open)).toEqual([1, 6, 6, 6, 0, 6, 6, 6]);
  });

  it('takes the flower that opens behind the one before, but none behind another kind', () => {
    const sent = sendBee(
      meadowOf([
        [0, 0, 1, 0],
        [2, 0],
      ]),
      bee(9, 0, 3),
    );
    expect(story(sent)).toEqual(['9 took from 0', '9 took from 0', '9 waits']);
    expect(sent.meadow.waiting).toEqual([bee(9, 0, 1)]);
    expect(sent.meadow.columns[0]).toEqual([1, 0, 6, 6, 6, 6]);
    expect(sent.meadow.columns[1]).toEqual([2, 0, 6, 6, 6, 6]);
  });

  it('waits with its whole wish when none is open, also beside an empty column', () => {
    const before = meadowOf([]);
    const columns = [[], ...before.columns.slice(1)];
    const sent = sendBee({ ...before, columns }, bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 waits']);
    expect(sent.meadow).toMatchObject({ columns, waiting: [bee(9, 0, 3)], home: 0 });
  });

  it('leaves the meadow it was sent into as it was', () => {
    const before = meadowOf([[0], [0]], { waiting: [bee(1, 1, 2)], beesToRow: 1 });
    const copy = structuredClone(before);
    sendBee(before, bee(9, 0, 5));
    expect(before).toEqual(copy);
  });
});

describe('waiting bees', () => {
  it('serve the one that waits longest first when two want the same kind', () => {
    const waiting = [bee(1, 0, 1), bee(2, 0, 2)];
    const sent = sendBee(meadowOf([[3, 0, 0]], { waiting }), bee(9, 3, 1));
    expect(story(sent)).toEqual([
      '9 took from 0',
      '9 home',
      '1 took from 0',
      '1 home',
      '2 took from 0',
    ]);
    expect(sent.meadow.waiting).toEqual([bee(2, 0, 1)]);
  });

  it('open flowers for each other and for the bee just sent', () => {
    const waiting = [bee(1, 1, 1), bee(2, 2, 1)];
    const sent = sendBee(meadowOf([[0, 2, 1, 0]], { waiting }), bee(9, 0, 2));
    expect(story(sent)).toEqual([
      '9 took from 0',
      '2 took from 0',
      '2 home',
      '1 took from 0',
      '1 home',
      '9 took from 0',
      '9 home',
    ]);
    expect(sent.meadow).toMatchObject({ home: 3, waiting: [] });
  });
});

describe('the places', () => {
  const full = [bee(1, 1, 2), bee(2, 2, 2), bee(3, 3, 1)];

  it('hold three bees', () => {
    const sent = sendBee(meadowOf([], { waiting: full.slice(0, 2) }), bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 waits']);
    expect(sent.meadow.lost).toBeNull();
  });

  it('have no room for a fourth, which is lost after what it took, before any row', () => {
    const before = meadowOf([[0]], { waiting: full, beesToRow: 1 });
    const sent = sendBee(before, bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 took from 0', '9 lost']);
    expect(sent.meadow).toMatchObject({ lost: bee(9, 0, 2), waiting: full, rowsAhead: [ROW] });
  });

  it('take a fourth when a flower that opens in time sends another home', () => {
    const sent = sendBee(meadowOf([[0, 3]], { waiting: full }), bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 took from 0', '3 took from 0', '3 home', '9 waits']);
    expect(sent.meadow.lost).toBeNull();
    expect(sent.meadow.waiting.map(({ id }) => id)).toEqual([1, 2, 9]);
  });
});

describe('a row', () => {
  it('comes after every second bee, and is the one that was shown', () => {
    const first = sendBee(meadowOf([]), bee(8, 0, 3));
    expect(first.meadow.beesToRow).toBe(1);
    const shown = nextRow(first.meadow);
    const second = sendBee(first.meadow, bee(9, 1, 3));
    expect(second.happened.at(-1)).toEqual({ what: 'row', flowers: shown });
    expect(second.meadow).toMatchObject({ beesToRow: 2, rowsAhead: [] });
    expect(second.meadow.columns.every((column) => column.at(-1) === 5)).toBe(true);
  });

  it('fills an empty column, leaves a full one alone and drops its flower', () => {
    const before = meadowOf(
      [
        [1, 1, 1, 1],
        [1, 1, 1],
      ],
      { beesToRow: 1 },
    );
    const columns = before.columns.map((column, index) => (index === 2 ? [] : column));
    const sent = sendBee({ ...before, columns }, bee(9, 0, 3));
    expect(sent.happened.at(-1)).toEqual({ what: 'row', flowers: [null, 5, 5, 5, 5, 5, 5, 5] });
    expect(sent.meadow.columns.map(({ length }) => length)).toEqual([8, 8, 1, 5, 5, 5, 5, 5]);
  });

  it.each([
    [24, 1, []],
    [23, 2, ['row']],
  ])('with %i flowers left after the first bee leaves %i bees to the next', (left, to, rows) => {
    const columns = Array.from({ length: 8 }, (_, index) =>
      Array<Kind>(index === 0 ? left - 21 : 3).fill(FILLER),
    );
    const sent = sendBee({ ...meadowOf([]), columns }, bee(9, 0, 3));
    expect(story(sent)).toEqual(['9 waits', ...rows]);
    expect(sent.meadow.beesToRow).toBe(to);
  });

  it('feeds the bees that wait, and lets them fly home', () => {
    const before = meadowOf([], { waiting: [bee(1, 5, 1)], beesToRow: 1 });
    const columns = before.columns.map((column, index) => (index < 2 ? [] : column));
    const sent = sendBee({ ...before, columns }, bee(9, 5, 3));
    expect(story(sent)).toEqual(['9 waits', 'row', '1 took from 0', '1 home', '9 took from 1']);
    expect(sent.meadow).toMatchObject({ home: 1, waiting: [bee(9, 5, 2)] });
  });
});
