import { describe, expect, it } from 'vitest';
import {
  moveBell,
  wantedPress,
  type Bell,
  type Hold,
  type Side,
} from '../../../src/logic/newt-bell/bell';
import { pondAt } from '../../../src/logic/newt-bell/pond';
import {
  createWater,
  flow,
  pushOf,
  type Bubble,
  type Current,
  type Water,
} from '../../../src/logic/newt-bell/water';

const STEP = 1 / 120;
const SEEDS = 200;
const STEPS_BETWEEN_KEYS = 6;
const LOWEST = () => 0;
const MIDDLE = () => 0.5;
const HIGHEST = () => 1 - Number.EPSILON;
const QUIET: Water = { ...createWater(), nextBubbleAt: Infinity, nextCurrentAt: Infinity };

function bellAt(depth: number, more: Partial<Bell> = {}): Bell {
  const speed = depth > 0 ? pondAt(depth).sinkSpeed : 0;
  return { depth, speed, lean: 0, press: 0, x: 375, air: 1, ...more };
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

describe('a bubble', () => {
  const passing = (x: number, air: number, below = 0.5) =>
    flow({ ...QUIET, bubbles: [{ x, below }] }, bellAt(50, { air }), 50, STEP, MIDDLE);

  it('comes at its depth, in the pond, whatever is drawn and wherever the bell is', () => {
    const due = { ...QUIET, nextBubbleAt: 12 };
    expect(flow(due, bellAt(11.9), 11.9, STEP, MIDDLE).water.bubbles).toEqual([]);
    for (const x of [160, 375, 420, 590])
      for (const random of [LOWEST, MIDDLE, HIGHEST]) {
        const { bubbles, nextBubbleAt } = flow(due, bellAt(12, { x }), 12, STEP, random).water;
        const bubble = bubbles[0] as Bubble;
        expect(bubble.below).toBe(860);
        expect(bubble.x).toBeGreaterThanOrEqual(90);
        expect(bubble.x).toBeLessThanOrEqual(660);
        expect(Math.abs(bubble.x - x)).toBeGreaterThanOrEqual(150);
        expect(Math.abs(bubble.x - x)).toBeLessThanOrEqual(240);
        const gap = pondAt(12).bubbleGap * (0.8 + 0.4 * random());
        expect(nextBubbleAt).toBeCloseTo(12 + gap);
      }
  });

  it('gives air within reach, never more than full', () => {
    expect(passing(485, 0.5)).toMatchObject({ air: 0.7, caught: 1, water: { bubbles: [] } });
    expect(passing(265, 0.9)).toMatchObject({ air: 1, caught: 1 });
    expect(passing(485.5, 0.5)).toMatchObject({ air: 0.5, caught: 0 });
  });

  it('is not caught from above, rises on and is gone above the screen', () => {
    expect(passing(375, 0.5, -1).caught).toBe(0);
    expect(passing(375, 0.5, -1).water.bubbles[0]?.below).toBeCloseTo(
      -1 - (1.2 + 2.84) * 100 * STEP,
    );
    expect(passing(375, 0.5, -698).water.bubbles).toEqual([]);
    const sunkPast = { ...QUIET, bubbles: [{ x: 375, below: -1 }] };
    const rising = flow(sunkPast, bellAt(50, { speed: -6 }), 50, STEP, MIDDLE);
    expect(rising.caught).toBe(0);
    expect(rising.water.bubbles[0]?.below).toBeGreaterThan(0);
  });

  it('is caught under a floating bell and bursts beside it', () => {
    const comesUp = (x: number) => {
      let water: Water = { ...QUIET, bubbles: [{ x, below: 50 }] };
      let caught = 0;
      for (let steps = 0; steps < 60; steps++) {
        const flowed = flow(water, bellAt(0), 50, STEP, MIDDLE);
        water = flowed.water;
        caught += flowed.caught;
      }
      return { caught, left: water.bubbles.length };
    };
    expect(comesUp(375)).toEqual({ caught: 1, left: 0 });
    expect(comesUp(600)).toEqual({ caught: 0, left: 0 });
  });
});

describe('a current', () => {
  it('shows its side for 1.5 s, then pushes away from it for 2 s', () => {
    for (const [from, away] of [
      ['left', 1],
      ['right', -1],
    ] as const) {
      const push = (ms: number) => pushOf({ from, ms }, 250);
      expect(push(0)).toBe(0);
      expect(push(1499.9)).toBe(0);
      expect(push(1700)).toBeCloseTo(away * 11);
      expect(push(1900)).toBeCloseTo(away * 22);
      expect(push(3100)).toBeCloseTo(away * 22);
      expect(push(3300)).toBeCloseTo(away * 11);
      expect(push(3500)).toBe(0);
    }
    expect(pushOf(null, 250)).toBe(0);
  });

  it('comes at its depth from a drawn side, ends, and lets a later one wait', () => {
    const due = { ...QUIET, nextCurrentAt: 24 };
    expect(flow(due, bellAt(23.9), 23.9, STEP, LOWEST).sign).toBeNull();
    const started = flow(due, bellAt(24), 24, STEP, LOWEST);
    expect(started).toMatchObject({ sign: 'left', water: { current: { from: 'left', ms: 0 } } });
    expect(started.water.nextCurrentAt).toBeCloseTo(24 + 0.8 * pondAt(24).currentGap);
    expect(flow(due, bellAt(24), 24, STEP, HIGHEST).sign).toBe('right');
    const running = flow({ ...started.water, nextCurrentAt: 30 }, bellAt(40), 40, 3.4, HIGHEST);
    expect(running).toMatchObject({ sign: null, water: { current: { from: 'left' } } });
    expect(flow(running.water, bellAt(40), 40, 0.2, HIGHEST).sign).toBe('right');
    expect(flow(started.water, bellAt(24), 24, 3.5, LOWEST).water.current).toBeNull();
  });
});

it('sends nothing more when the same ten metres are passed again', () => {
  let water = createWater();
  let greatest = 0;
  const sent: string[] = [];
  for (const to of [30, 20, 30, 20, 30])
    for (let steps = 0; steps <= 400; steps++) {
      const from = to === 30 ? 20 : 30;
      const depth = from + ((to - from) * steps) / 400;
      greatest = Math.max(greatest, depth);
      const before = water.nextBubbleAt;
      const flowed = flow(water, bellAt(depth), greatest, STEP, MIDDLE);
      water = flowed.water;
      if (water.nextBubbleAt !== before) sent.push('bubble');
      if (flowed.sign) sent.push('current');
    }
  expect(sent).toEqual(['bubble', 'current']);
});

describe('the way to a bubble', () => {
  function steadyPlayer(by: 'thumb' | 'keys') {
    let owed = 0;
    let steps = 0;
    let side: Side = 0;
    return (bell: Bell, bubble: Bubble, push: number): Hold => {
      const aside = bubble.x - bell.x;
      const wanted = Math.abs(aside) > 80 ? 6 * Math.sign(aside) : 0;
      const change = pondAt(bell.depth).tip * bell.lean + push;
      const place = (4 * (wanted - bell.lean) - change) / 36;
      if (by === 'thumb') return { by, place };
      if (steps++ % STEPS_BETWEEN_KEYS > 0) return { by, side };
      owed = Math.max(-1, Math.min(1, owed + place - wantedPress(bell, { by, side: 0 })));
      side = owed > 0.4 ? 1 : owed < -0.4 ? -1 : 0;
      owed -= 0.8 * side;
      return { by, side };
    };
  }

  function airAfterCatch(
    by: 'thumb' | 'keys',
    depth: number,
    from: Current['from'] | null,
    seed: number,
  ) {
    const random = seeded(seed);
    const hold = steadyPlayer(by);
    let bell = bellAt(depth, { x: 160 + 430 * random(), air: 0.5 });
    const current = from && { from, ms: 3500 * random() };
    let { water } = flow({ ...QUIET, current, nextBubbleAt: depth }, bell, depth, STEP, random);
    water = { ...water, nextBubbleAt: Infinity };
    const sentTo = water.bubbles[0]?.x ?? 0;
    if (sentTo < 90 || sentTo > 660) return null;
    while (water.bubbles[0] && water.bubbles[0].below > 0) {
      const push = pushOf(water.current, bell.depth);
      bell = moveBell(bell, hold(bell, water.bubbles[0], push), push, STEP);
      const flowed = flow(water, bell, bell.depth, STEP, random);
      if (flowed.caught) return flowed.air;
      water = flowed.water;
    }
    return null;
  }

  it.each([0, 100, 250, 400])('is never too far, and by thumb worth it, at %i m', (depth) => {
    const air = (by: 'thumb' | 'keys', from: Current['from'] | null) =>
      Array.from({ length: SEEDS }, (_, seed) => airAfterCatch(by, depth, from, seed));
    for (const from of [null, 'left', 'right'] as const) {
      const byThumb = air('thumb', from);
      expect(byThumb).not.toContain(null);
      expect(air('keys', from)).not.toContain(null);
      expect(Math.min(...byThumb.map(Number))).toBeGreaterThan(0.5);
    }
  });
});
