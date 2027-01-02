import { describe, expect, it } from 'vitest';
import { sizeOfWeb } from '../../../src/logic/breakfast-webs/morning';
import {
  HEDGE,
  isFree,
  isInReach,
  nearestFree,
  nearestInReach,
  rimOfReach,
  threadsAtLimit,
  withKnotAt,
} from '../../../src/logic/breakfast-webs/reach';
import { distanceBetween } from '../../../src/logic/breakfast-webs/tangles';
import { weave } from '../../../src/logic/breakfast-webs/weaving';
import { anywhereNearHedge, seeded, seeds, webOf } from './support';

const GRID_WIDTH = 5;
const ALONE = webOf('300,700');
const TIED_ONCE = webOf('300,700 400,700', '0,1,320');
const TIED_TWICE = webOf('350,700 200,700 500,700', '0,1,250 2,0,250');
const NEAR_EDGE = webOf('100,400 180,400', '0,1,200');

function wovenWeb(seed: number) {
  const random = seeded(seed);
  const { web } = weave(sizeOfWeb(1 + (seed % 16)), random);
  const knot = web.knots.findIndex(({ onTwig }) => !onTwig);
  return { random, web, knot };
}

describe('the nearest place in reach', () => {
  it.each([
    ['is the wanted one when that is in reach', TIED_ONCE, [350, 800], [350, 800]],
    ['lies at the edge of the hedge', ALONE, [20, 800], [60, 800]],
    ['lies in the corner of the hedge', ALONE, [800, 1300], [690, 1120]],
    ['lies on one limit', TIED_ONCE, [70, 700], [80, 700]],
    ['lies where two limits meet', TIED_TWICE, [350, 1100], [350, 900]],
    ['lies where a limit meets the edge', NEAR_EDGE, [0, 600], [60, 560]],
  ])('%s', (_, web, [x, y], [nearestX, nearestY]) => {
    const place = nearestInReach(web, 0, { x: x!, y: y! });
    expect(place.x).toBeCloseTo(nearestX!, 4);
    expect(place.y).toBeCloseTo(nearestY!, 4);
  });

  it('agrees with a fine grid of places', () => {
    const columns = (HEDGE.right - HEDGE.left) / GRID_WIDTH + 1;
    const rows = (HEDGE.bottom - HEDGE.top) / GRID_WIDTH + 1;
    const grid = Array.from({ length: columns * rows }, (_, i) => ({
      x: HEDGE.left + (i % columns) * GRID_WIDTH,
      y: HEDGE.top + Math.floor(i / columns) * GRID_WIDTH,
    }));
    const wrong = seeds(100).filter((seed) => {
      const { random, web, knot } = wovenWeb(seed);
      const wanted = anywhereNearHedge(random, 200);
      const place = nearestInReach(web, knot, wanted);
      const onGrid = grid
        .filter((there) => isInReach(web, knot, there))
        .map((there) => distanceBetween(there, wanted));
      const nearer = Math.min(...onGrid) - distanceBetween(place, wanted);
      return !isInReach(web, knot, place) || nearer < -1e-4 || nearer > GRID_WIDTH;
    });
    expect(wrong).toEqual([]);
  });

  it('never passes a limit in a long drag', () => {
    const wrong = seeds(100).filter((seed) => {
      const { random, web: woven, knot } = wovenWeb(seed);
      let web = woven;
      return Array.from({ length: 60 }, () => anywhereNearHedge(random, 300)).some((wanted) => {
        web = withKnotAt(web, knot, nearestInReach(web, knot, wanted));
        return !isInReach(web, knot, web.knots[knot]!);
      });
    });
    expect(wrong).toEqual([]);
  });
});

describe('the rim of the reach', () => {
  it.each([
    ['one limit', TIED_ONCE],
    ['two limits', TIED_TWICE],
    ['a limit and the edge', NEAR_EDGE],
    ['the edge alone', ALONE],
  ])('is in reach and nothing beyond it is, with %s', (_, web) => {
    const knot = web.knots[0]!;
    const rim = rimOfReach(web, 0);
    expect(rim).toHaveLength(72);
    rim.forEach((place, i) => {
      const angle = (i / rim.length) * 2 * Math.PI;
      const beyond = distanceBetween(knot, place) + 0.01;
      const x = knot.x + Math.cos(angle) * beyond;
      const y = knot.y + Math.sin(angle) * beyond;
      expect(isInReach(web, 0, place)).toBe(true);
      expect(isInReach(web, 0, { x, y })).toBe(false);
    });
  });
});

it('a thread is at its limit from one unit before it on', () => {
  const at = (x: number) => threadsAtLimit(webOf(`${x},700 400,700 400,900`, '1,2,200 0,1,320'), 0);
  expect([at(81.1), at(81), at(80)]).toEqual([[], [1], [1]]);
});

describe('a knot let go', () => {
  const taken = { x: 600, y: 1000 };

  it.each([
    ['stays where it is free', '0,0 300,700', '', [396, 700], [396, 700]],
    ['goes aside beside one knot', '0,0 300,700', '', [350, 700], [398, 700]],
    ['goes down between two', '0,0 300,700 420,700', '', [360, 700], [360, 780]],
    ['stays in the hedge at its edge', '0,0 60,740', '', [60, 700], [60, 644]],
    ['stays within its limit', '0,0 300,700 200,700', '0,2,190', [350, 700], [377.55, 766.52]],
    ['goes back when nothing is free', '0,0 300,700', '0,1,90', [340, 700], [600, 1000]],
  ])('%s', (_, places, threads, [x, y], [freeX, freeY]) => {
    const place = nearestFree(webOf(places, threads), 0, { x: x!, y: y! }, taken);
    expect(place.x).toBeCloseTo(freeX!, 1);
    expect(place.y).toBeCloseTo(freeY!, 1);
  });

  it('always lies free and in reach', () => {
    const wrong = seeds(200).filter((seed) => {
      const { random, web, knot } = wovenWeb(seed);
      const held = nearestInReach(web, knot, anywhereNearHedge(random, 0));
      const place = nearestFree(web, knot, held, web.knots[knot]!);
      return !isFree(web, knot, place) || !isInReach(web, knot, place);
    });
    expect(wrong).toEqual([]);
  });
});
