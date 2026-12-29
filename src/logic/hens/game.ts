import { hasPassed, outcome, pick, startRound, type Outcome, type Round } from './picking';
import { hensIn, ROUND_OVER_WAIT_SECONDS } from './rules';

export interface Game {
  name: Outcome | 'paused' | 'loading' | 'loadFailed';
  level: number;
  round: Round;
  endedAt: number | null;
}

export type GameEvent =
  | { type: 'pick'; hen: number; time: number }
  | { type: 'press'; time: number }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'loaded' }
  | { type: 'loadFailed' };

export function startGame(level: number): Game {
  return { name: 'playing', level, round: startRound(hensIn(level)), endedAt: null };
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

export function advance(game: Game, event: GameEvent): Game {
  if (game.name === 'loading') {
    if (event.type === 'loaded') return { ...game, name: 'playing' };
    return event.type === 'loadFailed' ? { ...game, name: 'loadFailed' } : game;
  }
  if (game.name === 'loadFailed') {
    return event.type === 'press' ? { ...game, name: 'loading' } : game;
  }
  if (game.name === 'paused') {
    if (event.type === 'press') return { ...game, name: 'playing' };
    return event.type === 'restart' ? startGame(1) : game;
  }
  if (event.type === 'pause') return game.name === 'playing' ? { ...game, name: 'paused' } : game;
  if (event.type === 'loaded' || event.type === 'loadFailed' || event.type === 'restart') {
    return game;
  }
  if (event.type === 'press') {
    const over =
      game.endedAt !== null && hasPassed(ROUND_OVER_WAIT_SECONDS, game.endedAt, event.time);
    return over ? startGame(levelReached(game)) : game;
  }
  const round = pick(game.round, event.hen, event.time);
  if (round === game.round) return game;
  const name = outcome(round);
  return { ...game, name, round, endedAt: name === 'playing' ? null : event.time };
}
