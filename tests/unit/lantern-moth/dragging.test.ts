import { describe, expect, it } from 'vitest';
import { dragged, notchesWhileHeld, ringAt } from '../../../src/logic/lantern-moth/dragging';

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
  it('turns once a notch is more than half done, and keeps the rest for the next move', () => {
    expect(notchesAlong([90, 97, 100, 113, 115])).toEqual([0, 1, 0, 1]);
    expect(notchesAlong([90, 83, 80, 67, 65])).toEqual([0, -1, 0, -1]);
    expect(notchesAlong([90, 136])).toEqual([3]);
  });

  it('does not flicker when the finger trembles where a notch turned', () => {
    expect(notchesAlong([90, 100, 98, 100, 98, 95])).toEqual([1, 0, 0, 0, -1]);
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

describe('how far a held key turns after its first notch', () => {
  it('waits 300 ms and then turns every 90 ms', () => {
    expect([0, 299, 300, 389, 390, 480].map(notchesWhileHeld)).toEqual([0, 0, 1, 1, 2, 3]);
  });

  it('turns as far in many steps as in one', () => {
    const steps = Array.from({ length: 125 }, (_, i) => i * 8);
    const further = steps.map((ms) => notchesWhileHeld(ms + 8) - notchesWhileHeld(ms));
    expect(sum(further)).toBe(notchesWhileHeld(1000));
    expect(Math.max(...further)).toBe(1);
  });
});
