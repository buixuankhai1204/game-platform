import { describe, expect, it } from 'vitest';
import { orderAfter } from '../../../src/logic/market-tops/market';
import {
  BLADE_DEGREES,
  coinsFor,
  createPiece,
  DEGREES_A_PLACE,
  degreesFromKnot,
  degreesStandingOut,
  GAP_REACH,
  isCounted,
  isFinished,
  PLACES,
  turn,
  type Chisel,
  type Piece,
} from '../../../src/logic/market-tops/wood';
import { pieceOf, seeded } from './support';

const STEPS_OF_DIFFICULTY = [0, 1, 4, 9, 30];
const AROUND = 360;
const HALF_A_BLADE = BLADE_DEGREES / 2;

const piecesAfter = (sold: number, firstSeed = 0, count = 200) =>
  Array.from({ length: count }, (_, index) =>
    createPiece(orderAfter(sold), seeded(firstSeed + index)),
  );
const around = (degrees: number) => ((degrees % AROUND) + AROUND) % AROUND;
const at = (piece: Piece, turned: number): Piece => ({ ...piece, turned: around(turned) });
const knotDistances = ({ knots }: Piece) =>
  knots.map((knot, index) => around(knots[(index + 1) % knots.length]! - knot) || AROUND);

function turnInSteps(piece: Piece, degrees: number, step: number, chisel: Chisel = 'down') {
  let now = piece;
  for (let index = 0; index < Math.round(degrees / step); index++) {
    const { piece: next, spoilt } = turn(now, step, chisel);
    if (spoilt) {
      const afterDegrees = index * step + spoilt.afterDegrees;
      return { piece: next, spoilt: { ...spoilt, afterDegrees } };
    }
    now = next;
  }
  return { piece: now, spoilt: null };
}

describe('a cut', () => {
  it.each([
    ['whole', -4, 8, 18],
    ['by half', -4, 4, 9],
    ['by half, begun on it', 0, 4, 9],
    ['twice', -4, AROUND + 8, 36],
  ])('takes wood from a place the blade passes %s', (_, from, degrees, taken) => {
    const { piece } = turn(at(pieceOf(240), from), degrees, 'down');
    expect(piece.wood[0]).toBeCloseTo(240 - taken, 6);
    expect(piece.wood[90]).toBe(240 - Math.floor(degrees / AROUND) * 18);
  });

  it('takes nothing with the chisel up, and the wood turns on', () => {
    const piece = at(pieceOf(240, { knots: [20] }), 300);
    expect(turn(piece, 100, 'up')).toEqual({ piece: { ...piece, turned: 40 }, spoilt: null });
  });

  it.each([
    ['slow', 0],
    ['fast', 30],
  ])('leaves a %s piece the same after one long turn as after many frames', (_, sold) => {
    const fresh = createPiece({ ...orderAfter(sold), knots: 0 }, seeded(7));
    const inFrames = turnInSteps(fresh, 500, fresh.degreesPerSecond / 60);
    const turned = Math.round((500 * 60) / fresh.degreesPerSecond) * (fresh.degreesPerSecond / 60);
    const atOnce = turn(fresh, turned, 'down');
    expect(inFrames.piece.turned).toBeCloseTo(atOnce.piece.turned, 6);
    inFrames.piece.wood.forEach((radius, place) =>
      expect(radius).toBeCloseTo(atOnce.piece.wood[place]!, 6),
    );
  });

  it.each([
    ['thin', 0],
    ['split', 4],
  ])('makes a piece %s at the same degree in one long turn as in short ones', (kind, sold) => {
    const fresh = createPiece(orderAfter(sold), seeded(3));
    const atOnce = turn(fresh, 5000, 'down');
    const inSteps = turnInSteps(fresh, 5000, 0.7);
    expect(atOnce.spoilt?.kind).toBe(kind);
    expect(inSteps.spoilt?.kind).toBe(kind);
    expect(inSteps.spoilt?.afterDegrees).toBeCloseTo(atOnce.spoilt!.afterDegrees, 5);
    inSteps.piece.wood.forEach((radius, place) =>
      expect(radius).toBeCloseTo(atOnce.piece.wood[place]!, 5),
    );
  });
});

