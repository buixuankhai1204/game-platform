import { describe, expect, it } from 'vitest';
import { frighten, isFrightened, startingFlock, stepFlock } from '../../../src/logic/hens/flock';
import {
  bend,
  drawnHen,
  type DrawnHen,
  farmerPose,
  followed,
  foot,
  FARMER_STRIDE,
  HEN_STRIDE,
  henPose,
  HOP,
} from '../../../src/logic/hens/gait';
import { PICKED_LOOKS_ALIKE_WITHIN_SECONDS } from '../../../src/logic/hens/rules';
import type { Spot } from '../../../src/logic/hens/steering';
import type { Temper } from '../../../src/logic/hens/tempers';

describe('gait', () => {
  it.each([HEN_STRIDE, FARMER_STRIDE])('a planted foot stays on its spot', (stride) => {
    const planted = stride.cycle * stride.grounded;
    for (let walked = 0; walked < planted - 0.02; walked += 0.01) {
      const now = foot(walked, stride, 0);
      expect(now.lift).toBe(0);
      expect(walked + now.forward).toBeCloseTo(planted / 2);
    }
  });

  const hen = { x: 0, z: 0, heading: 0, mode: 'walk' as const };
  const after = (seconds: number, step: (time: number) => Partial<typeof hen>) => {
    const frames: DrawnHen[] = [drawnHen(undefined, { ...hen, ...step(0) }, 0)];
    for (let time = 1 / 60; time <= seconds; time += 1 / 60) {
      frames.push(drawnHen(frames.at(-1), { ...hen, ...step(time) }, 1 / 60));
    }
    return frames;
  };

  it.each([0.5, 1.6])('walks her legs as far as she goes, at %f m/s', (speed) => {
    const frames = after(1.2 / speed + 1, (time) => ({ z: Math.min(time * speed, 1.2) }));
    expect(frames.at(-1)!.walked).toBeCloseTo(1.2, 1);
  });

  it('steps her feet while she turns', () => {
    const walked = (heading: number) =>
      after(1, (time) => ({ z: time, heading: time < 0.5 ? 0 : heading })).at(-1)!.walked;
    expect(walked(Math.PI / 2) - walked(0)).toBeGreaterThan(0.1);
  });

  it('does not walk the legs of a hen who stays where she is', () => {
    expect(after(1, () => ({})).at(-1)!.walked).toBe(0);
  });

  it('poses legs by the distance walked', () => {
    expect(henPose(0.13, 1, 0).feet).not.toEqual(henPose(0.21, 1, 0).feet);
    expect(JSON.stringify(henPose(0.13, 0, 0))).toBe(JSON.stringify(henPose(0.21, 0, 0)));
    expect(JSON.stringify(farmerPose(0.4, 0))).toBe(JSON.stringify(farmerPose(0.9, 0)));
  });

  it('turns a hen round over several frames and fades her walk out', () => {
    const frames = after(2, (time) => {
      if (time < 0.5) return { z: time };
      return { z: 0.5 - (Math.min(time, 1.5) - 0.5), heading: Math.PI };
    });
    for (const [at, frame] of frames.slice(1).entries()) {
      expect(Math.abs(frame.heading - frames[at]!.heading)).toBeLessThan(0.2);
      expect(Math.abs(frame.effort - frames[at]!.effort)).toBeLessThan(0.2);
    }
    expect(Math.abs(frames[60]!.heading)).toBeCloseTo(Math.PI);
    expect(frames.at(-1)!.effort).toBe(0);
  });

  it.each([1, 3, 6, 11])('does not tremble when her heading flips every %i frames', (held) => {
    const flips = (time: number) => Math.floor((time * 60 + 0.5) / held) % 2;
    let z = 0;
    const frames = after(1.8, (time) => {
      z += (time === 0 ? 0 : flips(time) ? -1 : 1) * (1.8 / 60);
      return { z, heading: flips(time) * Math.PI };
    });
    const turns = frames.slice(1).map((frame, at) => frame.heading - frames[at]!.heading);
    expect(turns.reduce((sum, turn) => sum + Math.abs(turn), 0)).toBeLessThan(0.1);
  });

  it('lets a peck cut short rise over a few frames', () => {
    const frames = after(0.6, (time) => ({ mode: time < 0.3 ? 'peck' : 'walk' }) as typeof hen);
    expect(Math.max(...frames.map((frame) => frame.dip))).toBeGreaterThan(0.9);
    for (const [at, frame] of frames.slice(1).entries()) {
      expect(frames[at]!.dip - frame.dip).toBeLessThan(0.2);
    }
    expect(frames.at(-1)!.dip).toBe(0);
  });

  it('lowers the head only with the dip', () => {
    expect(henPose(0, 0, 1).neck).toBeGreaterThan(1);
    expect(henPose(0, 0, 0).neck).toBe(0);
  });

  it('hops after a pick, then poses like any other hen', () => {
    expect(HOP.seconds).toBeLessThan(PICKED_LOOKS_ALIKE_WITHIN_SECONDS);
    expect(henPose(0, 0, 0, HOP.seconds / 2).hop).toBeCloseTo(HOP.height);
    expect(henPose(1, 1, 0, PICKED_LOOKS_ALIKE_WITHIN_SECONDS)).toEqual(henPose(1, 1, 0));
  });

  it('turns a walker the way she went and settles her when she stops', () => {
    const start = { x: 0, z: 0, heading: 2, walked: 1, effort: 0 };
    const gone = followed(start, { x: 0.3, z: 0 }, 1);
    expect(gone).toMatchObject({ heading: Math.PI / 2, walked: 1.3, effort: 1 });
    expect(followed(gone, gone, 1)).toMatchObject({ heading: Math.PI / 2, effort: 0 });
    const turning = followed(gone, { x: 0, z: 0 }, 1 / 60);
    expect(Math.abs(turning.heading - gone.heading)).toBeLessThan(0.25);
  });

  it('bends a knee so that the ankle lands where the foot is', () => {
    const { hip, knee } = bend(0.3, 0.6, 0.39, 0.39);
    expect(knee).toBeGreaterThan(0);
    expect(-0.39 * (Math.sin(hip) + Math.sin(hip + knee))).toBeCloseTo(0.3);
    expect(0.39 * (Math.cos(hip) + Math.cos(hip + knee))).toBeCloseTo(0.6);
  });
});

