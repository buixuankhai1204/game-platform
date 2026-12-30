import { describe, expect, it } from 'vitest';
import {
  advance,
  escapeMeans,
  levelReached,
  soundAfter,
  startGame,
  startLoading,
  takesPress,
  type Game,
  type Panel,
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
    expect([end, end + 0.49, end + 0.5].map((time) => takesPress(over, time))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('comes home once the farm has loaded', () => {
    const loading = startLoading(2);
    expect(loading).toMatchObject({ name: 'loading', level: 2 });
    expect(advance(loading, { type: 'press', time: 9 })).toBe(loading);
    expect(advance(loading, { type: 'pick', hen: 1, time: 9 })).toBe(loading);
    expect(advance(loading, { type: 'play', level: 2 })).toBe(loading);
    expect(advance(loading, { type: 'loaded' })).toEqual({ ...startGame(2), name: 'home' });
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

  it('starts the same level again, which nothing else can', () => {
    expect(advance(paused, { type: 'restart' })).toEqual(startGame(2));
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

describe('the way home', () => {
  const paused = advance(startGame(2), { type: 'pause' });
  const won = pickAll(startGame(1), [1, 2, 3, 4, 5]);
  const lost = pickAll(startGame(1), [1, 1]);
  const homeAt = (time: number) => ({ type: 'home', level: 3, time }) as const;
  const home = { ...startGame(3), name: 'home' };

  it('gives a paused round up for the level reached', () => {
    expect(advance(paused, homeAt(0))).toEqual(home);
  });

  it.each([
    ['won', won, 4],
    ['lost', lost, 1],
  ])('leads from a %s round half a second after its end', (name, over, end) => {
    expect(over.name).toBe(name);
    expect(advance(over, homeAt(end + 0.49))).toBe(over);
    expect(advance(over, homeAt(end + 0.5))).toEqual(home);
  });

  it('is closed while a round is played, settings are open or the farm loads', () => {
    const settings = advance(paused, { type: 'open', panel: 'settings' });
    for (const game of [startGame(2), settings, startLoading(2)]) {
      expect(advance(game, homeAt(9))).toBe(game);
    }
  });

  it('is what Escape means once a round is over, and only then', () => {
    const settings = advance(paused, { type: 'open', panel: 'settings' });
    const meanings = [startGame(2), paused, settings, won, lost, startLoading(2)].map(escapeMeans);
    expect(meanings).toEqual(['pause', 'press', 'back', 'home', 'home', 'back']);
  });
});

describe('home', () => {
  const home = advance(startLoading(3), { type: 'loaded' });
  const back = { type: 'back' } as const;
  const panels: Panel[] = ['levels', 'settings', 'howTo', 'credits'];
  const others = [
    { type: 'press', time: 9 },
    { type: 'pick', hen: 1, time: 9 },
    { type: 'pause' },
    { type: 'restart' },
  ] as const;

  it('starts a round of the level it is given, and only that starts one', () => {
    expect(advance(home, { type: 'play', level: 3 })).toEqual(startGame(3));
    for (const event of [...others, back]) expect(advance(home, event)).toBe(home);
  });

  it.each(panels)('opens %s, where nothing but back closes it', (panel) => {
    const opened = advance(home, { type: 'open', panel });
    expect(opened).toEqual({ ...home, panel });
    for (const event of others) expect(advance(opened, event)).toBe(opened);
    expect(advance(opened, { type: 'open', panel: 'credits' })).toBe(opened);
    expect(advance(opened, back)).toEqual(home);
  });

  it('starts a chosen level from the levels, and from no other panel', () => {
    for (const panel of panels) {
      const opened = advance(home, { type: 'open', panel });
      const chosen = advance(opened, { type: 'play', level: 1 });
      if (panel === 'levels') expect(chosen).toEqual(startGame(1));
      else expect(chosen).toBe(opened);
    }
  });

  it('is not needed for the settings of a paused round, which lead back to it', () => {
    const paused = advance(startGame(2), { type: 'pause' });
    const settings = advance(paused, { type: 'open', panel: 'settings' });
    expect(settings).toEqual({ ...paused, panel: 'settings' });
    for (const event of others) expect(advance(settings, event)).toBe(settings);
    expect(advance(settings, back)).toEqual(paused);
    for (const panel of ['levels', 'howTo', 'credits'] as const) {
      expect(advance(paused, { type: 'open', panel })).toBe(paused);
    }
  });

  it('takes no menu event while a round is played', () => {
    const playing = startGame(2);
    for (const event of [
      { type: 'play', level: 1 },
      { type: 'open', panel: 'settings' },
      back,
    ] as const) {
      expect(advance(playing, event)).toBe(playing);
    }
  });
});
