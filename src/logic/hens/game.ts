import { hasPassed, outcome, pick, startRound, type Outcome, type Round } from './picking';
import { hensIn, ROUND_OVER_WAIT_SECONDS } from './rules';

export interface Game {
  name: Outcome;
  level: number;
  round: Round;
  endedAt: number | null;
}

export type GameEvent =
  { type: 'pick'; hen: number; time: number } | { type: 'press'; time: number };

export function startGame(level: number): Game {
  return { name: 'playing', level, round: startRound(hensIn(level)), endedAt: null };
}

export function levelReached(game: Game): number {
  return game.name === 'won' ? game.level + 1 : game.level;
}

export function advance(game: Game, event: GameEvent): Game {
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
