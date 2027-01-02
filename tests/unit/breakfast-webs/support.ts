import { HEDGE } from '../../../src/logic/breakfast-webs/reach';
import type { Point, Web } from '../../../src/logic/breakfast-webs/tangles';

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function seeds(count: number): number[] {
  return Array.from({ length: count }, (_, i) => i + 1);
}

export function webOf(places: string, threads = ''): Web {
  const numbers = (list: string) =>
    list.split(' ').map((each) => each.split(',').map(Number) as [number, number, number]);
  return {
    knots: numbers(places).map(([x, y]) => ({ x, y, onTwig: false })),
    threads: threads ? numbers(threads).map(([from, to, limit]) => ({ from, to, limit })) : [],
  };
}

export function anywhereNearHedge(random: () => number, beyond: number): Point {
  return {
    x: HEDGE.left - beyond + random() * (HEDGE.right - HEDGE.left + 2 * beyond),
    y: HEDGE.top - beyond + random() * (HEDGE.bottom - HEDGE.top + 2 * beyond),
  };
}
