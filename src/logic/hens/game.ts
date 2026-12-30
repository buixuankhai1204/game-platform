import { hasPassed, outcome, pick, startRound, type Outcome, type Round } from './picking';
import { hensIn, ROUND_OVER_WAIT_SECONDS } from './rules';

export type Panel = 'levels' | 'settings' | 'howTo' | 'credits';

export interface Game {
  name: Outcome | 'paused' | 'loading' | 'loadFailed' | 'home';
  panel: Panel | null;
  level: number;
  round: Round;
  endedAt: number | null;
}

export type GameEvent =
  | { type: 'pick'; hen: number; time: number }
  | { type: 'press'; time: number }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'play'; level: number }
  | { type: 'open'; panel: Panel }
  | { type: 'back' }
  | { type: 'home'; level: number; time: number }
  | { type: 'loaded' }
  | { type: 'loadFailed' };

export function startGame(level: number): Game {
  return {
    name: 'playing',
    panel: null,
    level,
    round: startRound(hensIn(level)),
    endedAt: null,
  };
}

export function startLoading(level: number): Game {
  return { ...startGame(level), name: 'loading' };
}

export function levelReached(game: Game): number {
  return game.name === 'won' ? game.level + 1 : game.level;
}

export function soundAfter(before: Game, event: GameEvent, after: Game) {
  if (event.type !== 'pick' || after.round === before.round) return null;
  if (after.name === 'won') return 'win';
  return after.name === 'lost' ? 'lose' : 'pick';
}

export function escapeMeans(game: Game): 'back' | 'pause' | 'press' | 'home' {
  if (game.panel) return 'back';
  if (game.name === 'playing') return 'pause';
  if (game.name === 'paused') return 'press';
  return game.name === 'won' || game.name === 'lost' ? 'home' : 'back';
}

export const takesPress = ({ endedAt }: Game, time: number) =>
  endedAt === null || hasPassed(ROUND_OVER_WAIT_SECONDS, endedAt, time);

const homeAt = (level: number): Game => ({ ...startGame(level), name: 'home' });

export function advance(game: Game, event: GameEvent): Game {
  if (game.name === 'loading') {
    if (event.type === 'loaded') return { ...game, name: 'home' };
    return event.type === 'loadFailed' ? { ...game, name: 'loadFailed' } : game;
  }
  if (game.name === 'loadFailed') {
    return event.type === 'press' ? { ...game, name: 'loading' } : game;
  }
  if (game.panel) {
    if (event.type === 'back') return { ...game, panel: null };
    return event.type === 'play' && game.panel === 'levels' ? startGame(event.level) : game;
  }
  if (game.name === 'home') {
    if (event.type === 'play') return startGame(event.level);
    return event.type === 'open' ? { ...game, panel: event.panel } : game;
  }
  if (game.name === 'paused') {
    if (event.type === 'open' && event.panel === 'settings') {
      return { ...game, panel: event.panel };
    }
    if (event.type === 'press') return { ...game, name: 'playing' };
    if (event.type === 'home') return homeAt(event.level);
    return event.type === 'restart' ? startGame(game.level) : game;
  }
  if (event.type === 'pause') return game.name === 'playing' ? { ...game, name: 'paused' } : game;
  if (event.type === 'press' || event.type === 'home') {
    if (game.name === 'playing' || !takesPress(game, event.time)) return game;
    return event.type === 'home' ? homeAt(event.level) : startGame(levelReached(game));
  }
  if (event.type !== 'pick') return game;
  const round = pick(game.round, event.hen, event.time);
  if (round === game.round) return game;
  const name = outcome(round);
  return { ...game, name, round, endedAt: name === 'playing' ? null : event.time };
}
