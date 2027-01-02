import { describe, expect, it } from 'vitest';
import { WEB_SIZES, type WebSize } from '../../../src/logic/breakfast-webs/morning';
import {
  isFree,
  isInReach,
  nearestFree,
  nearestInReach,
  withKnotAt,
} from '../../../src/logic/breakfast-webs/reach';
import {
  distanceBetween,
  tangleMark,
  tanglesOf,
  type Web,
} from '../../../src/logic/breakfast-webs/tangles';
import { weave, type Woven } from '../../../src/logic/breakfast-webs/weaving';
import { seeded, seeds } from './support';

const JUST_UNDER_ONE = 1 - 2 ** -53;
const TWENTY_DRAWS_FAIL = [
  [0.6875, 0.5, JUST_UNDER_ONE],
  [0.125, 0.3125, 0.375],
  [0.75],
  [0, 0.4375, 0.9375],
  [0.1875, 0.5, 0.375],
  [0.875],
  [0.125, 0.75, 0.8125],
  [0.625],
  [0, 0.3125, 0.875],
];
const ROWS = WEB_SIZES.map((size, i) => [size.fromWeb, size, TWENTY_DRAWS_FAIL[i]!] as const);

function neighbours({ threads }: Web, knot: number): number[] {
  return threads.flatMap(({ from, to }) => (from === knot ? [to] : to === knot ? [from] : []));
}

function faultsOf({ web, madeBy }: Woven, size: WebSize): string[] {
  const tangles = tanglesOf(web).length;
  const met = new Set([0]);
  for (const knot of met) neighbours(web, knot).forEach((next) => met.add(next));
  const faults = {
    knots: web.knots.length !== size.knots,
    threads: web.threads.length !== size.threads,
    twigs: web.knots.filter(({ onTwig }) => onTwig).length !== size.onTwigs,
    'hangs apart': met.size !== size.knots,
    'a loose end': web.knots.some((_, knot) => new Set(neighbours(web, knot)).size < 2),
    'a full knot': web.knots.some((_, knot) => neighbours(web, knot).length > 5),
    'a short move': madeBy.some(({ from, to }) => distanceBetween(from, to) < 150),
    tangles: tangles < size.tangles / 2 || tangles > size.tangles * 1.5,
    places: web.knots.some((place, i) => !isFree(web, i, place) || !isInReach(web, i, place)),
  };
  return Object.entries(faults).flatMap(([name, isWrong]) => (isWrong ? [name] : []));
}

function faultsOnTheWayBack({ web: woven, madeBy }: Woven): string[] {
  let web = woven;
  for (const { knot, from, to } of [...madeBy].reverse()) {
    const { x, y, onTwig } = web.knots[knot]!;
    if (onTwig || x !== to.x || y !== to.y) return ['not a move of this knot'];
    const held = nearestInReach(web, knot, from);
    const place = nearestFree(withKnotAt(web, knot, held), knot, held, to);
    if (place.x !== from.x || place.y !== from.y) return ['refused'];
    web = withKnotAt(web, knot, place);
  }
  return [...(tanglesOf(web).length > 0 ? ['not mended'] : []), ...faultsOfDrawing(web)];
}

function faultsOfDrawing({ knots, threads }: Web): string[] {
  const isCrowded = threads.some((thread, i) =>
    threads.slice(i + 1).some((other) => tangleMark(knots, thread, other, 30)),
  );
  const isLimitWrong = threads.some(({ from, to, limit }) => {
    const length = distanceBetween(knots[from]!, knots[to]!);
    return Math.abs(limit - Math.max(320, 1.7 * length)) > 1e-9;
  });
  return [...(isCrowded ? ['drawn too close'] : []), ...(isLimitWrong ? ['limits'] : [])];
}

function allFaults(woven: Woven, size: WebSize): string[] {
  return [...faultsOf(woven, size), ...faultsOnTheWayBack(woven)];
}

function inTurn(...numbers: number[]): () => number {
  let calls = 0;
  return () => numbers[calls++ % numbers.length]!;
}

describe.each(ROWS)('a web from number %i on', (_, size, failing) => {
  it('is as the table says and can be mended by single moves', () => {
    const wrong = seeds(300).flatMap((seed) => allFaults(weave(size, seeded(seed)), size));
    expect(wrong).toEqual([]);
  });

  it.each([
    ['0', [0]],
    ['a half', [0.5]],
    ['just under 1', [JUST_UNDER_ONE]],
    ['in turn 0 and just under 1', [0, JUST_UNDER_ONE]],
  ])('is so when the random numbers are always %s', (_, numbers) => {
    expect(allFaults(weave(size, inTurn(...numbers)), size)).toEqual([]);
  });

  it('is so when 20 draws have failed, and is then the one of halves', () => {
    const woven = weave(size, inTurn(...failing));
    expect(allFaults(woven, size)).toEqual([]);
    expect(woven).toEqual(weave(size, () => 0.5));
  });
});
