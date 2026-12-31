import { describe, expect, it } from 'vitest';
import {
  ALL_KINDS,
  COVERS_WITHIN,
  createBeach,
  distance,
  THING_WIDTH,
  uncoveredThings,
  type Point,
  type Thing,
} from '../../../src/logic/low-tide/beach';
import { outlineOf, RIM } from '../../../src/games/low-tide/things';

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const area = (outline: readonly Point[]) =>
  Math.abs(
    outline.reduce((sum, { x, y }, index) => {
      const next = outline[(index + 1) % outline.length]!;
      return sum + (x * next.y - next.x * y) / 2;
    }, 0),
  );

const edgeOf = ({ kind, x, y }: Thing): Point[] =>
  outlineOf(kind).flatMap((from, index, outline) => {
    const to = outline[(index + 1) % outline.length]!;
    const points = Math.ceil(distance(from, to) / 4);
    return Array.from({ length: points }, (_, step) => ({
      x: x + from.x + ((to.x - from.x) * step) / points,
      y: y + from.y + ((to.y - from.y) * step) / points,
    }));
  });

const touches = (thing: Thing, other: Thing) => {
  const edge = edgeOf(other);
  return edgeOf(thing).some((point) => edge.some((next) => distance(point, next) <= RIM));
};

describe('what is drawn', () => {
  const reach = THING_WIDTH / 2;
  const LONG_SHELL = 7;

  it.each(ALL_KINDS)(
    'of kind %i stays in the circle a finger reaches and fills most of it',
    (kind) => {
      const outline = outlineOf(kind);
      expect(Math.max(...outline.map(({ x, y }) => Math.hypot(x, y)))).toBeLessThanOrEqual(reach);
      expect(area(outline) / (Math.PI * reach ** 2)).toBeGreaterThan(
        kind === LONG_SHELL ? 0.44 : 0.6,
      );
    },
  );

  it('shows on nearly every covered thing another one that touches it', () => {
    let covered = 0;
    let untouched = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const beach = createBeach(seeded(seed * 97));
      const pile = beach.pile.map((thing) => ({ ...thing, kind: ALL_KINDS[thing.id % 8]! }));
      const free = uncoveredThings({ ...beach, pile });
      pile.forEach((thing, index) => {
        if (free.includes(thing)) return;
        covered++;
        const above = pile
          .slice(index + 1)
          .filter((other) => distance(other, thing) < COVERS_WITHIN);
        if (!above.some((other) => touches(thing, other))) untouched++;
      });
    }
    expect(covered).toBeGreaterThan(900);
    expect(untouched / covered).toBeLessThan(0.005);
  });
});
