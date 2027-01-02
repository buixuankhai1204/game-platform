import { describe, expect, it } from 'vitest';
import {
  createBell,
  LEFTMOST,
  letGo,
  moveBell,
  RIGHTMOST,
  sideOfArrows,
  thumbDown,
  thumbMoved,
  wantedPress,
  type Bell,
  type Hold,
  type Side,
} from '../../../src/logic/newt-bell/bell';
import { pondAt } from '../../../src/logic/newt-bell/pond';

const STEP = 1 / 120;
const SIDES = [-1, 1] as const;

const thumb = (place: number): Hold => ({ by: 'thumb', place });
const keys = (side: Side): Hold => ({ by: 'keys', side });

function bellAt(depth: number, more: Partial<Bell> = {}): Bell {
  const speed = depth > 0 ? pondAt(depth).sinkSpeed : 0;
  return { depth, speed, lean: 0, press: 0, x: 375, air: 1, ...more };
}

function after(seconds: number, bell: Bell, hold: Hold, push = 0): Bell {
  let next = bell;
  for (let done = 0; done < Math.round(seconds / STEP); done++)
    next = moveBell(next, hold, push, STEP);
  return next;
}

describe('the press', () => {
  it('follows the finger in proportion, to the ends and back from them at once', () => {
    const down = thumbDown(200);
    expect(down.place).toBe(0);
    expect(thumbMoved(down, 280).place).toBe(0.5);
    for (const side of SIDES) {
      const beyond = thumbMoved(down, 200 + side * 500);
      expect(beyond.place).toBe(side);
      expect(thumbMoved(beyond, 200 + side * 420).place).toBeCloseTo(side * 0.5);
    }
  });

  it('goes on from its place when another finger takes over', () => {
    expect(thumbMoved(thumbDown(600, 0.5), 600).place).toBe(0.5);
    expect(thumbMoved(thumbDown(600, 0.5), 520).place).toBe(0);
  });

  it('listens to the arrow pressed last', () => {
    expect(sideOfArrows([])).toBe(0);
    expect(sideOfArrows(['left'])).toBe(-1);
    expect(sideOfArrows(['left', 'right'])).toBe(1);
    expect(sideOfArrows(['right', 'left'])).toBe(-1);
  });

  it('takes at most 8 a second to its wanted place, and back to the middle when let go', () => {
    const towards = after(0.1, bellAt(50), thumb(1));
    expect(towards.press).toBeCloseTo(0.8);
    expect(after(0.05, towards, thumb(1)).press).toBe(1);
    expect(after(0.05, towards, null).press).toBeCloseTo(0.4);
  });

  it('takes away half of the tipping by keys, and stays within the ends', () => {
    const leaning = bellAt(250, { lean: 18 });
    expect(wantedPress(leaning, keys(0))).toBeCloseTo(-0.2);
    expect(wantedPress(leaning, keys(1))).toBeCloseTo(0.6);
    expect(wantedPress(leaning, keys(-1))).toBe(-1);
  });
});

describe('the depth', () => {
  it('grows while pressed, slower the deeper it is', () => {
    expect(after(1, bellAt(0), keys(0)).depth).toBeCloseTo(2.26, 1);
    expect(after(1, bellAt(250), thumb(0)).depth - 250).toBeCloseTo(2.2, 2);
  });

  it('shrinks when let go, until the bell floats', () => {
    expect(after(2, bellAt(250), null).depth).toBeLessThan(242);
    expect(after(3, bellAt(1), null)).toMatchObject({ depth: 0, speed: 0 });
  });
});

