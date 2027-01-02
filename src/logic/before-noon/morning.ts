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
