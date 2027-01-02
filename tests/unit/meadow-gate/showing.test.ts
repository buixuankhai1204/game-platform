import { describe, expect, it } from 'vitest';
import { sendBee, type Bee, type Kind, type Meadow } from '../../../src/logic/meadow-gate/meadow';
import {
  advance,
  atRest,
  currentLeg,
  heardSince,
  LONGEST_SHOWING_MS,
  show,
  type Sight,
} from '../../../src/logic/meadow-gate/showing';

const bee = (id: number, kind: Kind, wants: number): Bee => ({ id, kind, wants });

const meadow: Meadow = {
  columns: [[4], [0, 1, 2], [3], [], [], [], [], []],
  waiting: [bee(1, 1, 1), bee(2, 2, 3)],
  rowsAhead: [[5, 5, 5, 2, 5, 5, 5, 5]],
  beesToRow: 1,
  home: 4,
  lost: null,
};

function shown(before: Meadow, sent: Bee, board: number) {
  const { meadow: after, happened } = sendBee(before, sent);
  return { showing: show(before, sent, board, happened, after), after };
}

const spots = ({ bees }: Sight) =>
  Object.fromEntries(bees.map(({ bee: { id, wants }, spot }) => [id, [spot.at, spot.nth, wants]]));

describe('showing what a bee did', () => {
  const { showing, after } = shown(meadow, bee(9, 0, 2), 1);

  it('goes through flowers, flights home, places and the row in their order', () => {
    expect(showing.sights.map(spots)).toEqual([
      { 1: ['place', 0, 1], 2: ['place', 1, 3], 9: ['board', 1, 2] },
      { 1: ['place', 0, 1], 2: ['place', 1, 3], 9: ['flower', 1, 1] },
      { 1: ['place', 0, 0], 2: ['place', 1, 3], 9: ['flower', 1, 1] },
      { 1: ['lifted', 0, 0], 2: ['place', 0, 3], 9: ['flower', 1, 1] },
      { 2: ['place', 0, 2], 9: ['flower', 1, 1] },
      { 2: ['place', 0, 2], 9: ['place', 1, 1] },
      { 2: ['place', 0, 2], 9: ['place', 1, 1] },
      { 2: ['place', 0, 1], 9: ['place', 1, 1] },
      { 2: ['place', 0, 1], 9: ['place', 1, 1] },
    ]);
    const flowers = showing.sights.map((sight) => sight.meadow.columns.flat().length);
    expect(flowers).toEqual([5, 4, 3, 3, 2, 2, 10, 9, 9]);
    expect(showing.sights.map((sight) => sight.meadow.home)).toEqual([4, 4, 4, 5, 5, 5, 5, 5, 5]);
  });

  it('shows the old row ahead until it has pushed in, and ends with what was decided', () => {
    const ahead = showing.sights.map((sight) => sight.meadow.rowsAhead);
    expect(ahead.slice(0, 6).every((rows) => rows === meadow.rowsAhead)).toBe(true);
    expect(ahead.slice(6).every((rows) => rows === after.rowsAhead)).toBe(true);
    expect(showing.sights.at(-2)?.meadow).toEqual(after);
    expect(showing.sights.at(-1)).toEqual(atRest(after));
  });

  it('takes at most 700 ms and the same way in long and short frames', () => {
    let short = showing;
    for (let ms = 0; ms < 300; ms++) short = advance(short, 1)!;
    const long = advance(showing, 300)!;
    expect(currentLeg(short)).toEqual(currentLeg(long));
    expect(currentLeg(long).from).toBe(showing.sights[4]);
    expect(currentLeg(long).done).toBeCloseTo(300 / (700 / 10) - 4);
    expect(advance(showing, LONGEST_SHOWING_MS - 1)).not.toBeNull();
    expect(advance(showing, LONGEST_SHOWING_MS)).toBeNull();
  });

  it('gives a row three times as long as a flower', () => {
    const during = (ms: number) => currentLeg(advance(showing, ms)!).to.event?.what;
    expect([349, 351, 559, 561].map(during)).toEqual(['waits', 'row', 'row', 'took']);
  });

  it('lets each happening be heard once, in short frames and in one long one', () => {
    const all = heardSince(showing, null);
    expect(all.map(({ what }) => what)).toEqual([
      'took',
      'took',
      'home',
      'took',
      'waits',
      'row',
      'took',
    ]);
    expect(all.map(({ nthOfBee }) => nthOfBee)).toEqual([0, 0, 1, 0, 1, 0, 1]);
    const inTurn = [];
    for (let now: typeof showing | null = showing; now;) {
      const next = advance(now, 7);
      inTurn.push(...heardSince(now, next));
      now = next;
    }
    expect(inTurn).toEqual(all);
  });

  it('leaves a bee without a place in front of the gate', () => {
    const full = { ...meadow, waiting: [bee(1, 6, 1), bee(2, 6, 3), bee(3, 6, 3)] };
    const { showing: last, after: end } = shown(full, bee(9, 5, 4), 2);
    expect(last.sights.slice(1).map((sight) => spots(sight)[9])).toEqual([
      ['front', 0, 4],
      ['front', 0, 4],
    ]);
    expect(atRest(end).bees.at(-1)).toEqual({ bee: end.lost, spot: { at: 'front', nth: 0 } });
  });
});
