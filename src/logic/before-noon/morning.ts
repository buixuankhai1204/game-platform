const NOON_MS = 90_000;
const SHORTEST_SIGN_AT_MS = 180_000;
const ONE_MORE_BEAM_EACH_MS = 30_000;
const MOST_BEAMS = 3;

export interface Morning {
  readonly announceMs: number;
  readonly breathMs: number;
  readonly halfWidth: number;
  readonly mostBeams: number;
  readonly steepest: number;
  readonly speed: number;
}

export function morningAt(playedMs: number): Morning {
  const toNoon = Math.min(1, playedMs / NOON_MS);
  const pastNoon = Math.min(1, Math.max(0, playedMs - NOON_MS) / (SHORTEST_SIGN_AT_MS - NOON_MS));
  return {
    announceMs: 1700 - 900 * toNoon - 200 * pastNoon,
    breathMs: 700 - 550 * toNoon,
    halfWidth: 12 + 24 * toNoon,
    mostBeams: Math.min(MOST_BEAMS, 1 + Math.floor(playedMs / ONE_MORE_BEAM_EACH_MS)),
    steepest: ((18 + 42 * toNoon) * Math.PI) / 180,
    speed: 500 + 300 * toNoon,
  };
}

const MS_IN_SECOND = 1000;
const FIRST_SPEED = morningAt(0).speed / MS_IN_SECOND;
const NOON_SPEED = morningAt(NOON_MS).speed / MS_IN_SECOND;
const FASTER_EACH_MS = (NOON_SPEED - FIRST_SPEED) / NOON_MS;

export const sunAt = (playedMs: number): number => Math.min(1, playedMs / NOON_MS);

export function rolledAt(playedMs: number): number {
  const climbing = Math.min(playedMs, NOON_MS);
  const untilNoon = FIRST_SPEED * climbing + (FASTER_EACH_MS * climbing ** 2) / 2;
  return untilNoon + NOON_SPEED * (playedMs - climbing);
}

export function msWhenRolled(units: number): number {
  const pastNoon = units - rolledAt(NOON_MS);
  if (pastNoon >= 0) return NOON_MS + pastNoon / NOON_SPEED;
  return (Math.sqrt(FIRST_SPEED ** 2 + 2 * FASTER_EACH_MS * units) - FIRST_SPEED) / FASTER_EACH_MS;
}
