import { describe, expect, it } from 'vitest';
import { advance, startGame, type Game } from '../../../src/logic/hens/game';

function pickAll(game: Game, hens: number[]): Game {
  return hens.reduce((now, hen, i) => advance(now, { type: 'pick', hen, time: i }), game);
}

describe('a game', () => {
  it('starts a level with its number of hens', () => {
    expect(startGame(3)).toMatchObject({ name: 'playing', level: 3, round: { hens: 7 } });
  });

  it('is won by picking every hen once', () => {
    expect(pickAll(startGame(1), [1, 2, 3, 4]).name).toBe('playing');
    expect(pickAll(startGame(1), [1, 2, 3, 4, 5])).toMatchObject({ name: 'won', endedAt: 4 });
  });

  it('is lost by picking a hen twice', () => {
    expect(pickAll(startGame(1), [1, 1])).toMatchObject({
      name: 'lost',
      endedAt: 1,
      round: { repeated: 1 },
    });
  });

  it('takes no more picks once won', () => {
    const won = pickAll(startGame(1), [1, 2, 3, 4, 5]);
    expect(advance(won, { type: 'pick', hen: 1, time: 100 })).toBe(won);
  });

  it('is not restarted by a press while playing', () => {
    const game = pickAll(startGame(2), [1]);
    expect(advance(game, { type: 'press', time: 100 })).toBe(game);
  });

  it.each([
    ['won', [1, 2, 3, 4, 5, 6]],
    ['lost', [1, 1]],
  ])('%s starts the same level again, after half a second', (name, hens) => {
    const over = pickAll(startGame(2), hens);
    const end = hens.length - 1;
    expect(over.name).toBe(name);
    expect(advance(over, { type: 'pick', hen: 1, time: end + 0.4 })).toBe(over);
    expect(advance(over, { type: 'press', time: end })).toBe(over);
    expect(advance(over, { type: 'press', time: end + 0.49 })).toBe(over);
    expect(advance(over, { type: 'press', time: end + 0.5 })).toEqual(startGame(2));
  });
});
