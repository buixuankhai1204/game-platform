import { describe, expect, it } from 'vitest';
import {
  advance,
  levelReached,
  startGame,
  startLoading,
  type Game,
} from '../../../src/logic/hens/game';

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
    [1, 5],
    [2, 6],
    [25, 29],
    [26, 30],
    [27, 30],
  ])('gives level %i its %i hens', (level, hens) => {
    expect(startGame(level).round.hens).toBe(hens);
  });

  it.each([
    ['won', [1, 2, 3, 4, 5, 6], 3],
    ['lost', [1, 1], 2],
  ])('once %s, a press half a second on starts the next round', (name, hens, level) => {
    const over = pickAll(startGame(2), hens);
    const end = hens.length - 1;
    expect(over.name).toBe(name);
    expect(levelReached(over)).toBe(level);
    expect(advance(over, { type: 'pick', hen: 1, time: end + 0.4 })).toBe(over);
    expect(advance(over, { type: 'press', time: end })).toBe(over);
    expect(advance(over, { type: 'press', time: end + 0.49 })).toBe(over);
    expect(advance(over, { type: 'press', time: end + 0.5 })).toEqual(startGame(level));
  });

  it('plays only once the farm has loaded', () => {
    const loading = startLoading(2);
    expect(loading).toMatchObject({ name: 'loading', level: 2 });
    expect(advance(loading, { type: 'press', time: 9 })).toBe(loading);
    expect(advance(loading, { type: 'pick', hen: 1, time: 9 })).toBe(loading);
    expect(advance(loading, { type: 'loaded' })).toEqual(startGame(2));
  });

  it('tries again on a press after a failed load', () => {
    const failed = advance(startLoading(2), { type: 'loadFailed' });
    expect(failed.name).toBe('loadFailed');
    expect(advance(failed, { type: 'pick', hen: 1, time: 9 })).toBe(failed);
    expect(advance(failed, { type: 'press', time: 9 })).toEqual(startLoading(2));
  });
});
