import { describe, expect, it } from 'vitest';
import {
  follow,
  knotNear,
  lift,
  LIFT_IN_MS,
  placeOf,
  takeHold,
} from '../../../src/logic/breakfast-webs/hold';
import { webOf } from './support';

const web = webOf('300,600 420,600');
const tied = (knot: number) => ({
  ...web,
  knots: web.knots.map((each, i) => ({ ...each, onTwig: i === knot })),
});
const START = { x: 310, y: 620 };
const touch = takeHold(web, 0, START, true);

describe('which knot a finger means', () => {
  it('is a knot 95 units away, and none 96 units away', () => {
    expect(knotNear(web, { x: 205, y: 600 })).toBe(0);
    expect(knotNear(web, { x: 204, y: 600 })).toBeNull();
  });

  it('is the nearer of two, and the loose one at the same distance', () => {
    expect(knotNear(web, { x: 359, y: 600 })).toBe(0);
    expect(knotNear(web, { x: 361, y: 600 })).toBe(1);
    expect(knotNear(tied(0), { x: 360, y: 600 })).toBe(1);
    expect(knotNear(tied(1), { x: 360, y: 600 })).toBe(0);
  });

  it('is the knot on a twig when that is the nearest', () => {
    expect(knotNear(tied(0), { x: 359, y: 600 })).toBe(0);
  });
});

describe('where a finger wants its knot', () => {
  it('leaves the knot where it is until the finger has moved 16 units', () => {
    const resting = lift(follow(touch, { x: 325.9, y: 620 }), 1000);
    expect(placeOf(resting)).toEqual({ x: 300, y: 600 });
    expect(placeOf(lift(follow(touch, { x: 326, y: 620 }), LIFT_IN_MS))).toEqual({
      x: 326,
      y: 510,
    });
  });

  it('lifts it within 120 ms to 110 units above the finger', () => {
    const dragged = follow(touch, { x: 400, y: 810 });
    expect(placeOf(dragged)).toEqual({ x: 300, y: 600 });
    expect(placeOf(lift(dragged, 60))).toEqual({ x: 350, y: 650 });
    expect(placeOf(lift(dragged, 119)).y).toBeLessThan(700);
    expect(placeOf(lift(lift(dragged, 60), 60))).toEqual({ x: 400, y: 700 });
  });

  it('keeps it above a finger that comes back to where it went down', () => {
    const lifted = lift(follow(touch, { x: 400, y: 810 }), LIFT_IN_MS);
    expect(placeOf(follow(lifted, START))).toEqual({ x: 310, y: 510 });
  });

  it('keeps the distance a mouse had when it took the knot, at once', () => {
    const mouse = takeHold(web, 0, START, false);
    expect(placeOf(follow(mouse, { x: 315, y: 640 }))).toEqual({ x: 305, y: 620 });
  });
});
