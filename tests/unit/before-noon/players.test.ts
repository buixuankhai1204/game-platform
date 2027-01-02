import { expect, it } from 'vitest';
import { BALL_RADIUS, distanceFromMiddleLine } from '../../../src/logic/before-noon/ball';
import { LEFTMOST, RIGHTMOST } from '../../../src/logic/before-noon/beams';
import { act, createRound, steerBy, step, type Round } from '../../../src/logic/before-noon/round';

const STEP_MS = 1000 / 30;
const ROUNDS = 30;
const SECONDS_AT_MOST = 200;
const SAFE_GAP = 12;
const PLACES = Array.from({ length: 55 }, (_, nth) => LEFTMOST + nth * 10);

interface Player {
  readonly reactsInMs: number;
  readonly unitsOff: number;
  readonly unitsInASecond: number;
}

function seeded(seed: number): () => number {
  let state = seed * 7_919_317;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

function nearestClearPlace({ x, announced }: Round): number {
  const costOf = (place: number) => {
    const gaps = announced!.beams.map(
      (beam) => distanceFromMiddleLine(beam, { x: place, y: 0 }) - beam.halfWidth - BALL_RADIUS,
    );
    return 20 * Math.max(0, SAFE_GAP - Math.min(...gaps)) + Math.abs(place - x);
  };
  return PLACES.reduce((best, place) => (costOf(place) < costOf(best) ? place : best));
}

function secondsPlayed({ reactsInMs, unitsOff, unitsInASecond }: Player, seed: number): number {
  const random = seeded(seed);
  const aim = seeded(seed + 1000);
  const farthest = (unitsInASecond * STEP_MS) / 1000;
  let round = act(createRound());
  let goal = round.x;
  let decidedOn = -1;
  while (round.phase === 'playing' && round.playedMs < SECONDS_AT_MOST * 1000) {
    const { announced, strikes } = round;
    const seenForMs = announced ? announced.totalMs - announced.leftMs : 0;
    if (announced && decidedOn < strikes && seenForMs >= reactsInMs) {
      decidedOn = strikes;
      goal = nearestClearPlace(round) + (2 * aim() - 1) * unitsOff;
      goal = Math.min(RIGHTMOST, Math.max(LEFTMOST, goal));
    }
    const next = round.x + Math.min(farthest, Math.max(-farthest, goal - round.x));
    round = step(steerBy(round, next - round.target), STEP_MS, random).round;
  }
  return round.playedMs / 1000;
}

function middleCase(player: Player): number {
  const rounds = Array.from({ length: ROUNDS }, (_, nth) => secondsPlayed(player, nth + 1));
  return rounds.sort((one, other) => one - other)[ROUNDS / 2]!;
}

it.each([
  ['a newcomer about half a minute', 1000, 110, 700, 30, 50],
  ['a practised player one to two minutes, past noon', 550, 45, 1100, 60, 125],
])('lets %s', (_, reactsInMs, unitsOff, unitsInASecond, least, most) => {
  const seconds = middleCase({ reactsInMs, unitsOff, unitsInASecond });
  expect(seconds).toBeGreaterThan(least);
  expect(seconds).toBeLessThan(most);
});
