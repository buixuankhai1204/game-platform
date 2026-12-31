import { describe, expect, it } from 'vitest';
import { craftAfter } from '../../../src/logic/lantern-moth/craft';
import {
  createLantern,
  isOpen,
  lightReach,
  NOTCHES,
  notchesBetween,
  turn,
  type Lantern,
} from '../../../src/logic/lantern-moth/lantern';

const SEEDS = 200;
const FIRST_OF_EACH_CRAFT = [0, 2, 3, 4, 6, 8, 10];
const EVERY_NOTCH = Array.from({ length: NOTCHES }, (_, notch) => notch);

const lanternOf = (
  gap: number,
  gapStarts: number[],
  partners: (number | null)[] = gapStarts.map(() => null),
): Lantern => ({
  gap,
  rings: gapStarts.map((gapStart, ring) => ({ gapStart, partner: partners[ring] ?? null })),
});

const startsOf = ({ rings }: Lantern) => rings.map(({ gapStart }) => gapStart);

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function canBeOpened({ rings, gap }: Lantern): boolean {
  const covers = (gapStart: number, way: number) => (way - gapStart + 2 * NOTCHES) % NOTCHES < gap;
  return EVERY_NOTCH.some((way) =>
    rings.every(({ gapStart, partner }) => {
      if (partner === null) return true;
      const other = rings[partner]!.gapStart;
      return EVERY_NOTCH.some((by) => covers(gapStart + by, way) && covers(other - by, way));
    }),
  );
}

describe('turning', () => {
  it('turns one ring alone, over the top in both directions', () => {
    const lantern = lanternOf(3, [22, 10]);
    expect(startsOf(turn(lantern, 0, 3))).toEqual([1, 10]);
    expect(startsOf(turn(lanternOf(3, [1, 10]), 0, -3))).toEqual([22, 10]);
    expect(turn(lantern, 0, 0)).toEqual(lantern);
  });

  it('turns a partner as many notches the other way, whichever of the two is turned', () => {
    const lantern = lanternOf(3, [0, 12, 6], [1, 0, null]);
    expect(startsOf(turn(lantern, 0, 2))).toEqual([2, 10, 6]);
    expect(startsOf(turn(lantern, 1, 2))).toEqual([22, 14, 6]);
    expect(startsOf(turn(lantern, 2, 2))).toEqual([0, 12, 8]);
  });

  it('drops the further notches once a way is open, and an open lantern turns no more', () => {
    const opened = turn(lanternOf(3, [0, 12]), 1, -20);
    expect(startsOf(opened)).toEqual([0, 2]);
    expect(isOpen(opened)).toBe(true);
    expect(turn(opened, 0, 5)).toEqual(opened);
  });
});

describe('notches between two lanterns', () => {
  it.each([
    [5, 5, 0],
    [5, 8, 3],
    [23, 1, 2],
    [1, 23, 2],
  ])('from %i to %i are %i', (before, after, notches) => {
    expect(notchesBetween(lanternOf(3, [0, before]), lanternOf(3, [9, after]), 1)).toBe(notches);
  });
});

describe('the way out', () => {
  it('is open from a single shared notch on, over the top as well', () => {
    expect(isOpen(lanternOf(3, [0, 2]))).toBe(true);
    expect(isOpen(lanternOf(3, [0, 3]))).toBe(false);
    expect(isOpen(lanternOf(3, [22, 0]))).toBe(true);
    expect(isOpen(lanternOf(3, [21, 0]))).toBe(false);
  });

  it('needs one notch that every ring shares, not only neighbours', () => {
    expect(isOpen(lanternOf(3, [0, 2, 4]))).toBe(false);
    expect(isOpen(lanternOf(3, [0, 1, 2]))).toBe(true);
  });

  it('lets light fall as far as the first closed ring', () => {
    const reach = lightReach(lanternOf(3, [23, 0, 12]));
    expect(reach).toHaveLength(NOTCHES);
    expect([22, 23, 0, 1, 2, 12].map((notch) => reach[notch])).toEqual([0, 1, 2, 2, 0, 0]);
    expect(lightReach(lanternOf(3, [0, 1, 2]))[2]).toBe(3);
  });
});

describe('a new lantern', () => {
  it.each(FIRST_OF_EACH_CRAFT)('is closed and can be opened after %i moths', (freed) => {
    const craft = craftAfter(freed);
    for (let seed = 0; seed < SEEDS; seed++) {
      const lantern = createLantern(craft, seeded(seed));
      expect(lantern.rings).toHaveLength(craft.rings);
      expect(lantern.gap).toBe(craft.gap);
      expect(isOpen(lantern), `seed ${seed} is closed`).toBe(false);
      expect(canBeOpened(lantern), `seed ${seed} can be opened`).toBe(true);
    }
  });

  it('links one random pair of neighbours, or the two inner and the two outer rings', () => {
    const linksAfter = (freed: number) =>
      new Set(
        Array.from({ length: SEEDS }, (_, seed) =>
          createLantern(craftAfter(freed), seeded(seed))
            .rings.map(({ partner }) => partner ?? '-')
            .join(''),
        ),
      );
    expect(linksAfter(2)).toEqual(new Set(['---']));
    expect(linksAfter(3)).toEqual(new Set(['10-', '-21']));
    expect(linksAfter(6)).toEqual(new Set(['10--', '-21-', '--32']));
    expect(linksAfter(8)).toEqual(new Set(['1032']));
  });

  it('turns a linked outermost ring on when the random turns left a way open', () => {
    const lantern = createLantern({ rings: 4, gap: 5, pairs: 2 }, () => 0.5);
    expect(startsOf(lantern)).toEqual([22, 22, 19, 1]);
    expect(isOpen(lantern)).toBe(false);
  });

  it.each([0, 0.5, 1 - Number.EPSILON, 1])('is made when every random number is %d', (number) => {
    for (const freed of FIRST_OF_EACH_CRAFT) {
      const craft = craftAfter(freed);
      const lantern = createLantern(craft, () => number);
      expect(lantern.rings).toHaveLength(craft.rings);
      expect(isOpen(lantern)).toBe(false);
      expect(canBeOpened(lantern)).toBe(true);
      expect(startsOf(lantern).every((start) => EVERY_NOTCH.includes(start))).toBe(true);
    }
  });
});