describe('a spoilt piece', () => {
  it('is too thin below the inner edge of the ring, and not at it', () => {
    const piece = at(pieceOf(168), -4);
    expect(turn(piece, 200, 'down').spoilt).toBeNull();
    const reached = turnInSteps(piece, 359, 1).piece;
    expect(reached.wood[0]).toBeCloseTo(piece.inner, 6);
    const { piece: spoiltPiece, spoilt } = turn(reached, 2, 'down');
    expect(spoilt?.kind).toBe('thin');
    expect(spoilt?.afterDegrees).toBeCloseTo(1, 6);
    expect(Math.min(...spoiltPiece.wood)).toBeCloseTo(piece.inner, 6);
  });

  it.each([-11, 11])('is not split by a chisel pressed on %i degrees from a knot', (away) => {
    expect(turn(at(pieceOf(240, { knots: [80] }), 80 + away), 0.9, 'down').spoilt).toBeNull();
  });

  it.each([-9, 9])('splits at once when pressed on %i degrees from a knot', (away) => {
    const pressed = turn(at(pieceOf(240, { knots: [80] }), 80 + away), 1, 'down');
    expect(pressed.spoilt).toEqual({ kind: 'split', afterDegrees: 0 });
  });

  it('splits when a hold reaches a knot, also over the start of the turn', () => {
    const held = turn(at(pieceOf(240, { knots: [5] }), 340), 90, 'down');
    expect(held.spoilt).toEqual({ kind: 'split', afterDegrees: 15 });
    expect(held.piece.turned).toBe(355);
  });

  it('is what came first when a knot and the inner edge lie in one turn', () => {
    const kindAt = (radius: number) =>
      turn(at(pieceOf(radius, { knots: [80] }), 0), 300, 'down').spoilt?.kind;
    expect([kindAt(160), kindAt(240)]).toEqual(['thin', 'split']);
  });
});

