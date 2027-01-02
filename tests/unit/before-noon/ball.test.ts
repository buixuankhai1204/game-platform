import { describe, expect, it } from 'vitest';
import {
  CELLS,
  giveBack,
  isInReach,
  shareLeft,
  strike,
  wholeBall,
  type Beam,
  type Place,
  type Snow,
} from '../../../src/logic/before-noon/ball';

const BALL_X = 300;

const beam = (changes: Partial<Beam>): Beam => ({ x: BALL_X, angle: 0, halfWidth: 12, ...changes });
const cellsOf = (snow: Snow, there: boolean) => CELLS.filter((_, index) => snow[index] === there);
const lostTo = (...beams: Beam[]) => cellsOf(strike(wholeBall(), BALL_X, beams), false);
const keeping = (isKept: (cell: Place) => boolean): Snow => CELLS.map(isKept);
const far = ({ x, y }: Place) => Math.hypot(x, y);
const has = (cells: Place[], x: number, y: number) =>
  cells.some((cell) => cell.x === x && cell.y === y);

it('a whole ball has the cells whose middle is within its radius', () => {
  expect(CELLS).toHaveLength(177);
  expect(has([...CELLS], 70, 20)).toBe(true);
  expect(has([...CELLS], 70, 30)).toBe(false);
  expect(shareLeft(wholeBall())).toBe(1);
});

describe('a strike', () => {
  it('takes the cells whose middle is in a straight beam, its edge included, and no other', () => {
    expect(lostTo(beam({}))).toEqual(CELLS.filter(({ x }) => Math.abs(x) <= 10));
    expect(lostTo(beam({ halfWidth: 10 }))).toEqual(CELLS.filter(({ x }) => Math.abs(x) <= 10));
    expect(lostTo(beam({ halfWidth: 9.9 }))).toEqual(CELLS.filter(({ x }) => x === 0));
    expect(lostTo(beam({ x: BALL_X + 83 }))).toEqual([]);
  });

  it('follows a slanted beam to the right below the line and to the left above it', () => {
    const lost = lostTo(beam({ angle: Math.PI / 4, halfWidth: 7 }));
    expect(lost).toEqual(CELLS.filter(({ x, y }) => x === y));
  });

  it('takes the cells of every crossing beam at once', () => {
    const beams = [-1, 1].map((side) => beam({ angle: (side * Math.PI) / 4, halfWidth: 7 }));
    expect(lostTo(...beams)).toEqual(CELLS.filter(({ x, y }) => Math.abs(x) === Math.abs(y)));
  });

  it('brings nothing back that was lost before', () => {
    const rightHalf = keeping(({ x }) => x > 0);
    expect(cellsOf(strike(rightHalf, BALL_X, [beam({})]), true)).toEqual(
      CELLS.filter(({ x }) => x > 10),
    );
  });
});

describe('a patch', () => {
  it('leaves a whole ball whole and fills up one that lost few cells', () => {
    expect(giveBack(wholeBall())).toEqual(wholeBall());
    expect(giveBack(strike(wholeBall(), BALL_X, [beam({ halfWidth: 9 })]))).toEqual(wholeBall());
  });

  it('gives back the 40 lost cells nearest to the middle, and keeps what is there', () => {
    const before = keeping(({ x }) => x > 40);
    const after = giveBack(before);
    const back = CELLS.filter((_, index) => after[index] && !before[index]);
    expect(back).toHaveLength(40);
    expect(Math.max(...back.map(far))).toBeLessThanOrEqual(
      Math.min(...cellsOf(after, false).map(far)),
    );
    expect(before.every((isThere, index) => !isThere || after[index])).toBe(true);
  });

  it('is in reach up to 90 units to either side', () => {
    const reached = [209.9, 210, 390, 390.1].map((patchX) => isInReach(patchX, BALL_X));
    expect(reached).toEqual([false, true, true, false]);
  });
});
