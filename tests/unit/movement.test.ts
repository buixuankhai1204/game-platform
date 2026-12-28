import { describe, expect, it } from 'vitest';
import { velocityFor } from '../../src/logic/movement';

const none = { left: false, right: false, up: false, down: false };

describe('velocityFor', () => {
  it('moves no faster diagonally than straight', () => {
    const v = velocityFor({ ...none, right: true, down: true }, 80);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(80);
  });

  it('stands still when opposite keys are held', () => {
    expect(velocityFor({ ...none, left: true, right: true }, 80)).toEqual({ x: 0, y: 0 });
  });
});
