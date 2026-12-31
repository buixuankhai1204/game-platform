import { describe, expect, it } from 'vitest';
import { dragged, ringAt } from '../../../src/logic/lantern-moth/dragging';

const DEGREE = Math.PI / 180;

function notchesAlong(degrees: number[]): number[] {
  let restAngle = 0;
  return degrees.slice(1).map((now, i) => {
    const turned = dragged(degrees[i]! * DEGREE, now * DEGREE, restAngle);
    restAngle = turned.restAngle;
    return turned.notches;
  });
}

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

describe('which ring is held', () => {
  it.each([
    [4, [50, 119, 120, 260, 330], [0, 0, 1, 3, 3]],
    [2, [50, 189, 190, 330], [0, 0, 1, 1]],
  ])('shares the width among %i rings', (rings, distances, held) => {
    expect(distances.map((distance) => ringAt(distance, rings))).toEqual(held);
  });

  it('is none on the moth and outside the lantern', () => {
    expect([0, 49.9, 330.1].map((distance) => ringAt(distance, 4))).toEqual([null, null, null]);
  });
});

describe('how far a ring is dragged', () => {
  it('turns by whole notches and keeps the rest for the next move', () => {
    expect(sum(notchesAlong([90, 104]))).toBe(0);
    expect(sum(notchesAlong([90, 104, 106]))).toBe(1);
    expect(sum(notchesAlong([90, 136]))).toBe(3);
    expect(sum(notchesAlong([90, 76, 74]))).toBe(-1);
  });

  it('turns by one over the top and back, not by 23', () => {
    expect(notchesAlong([345, 1, 345])).toEqual([1, -1]);
  });

  it('takes the shorter way where the angle jumps from half a turn to minus half a turn', () => {
    expect(notchesAlong([172, -172, 172])).toEqual([1, -1]);
  });

  it('turns once round in small moves as far as the finger goes', () => {
    const once = Array.from({ length: 122 }, (_, i) => (i * 3) % 360);
    expect(sum(notchesAlong(once))).toBe(24);
    expect(sum(notchesAlong(once.reverse()))).toBe(-24);
  });
});