describe('the lean', () => {
  it.each(SIDES)('grows by itself, and is righted on the raised side: %i', (side) => {
    const leaning = bellAt(100, { lean: side * 5 });
    const leanAfter = (press: number) =>
      side * after(0.5, { ...leaning, press }, thumb(press)).lean;
    expect(leanAfter(0)).toBeGreaterThan(5);
    expect(leanAfter(side * 0.5)).toBeGreaterThan(leanAfter(0));
    expect(leanAfter(-side * 0.5)).toBeLessThan(5);
  });

  it('grows at half the pace by keys once an arrow has been let go for 0.15 s', () => {
    const released = after(0.15, bellAt(250, { lean: 5, press: 0.8 }), keys(0));
    const growth = (hold: Hold, press: number) =>
      moveBell({ ...released, press }, hold, 0, STEP).lean - released.lean;
    expect(growth(keys(0), released.press) / growth(thumb(0), 0)).toBeCloseTo(0.5, 2);
  });

  it.each([0, 100, 250, 400])('of 12 degrees is righted against a push at %i m', (depth) => {
    for (const side of SIDES) {
      const push = side * pondAt(depth).push;
      for (const hold of [thumb(-side), keys(-side as Side)]) {
        const leaning = bellAt(depth, { lean: side * 12 });
        const pressed = { ...leaning, press: wantedPress(leaning, hold) };
        expect(side * after(0.5, pressed, hold, push).lean).toBeLessThan(12);
      }
    }
  });

  it.each([5, 250, 600])(
    'of 60 degrees is righted within a second by letting go at %i m',
    (depth) => {
      for (const side of SIDES) {
        const righted = after(1, bellAt(depth, { lean: side * 60 }), null, side * 30);
        expect(Math.abs(righted.lean)).toBeLessThan(10);
        expect(righted.air).toBeGreaterThan(0);
      }
    },
  );

  it('stays within 60 degrees', () => {
    for (const side of SIDES)
      expect(after(5, bellAt(250, { lean: side * 50 }), thumb(side)).lean).toBe(side * 60);
  });

  it('is 3 degrees to either side at the start', () => {
    expect(createBell(() => 0)).toEqual({ ...bellAt(0), lean: -3 });
    expect(createBell(() => 1 - Number.EPSILON).lean).toBe(3);
  });
});

describe('the glide', () => {
  it('goes to the side of the lean and stops at the banks', () => {
    for (const side of SIDES) {
      const leaning = bellAt(50, { lean: side * 10 });
      expect(moveBell(leaning, null, 0, 0.001).x - 375).toBeCloseTo(side * 0.16, 3);
      const bank = side < 0 ? LEFTMOST : RIGHTMOST;
      expect(after(4, leaning, thumb(0)).x).toBe(bank);
    }
  });
});

describe('the air', () => {
  const lostAt = (depth: number, lean: number) => {
    const held = { ...bellAt(depth, { lean }), press: 0 };
    return 1 - moveBell(held, thumb(0), -pondAt(depth).tip * lean, STEP).air;
  };

  it('stays in up to 1 degree and leaks more with lean and depth', () => {
    for (const side of SIDES) {
      expect(lostAt(250, side)).toBe(0);
      expect(lostAt(0, side * 2)).toBeCloseTo(0.005 * STEP, 6);
      expect(lostAt(250, side * 2)).toBeCloseTo(0.012 * STEP, 6);
      expect(lostAt(250, side * 11)).toBeCloseTo(0.12 * STEP, 6);
    }
  });

  it('loses a gulp each time the bell is let go below 1 m', () => {
    expect(letGo(letGo(bellAt(1.01))).air).toBeCloseTo(0.84);
    expect(letGo(bellAt(1)).air).toBe(1);
    expect(letGo(bellAt(50, { air: 0.05 })).air).toBe(0);
  });

  it.each([
    [50, 0.12],
    [250, 0.17],
  ])('loses at %i m about %f for half a second let go', (depth, cost) => {
    const risen = after(0.5, letGo(bellAt(depth)), null);
    expect(1 - after(1, risen, thumb(0)).air).toBeCloseTo(cost, 2);
  });

  it.each([0.05, 0.2])('loses no gulp for a tap of %f s from the surface', (seconds) => {
    const tapped = after(seconds, bellAt(0), thumb(0));
    expect(tapped.depth).toBeGreaterThan(0);
    expect(letGo(tapped)).toBe(tapped);
  });

  it('stays in a bell that floats let go, however it leans', () => {
    expect(after(1, bellAt(0, { lean: 20 }), null).air).toBe(1);
  });

  it('never falls below nothing', () => {
    expect(after(2, bellAt(250, { lean: 40, air: 0.1 }), thumb(0)).air).toBe(0);
  });
});
