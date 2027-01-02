import { describe, expect, it } from 'vitest';
import {
  act,
  createRound,
  lay,
  marksAt,
  pause,
  resume,
  step,
  type Round,
} from '../../../src/logic/winter-patches/round';
import { quiltOf, rowPiece, seeded } from './support';

const playing = (...rows: string[]): Round => {
  const round = act(createRound(seeded(1)), seeded(1));
  const offers = [rowPiece(2, 0, 0), rowPiece(3, 1, 1), rowPiece(1, 2, 2)] as const;
  return { ...round, table: { ...round.table, quilt: quiltOf(...rows), offers } };
};

const CHEQUERED = ['.0.0.0.', '0.0.0.0', '.0.0.0.', '0.0.0.0', '.0.0.0.', '0.0.0.0'];

const ended = () => {
  const nearlyFull = playing('..0.0.0', ...CHEQUERED);
  const threes = [rowPiece(3), rowPiece(3), rowPiece(2)] as const;
  const round = { ...nearlyFull, table: { ...nearlyFull.table, offers: threes } };
  return lay(round, 2, { x: 0, y: 0 }, () => 0.99).round;
};

describe('phases', () => {
  it('start with the first act, which lays nothing, and an act while playing changes nothing', () => {
    const ready = createRound(seeded(1));
    const started = act(ready, seeded(2));
    expect(started).toEqual({ ...ready, phase: 'playing' });
    expect(act(started, seeded(2))).toBe(started);
    expect(step(started, 1000)).toBe(started);
  });

  it('change nothing of a paused round, and both ways back go on with the same one', () => {
    const before = playing();
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000)).toBe(paused);
    expect(lay(paused, 0, { x: 0, y: 0 }, seeded(1))).toEqual({ round: paused, happened: [] });
    expect(resume(paused)).toEqual(before);
    expect(act(paused, seeded(1))).toEqual(before);
  });

  it('pause only a round being played, and resume only a paused one', () => {
    for (const round of [createRound(seeded(1)), ended(), pause(playing())])
      expect(pause(round)).toBe(round);
    for (const round of [createRound(seeded(1)), ended(), playing()])
      expect(resume(round)).toBe(round);
  });

  it('end when no piece fits, and start afresh only half a second later', () => {
    const over = ended();
    expect(over.phase).toBe('over');
    const hurried = step(over, 499);
    expect(act(hurried, seeded(3))).toBe(hurried);
    expect(act(step(hurried, 1), seeded(3))).toEqual(createRound(seeded(3)));
  });
});

describe('laying', () => {
  it('goes on with the next table and tells what happened', () => {
    const { round, happened } = lay(playing(), 1, { x: 4, y: 6 }, seeded(1));
    expect(round).toMatchObject({ phase: 'playing', table: { laid: 1 } });
    expect(happened[0]).toMatchObject({ type: 'laid', offer: 1 });
  });

  it('keeps the round when the piece is refused', () => {
    const before = playing('0......');
    const { round, happened } = lay(before, 0, { x: 0, y: 0 }, seeded(1));
    expect(round).toBe(before);
    expect(happened).toMatchObject([{ type: 'refused', offer: 0 }]);
  });
});

describe('the marks', () => {
  const { table } = playing('00000..', '000000.');

  it('name the squares under a piece that fits and the lines it would finish', () => {
    expect(marksAt(table, 0, { x: 5, y: 0 })).toEqual({
      squares: [
        { x: 5, y: 0 },
        { x: 6, y: 0 },
      ],
      lines: [{ along: 'row', index: 0, singlePattern: true }],
    });
    expect(marksAt(table, 0, { x: 5, y: 2 })).toMatchObject({ lines: [] });
  });

  it.each([
    ['taken squares', { x: 4, y: 0 }],
    ['the edge', { x: 6, y: 3 }],
  ])('are none over %s', (_, at) => {
    expect(marksAt(table, 0, at)).toBeNull();
  });
});
