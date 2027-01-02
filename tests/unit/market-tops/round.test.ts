import { describe, expect, it } from 'vitest';
import { orderAfter } from '../../../src/logic/market-tops/market';
import {
  act,
  createRound,
  letGo,
  pause,
  press,
  resume,
  step,
  type Happening,
  type Next,
  type Round,
} from '../../../src/logic/market-tops/round';
import { degreesFromKnot, type Piece } from '../../../src/logic/market-tops/wood';
import { pieceOf, seeded } from './support';

const HALF = () => 0.5;
const PARTS = 250;

const playing = (changes: Partial<Round> = {}) => ({ ...act(createRound(HALF), HALF), ...changes });
const turning = (piece: Piece, changes: Partial<Round> = {}) =>
  playing({ stage: 'turning', stageLeftMs: 0, piece, ...changes });
const held = (piece: Piece, changes: Partial<Round> = {}) =>
  turning(piece, { chisel: 'down', ...changes });
const wait = (round: Round, ms: number) => step(round, ms, HALF).round;
const withStandingOut = (places: number, highest = 191) =>
  pieceOf(180, {
    wood: pieceOf(180).wood.map((radius, place) => (place < places ? highest : radius)),
  });
const ready = pieceOf(180);
const nearlyThin = pieceOf(151);
const beforeKnot = pieceOf(240, { knots: [90], turned: 79 });

const spoiltBy = {
  split: (spoilt = 0) => step(held(beforeKnot, { spoilt }), 10, HALF),
  thin: (spoilt = 0) => step(held(nearlyThin, { spoilt }), 10, HALF),
};

describe('phases', () => {
  it('waits when ready, and the first act mounts a piece with the chisel up', () => {
    const before = createRound(HALF);
    expect(wait(before, 1000)).toEqual(before);
    expect(press(before, HALF).round).toBe(before);
    expect(act(before, HALF)).toEqual({ ...before, phase: 'playing' });
    expect(before).toMatchObject({ stage: 'mounted', chisel: 'up', result: null });
  });

  it('changes nothing when told to act while playing', () => {
    const round = held(pieceOf(240));
    expect(act(round, HALF)).toBe(round);
  });

  it('lifts the chisel for a pause, stands still, and both ways back wait for a new press', () => {
    const { round: paused, happened } = pause(held(pieceOf(240)));
    expect(paused).toEqual({ ...turning(pieceOf(240)), phase: 'paused' });
    expect(happened).toEqual([]);
    expect(wait(paused, 5000)).toBe(paused);
    expect(press(paused, HALF).round).toBe(paused);
    expect(resume(paused)).toEqual(turning(pieceOf(240)));
    expect(act(paused, HALF)).toEqual(turning(pieceOf(240)));
  });

  it('sells a finished top when a pause lifts the chisel', () => {
    const { round, happened } = pause(held(ready));
    expect(round).toMatchObject({ phase: 'paused', stage: 'done', sold: 1 });
    expect(happened).toEqual(['sold']);
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    const over = spoiltBy.thin(2).round;
    for (const round of [createRound(HALF), over, pause(playing()).round])
      expect(pause(round).round).toBe(round);
    for (const round of [createRound(HALF), over, playing()]) expect(resume(round)).toBe(round);
  });
});

describe('the chisel', () => {
  it('cuts while it is held and not after', () => {
    const pressed = press(turning(pieceOf(240)), HALF).round;
    const cut = wait(pressed, 200);
    expect(Math.min(...cut.piece.wood)).toBeLessThan(240);
    const lifted = letGo(cut).round;
    expect(lifted).toEqual({ ...cut, chisel: 'up' });
    expect(wait(lifted, 1000).piece.wood).toEqual(cut.piece.wood);
  });

  it('can be put down on a mounted piece and cuts once it turns', () => {
    const pressed = press(playing(), HALF).round;
    const waiting = wait(pressed, 499);
    expect(waiting).toMatchObject({ stage: 'mounted', chisel: 'down' });
    expect(waiting.piece).toEqual(pressed.piece);
    expect(wait(waiting, 50).piece.wood).not.toEqual(pressed.piece.wood);
  });

  it('is not changed by a second press', () => {
    const round = held(pieceOf(240));
    expect(press(round, HALF).round).toBe(round);
  });

  it.each([
    [11, 'playing', []],
    [9, 'split', ['split']],
  ])('pressed %i degrees before a knot: %s', (degrees, _, happened) => {
    const piece = pieceOf(240, { knots: [90], turned: 90 - degrees });
    expect(press(turning(piece), HALF).happened).toEqual(happened);
  });

  it('may pass a knot when it is up', () => {
    expect(step(turning(beforeKnot), 500, HALF).happened).toEqual([]);
  });
});