const HALF_A_SECOND = 15;
const THREE_QUARTERS = (270 * Math.PI) / 180;

function chances(seed: number) {
  let state = seed * 7919;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function whirls(seed: number, gust: boolean): number {
  const random = chances(seed);
  const flock = startingFlock(30, random);
  const middle = { x: 0, z: 0 };
  const near = seed % 2 ? { x: 3.7, z: 3 } : { x: 0.8, z: 0.8 };
  const scare = gust
    ? { from: middle, within: Infinity, way: Math.PI / 2 }
    : { from: near, within: 3 };
  let hens = frighten(flock, scare, random);
  const drawn = hens.map((hen) => ({ hen: drawnHen(undefined, hen, 0), turns: [0], way: [hen] }));
  const whirling = new Set<number>();
  for (let frame = 1; frame <= 60; frame++) {
    hens = stepFlock(hens, middle, 1 / 30, random);
    for (const [at, each] of drawn.entries()) {
      const hen = hens[at]!;
      if (!isFrightened(hen)) continue;
      const next = drawnHen(each.hen, hen, 1 / 30);
      each.turns.push(each.turns.at(-1)! + Math.abs(next.heading - each.hen.heading));
      each.way.push(hen);
      each.hen = next;
      const before = Math.max(each.turns.length - 1 - HALF_A_SECOND, 0);
      const turned = each.turns.at(-1)! - each.turns[before]!;
      if (turned > THREE_QUARTERS && apart(each.way[before]!, hen) < 0.5) whirling.add(at);
    }
  }
  return whirling.size;
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function shareRunSideways(count: number, near: Spot, rate: number) {
  let sideways = 0;
  let all = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const random = chances(seed);
    const flock = startingFlock(count, random);
    const [first] = [...flock].sort((a, b) => apart(a, near) - apart(b, near));
    const from = { x: first!.x - 0.5, z: first!.z - 0.3 };
    let hens = frighten(flock, { from, within: 3 }, random);
    let drawn = hens.map((hen) => drawnHen(undefined, hen, 0));
    for (let frame = 1; frame <= 2 * rate; frame++) {
      const before = hens;
      hens = stepFlock(hens, { x: 0, z: 0 }, 1 / rate, random);
      drawn = hens.map((hen, at) => drawnHen(drawn[at], hen, 1 / rate));
      if (frame <= 0.2 * rate) continue;
      for (const [at, hen] of hens.entries()) {
        const last = before[at]!;
        if (!isFrightened(last) || apart(hen, last) * rate < 0.5) continue;
        const way = Math.atan2(hen.x - last.x, hen.z - last.z);
        all++;
        if (Math.cos(drawn[at]!.heading - way) < Math.SQRT1_2) sideways++;
      }
    }
  }
  expect(all).toBeGreaterThan(30 * rate);
  return sideways / all;
}

describe('a frightened hen as drawn', () => {
  it.each([
    [1, 'stone'],
    [26, 'stone'],
    [51, 'stone'],
    [76, 'stone'],
    [1, 'gust'],
    [26, 'gust'],
  ] as const)('does not whirl on the spot among 30 hens, from seed %i, %s', (from, scare) => {
    const seeds = Array.from({ length: 25 }, (_, i) => from + i);
    expect(seeds.filter((seed) => whirls(seed, scare === 'gust') > 0)).toEqual([]);
  });

  it('still turns right round at once', () => {
    let hen = drawnHen(undefined, { x: 0, z: 0, heading: 0, mode: 'walk' }, 0);
    const back = { x: 0, heading: Math.PI, mode: 'walk' as const, fright: { blocked: false } };
    for (let frame = 1; frame <= 12; frame++) {
      hen = drawnHen(hen, { ...back, z: -frame * (2.6 / 60) }, 1 / 60);
    }
    expect(Math.cos(hen.heading)).toBeLessThan(-0.95);
  });

  const places = { fence: { x: 3.7, z: 3 }, middle: { x: 0.8, z: 0.8 } };

  it.each([
    [6, 'fence', 60],
    [6, 'middle', 60],
    [30, 'fence', 30],
    [30, 'fence', 60],
    [30, 'middle', 60],
  ] as const)('faces the way she runs: %i hens, %s, %i frames per second', (count, place, rate) => {
    expect(shareRunSideways(count, places[place], rate)).toBeLessThanOrEqual(0.05);
  });

  it('stretches her neck and lifts her wings little by little, and folds them again', () => {
    const run = { x: 0, heading: 0, mode: 'walk' as const };
    const frames = [drawnHen(undefined, { ...run, z: 0 }, 0)];
    for (let frame = 1; frame <= 120; frame++) {
      const fright = frame <= 60 ? { blocked: false } : undefined;
      const z = Math.min(frame, 60) * (2.6 / 60);
      frames.push(drawnHen(frames.at(-1), { ...run, z, fright }, 1 / 60));
    }
    const poses = frames.map(({ alarm }) => henPose(0, 1, 0, undefined, alarm));
    const [calm, afraid] = [poses[0]!, poses[60]!];
    expect(calm).toEqual(henPose(0, 1, 0));
    expect(calm.wings).toEqual({ out: 0, back: 0 });
    for (const [more, less] of [
      [afraid.neck, calm.neck],
      [afraid.tilt, calm.tilt],
      [afraid.wings.out, calm.wings.out],
    ]) {
      expect(more).toBeGreaterThan(less! + 0.1);
    }
    for (const [at, { neck }] of poses.slice(1).entries()) {
      expect(Math.abs(neck - poses[at]!.neck)).toBeLessThan(0.15);
    }
    expect(poses[75]!.neck).toBeGreaterThan(0.1);
    expect(poses.at(-1)).toEqual(calm);
  });

  it('folds her wings for good when she pecks after a run, also when the peck is cut short', () => {
    const still = { x: 0, z: 0, heading: 0 };
    let hen = drawnHen(undefined, { ...still, mode: 'stand' }, 0);
    for (let frame = 0; frame < 30; frame++) {
      hen = drawnHen(hen, { ...still, mode: 'walk', fright: { blocked: true } }, 1 / 60);
    }
    let out = henPose(0, 0, hen.dip, undefined, hen.alarm).wings.out;
    expect(out).toBeGreaterThan(0.5);
    for (let frame = 0; frame < 60; frame++) {
      hen = drawnHen(hen, { ...still, mode: frame < 17 ? 'peck' : 'stand' }, 1 / 60);
      const next = henPose(0, 0, hen.dip, undefined, hen.alarm).wings.out;
      expect(next).toBeLessThanOrEqual(out);
      out = next;
    }
    expect(out).toBe(0);
  });

  it('turns fast, but not in one frame, and not while no way is free', () => {
    const start = drawnHen(undefined, { x: 0, z: 0, heading: 0, mode: 'walk' }, 0);
    const turned = (blocked: boolean) => {
      const hen = { x: 0, z: 0, heading: Math.PI / 2, mode: 'walk' as const, fright: { blocked } };
      const once = drawnHen(start, hen, 1 / 60);
      return [once, drawnHen(once, hen, 0.1)].map(({ heading }) => heading);
    };
    const [once, soon] = turned(false);
    expect(once).toBeLessThan(0.5);
    expect(soon).toBeCloseTo(Math.PI / 2);
    expect(turned(true)).toEqual([0, 0]);
  });
});

const LONG_SPELL_SECONDS = 0.5;
const WANDERED_SECONDS = 60;
const LOOKS_PER_SECOND = 30;
const MOST_ASTRAY = {
  lively: { share: 0.07, longSpells: 12 },
  wild: { share: 0.11, longSpells: 35 },
};

function offHerPath(temper: Temper, rate: number, seed: number) {
  const random = chances(seed);
  let hens = startingFlock(30, random);
  let drawn = hens.map((hen) => drawnHen(undefined, hen, 0));
  let seen = hens;
  const spells = hens.map(() => 0);
  let walking = 0;
  let off = 0;
  let longSpells = 0;
  for (let frame = 1; frame <= WANDERED_SECONDS * rate; frame++) {
    hens = stepFlock(hens, { x: 0, z: 0 }, 1 / rate, random, temper);
    drawn = hens.map((hen, at) => drawnHen(drawn[at], hen, 1 / rate));
    if (frame % (rate / LOOKS_PER_SECOND) !== 0) continue;
    for (const [at, hen] of hens.entries()) {
      const last = seen[at]!;
      const walks = hen.mode === 'walk' && apart(hen, last) * LOOKS_PER_SECOND > 0.25;
      const way = Math.atan2(hen.x - last.x, hen.z - last.z);
      const astray = walks && Math.cos(drawn[at]!.heading - way) < Math.SQRT1_2;
      if (walks) walking++;
      if (astray) off++;
      spells[at] = astray ? spells[at]! + 1 : 0;
      if (spells[at] === LONG_SPELL_SECONDS * LOOKS_PER_SECOND + 1) longSpells++;
    }
    seen = hens;
  }
  return { share: off / walking, longSpells };
}

describe('a wandering hen as drawn', () => {
  it('follows her path though she turns again before she has settled', () => {
    const degrees = (time: number) => {
      if (time < 0.5) return 0;
      return time < 0.7 ? 90 : 180 + (Math.floor((time - 0.7) / 0.2) % 2 ? 30 : -30);
    };
    let at = { x: 0, z: 0, heading: 0, mode: 'walk' as const };
    let hen = drawnHen(undefined, at, 0);
    for (let time = 0; time < 2; time += 1 / 60) {
      const heading = (degrees(time) * Math.PI) / 180;
      const x = at.x + Math.sin(heading) * (1.6 / 60);
      at = { x, z: at.z + Math.cos(heading) * (1.6 / 60), heading, mode: 'walk' };
      hen = drawnHen(hen, at, 1 / 60);
      if (time > 1.1) expect(Math.cos(hen.heading)).toBeLessThan(-0.8);
    }
  });

  it('keeps her aim when no way is free, though she still slows down from a run', () => {
    const run = { x: 0, heading: 0, mode: 'walk' as const, fright: { blocked: false } };
    let hen = drawnHen(undefined, { ...run, z: 0 }, 0);
    for (let frame = 1; frame <= 30; frame++) {
      hen = drawnHen(hen, { ...run, z: frame * (2.6 / 60) }, 1 / 60);
    }
    hen = drawnHen(hen, { ...run, z: hen.z, heading: Math.PI / 2 }, 1 / 60);
    const stopped = { ...run, z: hen.z, fright: { blocked: true } };
    for (let frame = 1; frame <= 12; frame++) hen = drawnHen(hen, stopped, 1 / 60);
    expect(hen.heading).toBeCloseTo(Math.PI / 2);
  });

  it.each(
    (['lively', 'wild'] as const).flatMap((temper) =>
      [30, 60, 120].flatMap((rate) => [1, 2].map((seed) => [temper, rate, seed] as const)),
    ),
  )('faces where she walks: 30 %s hens, %i frames per second, seed %i', (temper, rate, seed) => {
    const { share, longSpells } = offHerPath(temper, rate, seed);
    expect(share).toBeLessThan(MOST_ASTRAY[temper].share);
    expect(longSpells).toBeLessThan(MOST_ASTRAY[temper].longSpells);
  });
});
