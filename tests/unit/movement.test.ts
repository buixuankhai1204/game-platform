import { describe, expect, it } from 'vitest';
import { fromKeys, towards, velocity } from '../../src/logic/movement';

const none = { left: false, right: false, up: false, down: false };

describe('moving', () => {
  it('is no faster diagonally than straight', () => {
    const v = velocity(fromKeys({ ...none, right: true, down: true }), 80);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(80);
  });

  it('stands still when opposite keys are held', () => {
    expect(velocity(fromKeys({ ...none, left: true, right: true }), 80)).toEqual({ x: 0, y: 0 });
  });

  it('stops inside the dead zone instead of jittering around the finger', () => {
    expect(towards({ x: 10, y: 10 }, { x: 12, y: 11 }, 3)).toEqual({ x: 0, y: 0 });
    expect(towards({ x: 10, y: 10 }, { x: 20, y: 10 }, 3)).toEqual({ x: 10, y: 0 });
  });
});