describe('a sale', () => {
  it.each([
    [8, 1],
    [9, 0],
  ])('needs at most 16 degrees standing out: %i places', (places, sold) => {
    expect(letGo(held(withStandingOut(places))).round.sold).toBe(sold);
  });

  it('waits for the chisel to lift', () => {
    expect(step(held(withStandingOut(8)), 1, HALF)).toMatchObject({
      round: { sold: 0, stage: 'turning' },
      happened: [],
    });
  });

  it.each([
    [200, 3],
    [215, 2],
    [225, 1],
  ] as const)('of a top with wood up to %i gives %i coins', (highest, coins) => {
    const sold = letGo(held(withStandingOut(8, highest), { coins: 4, sold: 2 })).round;
    expect(sold).toMatchObject({ coins: 4 + coins, sold: 3, result: { kind: 'sold', coins } });
  });
});

describe('between two pieces', () => {
  it.each([
    ['a sale', letGo(held(ready)).round, 700],
    ['a split', { ...spoiltBy.split().round, stageLeftMs: 1100 }, 1100],
    ['a thin top', { ...spoiltBy.thin().round, stageLeftMs: 1100 }, 1100],
  ])('the next one is mounted after %s and turns half a second later', (_, done, ms) => {
    const shown = wait(done, ms - 1);
    expect(shown).toEqual({ ...done, stageLeftMs: 1 });
    expect(press(shown, HALF).round).toBe(shown);
    const { round: mounted, happened } = step(shown, 1, HALF);
    expect(happened).toEqual(['mounted']);
    expect(mounted).toMatchObject({ stage: 'mounted', chisel: 'up', result: null });
    expect(mounted.piece.degreesPerSecond).toBe(orderAfter(done.sold).degreesPerSecond);
    expect(wait(mounted, 499).piece).toBe(mounted.piece);
    expect(wait(mounted, 510).piece.turned).toBeGreaterThan(0);
  });

  it('no knot is at the chisel of a new piece', () => {
    const { piece } = wait(letGo(held(ready, { sold: 20 })).round, 700);
    expect(piece.knots).toHaveLength(3);
    expect(degreesFromKnot(piece, piece.turned)).toBeGreaterThanOrEqual(30);
  });
});

describe('a loss', () => {
  it.each(['split', 'thin'] as const)('by %s lifts the chisel, and the third ends it', (kind) => {
    const second = spoiltBy[kind](1);
    expect(second.happened).toEqual([kind]);
    expect(second.round).toMatchObject({
      phase: 'playing',
      stage: 'done',
      chisel: 'up',
      spoilt: 2,
      result: { kind },
    });
    expect(spoiltBy[kind](2).round).toMatchObject({ phase: 'over', spoilt: 3, result: { kind } });
  });

  it('keeps the result of a round that is over, and starts afresh half a second later', () => {
    const over = { ...spoiltBy.split(2).round, overForMs: 0, coins: 7 };
    const hurried = wait(over, 499);
    expect(hurried).toEqual({ ...over, overForMs: 499 });
    expect(act(hurried, HALF)).toBe(hurried);
    expect(press(hurried, HALF).round).toBe(hurried);
    expect(act(wait(hurried, 1), HALF)).toEqual(createRound(HALF));
  });
});

describe('one long step and many short ones', () => {
  const start = act(createRound(seeded(4)), HALF);
  const knotted = pieceOf(240, { knots: [200] });
  it.each<[string, Round, number, Happening[]]>([
    ['a mounted piece', press(start, HALF).round, 900, []],
    ['a cut', held(pieceOf(240)), 3100, []],
    ['a sold piece', letGo(held(ready)).round, 1900, ['mounted']],
    ['a piece cut too thin', held(pieceOf(190)), 7900, ['thin', 'mounted']],
    ['a split piece', held(knotted), 3100, ['split', 'mounted']],
    ['a last piece', held(knotted, { spoilt: 2 }), 1700, ['split']],
  ])('give the same round over %s', (_, before, ms, wanted) => {
    const longRandom = seeded(9);
    const shortRandom = seeded(9);
    const long = step(before, ms, longRandom);
    let short: Next = { round: before, happened: [] };
    for (let part = 0; part < PARTS; part++) {
      const { round, happened } = step(short.round, ms / PARTS, shortRandom);
      short = { round, happened: [...short.happened, ...happened] };
    }
    expect(long.happened).toEqual(wanted);
    expect(short.happened).toEqual(wanted);
    expect(shortRandom()).toBe(longRandom());
    const { piece, stageLeftMs, overForMs, ...rest } = long.round;
    expect(short.round).toMatchObject(rest);
    expect(short.round.stageLeftMs).toBeCloseTo(stageLeftMs, 6);
    expect(short.round.overForMs).toBeCloseTo(overForMs, 6);
    expect(short.round.piece.turned).toBeCloseTo(piece.turned, 6);
    expect(short.round.piece.knots).toEqual(piece.knots);
    piece.wood.forEach((radius, place) =>
      expect(short.round.piece.wood[place]).toBeCloseTo(radius, 6),
    );
  });
});