describe('the finished top', () => {
  const standingOut = (places: number, changes: Partial<Piece> = {}) => {
    const piece = pieceOf(190, changes);
    return { ...piece, wood: piece.wood.map((radius, place) => (place < places ? 191 : radius)) };
  };

  it('may have 16 degrees standing out of the ring, and not 18', () => {
    expect([8, 9].map((places) => degreesStandingOut(standingOut(places)))).toEqual([16, 18]);
    expect([8, 9].map((places) => isFinished(standingOut(places)))).toEqual([true, false]);
  });

  it('counts wood from 38 degrees beside a knot, also over the start of the turn', () => {
    const piece = pieceOf(191, { knots: [350] });
    expect([13, 14, 155, 156, 157].map((place) => isCounted(piece, place))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it.each([
    [30, 3],
    [31, 2],
    [40, 2],
    [41, 1],
  ])('with %i units between its highest and lowest wood earns %i coins', (unevenness, coins) => {
    const piece = pieceOf(190, { knots: [180] });
    const wood = piece.wood.map((radius, place) => {
      if (place === 90) return radius - 60;
      return place === 0 ? radius - unevenness : radius;
    });
    expect(coinsFor({ ...piece, wood })).toBe(coins);
  });
});

describe.each(STEPS_OF_DIFFICULTY)('200 new pieces after %i sold', (sold) => {
  const order = orderAfter(sold);

  it('stand out of the ring all round and are as rough as ordered', () => {
    for (const piece of piecesAfter(sold)) {
      expect(Math.min(...piece.wood)).toBeGreaterThan(piece.outer);
      expect(Math.max(...piece.wood)).toBeLessThanOrEqual(300);
      const mean = piece.wood.reduce((sum, radius) => sum + radius, 0) / PLACES;
      const furthest = Math.max(...piece.wood.map((radius) => Math.abs(radius - mean)));
      expect(furthest).toBeCloseTo(order.roughness, 6);
      expect(piece.outer - piece.inner).toBeCloseTo(order.ringWidth, 6);
      expect(piece.knots).toHaveLength(order.knots);
    }
  });

  it('leave time to lift the chisel at a knot and to cut before the next one', () => {
    const ms = (degrees: number) => (degrees / order.degreesPerSecond) * 1000;
    for (const piece of piecesAfter(sold)) {
      const distances = knotDistances(piece);
      expect(Math.min(AROUND, ...distances)).toBeGreaterThanOrEqual(110 - 1e-9);
      if (piece.knots.length === 0) continue;
      expect(piece.turned - piece.knots[0]! + AROUND).toBe(30);
      expect(distances[0]).toBe(Math.max(...distances));
      expect(ms(2 * GAP_REACH)).toBeGreaterThanOrEqual(400);
      expect(ms(Math.min(...distances) - 2 * GAP_REACH)).toBeGreaterThanOrEqual(300);
      for (const knot of piece.knots) {
        const late = turn(at(piece, knot - GAP_REACH), 2 * GAP_REACH, 'down').spoilt!.afterDegrees;
        const early = GAP_REACH - 10.01;
        expect(turn(at(piece, knot + GAP_REACH - early), early, 'down').spoilt).toBeNull();
        expect(2 * GAP_REACH - late - early).toBeLessThanOrEqual(GAP_REACH);
      }
    }
  });

  it.each([0, 50, 100, 150])(
    'are all sold, from seed %i, by a player who never enters a gap, well clear of the inner edge',
    (first) => {
      for (const fresh of piecesAfter(sold, first, 50)) {
        const top = playedWithCare(fresh);
        expect(top && isFinished(top)).toBe(true);
        expect(Math.min(...top!.wood) - top!.inner).toBeGreaterThanOrEqual(10);
      }
    },
  );
});

describe('at the fastest', () => {
  const hand = (piece: Piece, knot: number, lateMs: number, earlyMs: number) => {
    const degrees = (ms: number) => (ms / 1000) * piece.degreesPerSecond;
    const held = turn(at(piece, knot - GAP_REACH), degrees(lateMs), 'down');
    const pressed = turn(at(piece, knot + GAP_REACH - degrees(earlyMs)), 1, 'down');
    return [held.spoilt?.kind, pressed.spoilt?.kind];
  };

  it('a hand 130 ms late or early never splits a top, and one of 140 ms does', () => {
    for (const piece of piecesAfter(30))
      for (const knot of piece.knots) {
        expect(hand(piece, knot, 130, 130)).toEqual([undefined, undefined]);
        expect(hand(piece, knot, 140, 140)).toEqual(['split', 'split']);
      }
  });
});

describe('a piece made of the lowest and highest random numbers', () => {
  it.each([0, 1 - Number.EPSILON])('is whole at %d', (number) => {
    for (const sold of STEPS_OF_DIFFICULTY) {
      const piece = createPiece(orderAfter(sold), () => number);
      expect(piece.wood.every((radius) => radius > piece.outer && radius <= 300)).toBe(true);
      expect(Math.min(AROUND, ...knotDistances(piece))).toBeGreaterThanOrEqual(110 - 1e-9);
      expect(playedWithCare(piece)).not.toBeNull();
    }
  });
});

function playedWithCare(fresh: Piece): Piece | null {
  const isBladeClear = fresh.wood.map(
    (_, place) => degreesFromKnot(fresh, place * DEGREES_A_PLACE) >= GAP_REACH + HALF_A_BLADE,
  );
  const counted = fresh.wood.map((_, place) => isCounted(fresh, place));
  let piece = fresh;
  let turnedWithChiselUp = 0;
  for (let look = 0; look < 12 * PLACES; look++) {
    const { wood, outer } = piece;
    const standsOut = (place: number) => counted[place] && wood[place]! > outer;
    const [before, under, after] = [look - 1, look, look + 1].map((p) => (p + PLACES) % PLACES);
    const needsACut = standsOut(before!) || standsOut(under!) || standsOut(after!);
    if (!needsACut || !isBladeClear[under!] || !isBladeClear[after!]) {
      if (turnedWithChiselUp === 0 && isFinished(piece)) return piece;
      turnedWithChiselUp += DEGREES_A_PLACE;
      continue;
    }
    const pressed = turn(piece, turnedWithChiselUp, 'up').piece;
    const held = turn(pressed, DEGREES_A_PLACE, 'down');
    if (held.spoilt) return null;
    piece = held.piece;
    turnedWithChiselUp = 0;
  }
  return null;
}
