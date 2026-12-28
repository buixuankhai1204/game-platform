import { describe, expect, it } from 'vitest';
import {
  advance,
  levelReached,
  soundAfter,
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

  it('is heard on a pick, a win and a loss, and on nothing else', () => {
    const heard = (hens: number[], hen: number, time: number) => {
      const before = pickAll(startGame(1), hens);
      const event = { type: 'pick', hen, time } as const;
      return soundAfter(before, event, advance(before, event));
    };
    expect(heard([], 1, 0)).toBe('pick');
    expect(heard([1, 2, 3, 4], 5, 9)).toBe('win');
    expect(heard([1], 1, 9)).toBe('lose');
    expect(heard([1], 2, 0.1)).toBeNull();
    const won = pickAll(startGame(1), [1, 2, 3, 4, 5]);
    const press = { type: 'press', time: 9 } as const;
    expect(soundAfter(won, press, advance(won, press))).toBeNull();
  });

  it('tries again on a press after a failed load', () => {
    const failed = advance(startLoading(2), { type: 'loadFailed' });
    expect(failed.name).toBe('loadFailed');
    expect(advance(failed, { type: 'pick', hen: 1, time: 9 })).toBe(failed);
    expect(advance(failed, { type: 'press', time: 9 })).toEqual(startLoading(2));
  });
});

describe('pause', () => {
  const paused = advance(startGame(2), { type: 'pause' });
  const press = { type: 'press', time: 0 } as const;

  it('stops a round, and a press goes on with the same one', () => {
    expect(paused.name).toBe('paused');
    const resumed = advance(paused, press);
    expect(resumed.name).toBe('playing');
    expect(resumed.round).toBe(paused.round);
  });

  it('takes no pick and no second pause', () => {
    expect(advance(paused, { type: 'pick', hen: 0, time: 1 })).toBe(paused);
    expect(advance(paused, { type: 'pause' })).toBe(paused);
  });

  it('can start over from level 1, which nothing else can', () => {
    expect(advance(paused, { type: 'restart' })).toEqual(startGame(1));
    const playing = startGame(2);
    expect(advance(playing, { type: 'restart' })).toBe(playing);
  });

  it('does nothing while loading, after a failed load or once the round is over', () => {
    const failed = advance(startLoading(1), { type: 'loadFailed' });
    const lost = [0, 1].reduce(
      (game, time) => advance(game, { type: 'pick', hen: 0, time }),
      startGame(1),
    );
    expect(lost.name).toBe('lost');
    for (const game of [startLoading(1), failed, lost]) {
      expect(advance(game, { type: 'pause' })).toBe(game);
    }
  });
});
