import { expect, it } from 'vitest';
import { play, playerWith, pressesAtRandom, type Played, type Skill } from './players';
import { seeded } from './seeded';

const NEWCOMER: Skill = {
  reactsAfterMs: 450,
  aimsOffBy: 70,
  misjudges: 0.5,
  pressesAtLeastMs: 250,
  looksAfterMs: 1300,
  sparesMs: 900,
};
const PRACTISED: Skill = {
  reactsAfterMs: 250,
  aimsOffBy: 25,
  misjudges: 0.15,
  pressesAtLeastMs: 120,
  looksAfterMs: 500,
  sparesMs: 1500,
};
const ROUNDS = Array.from({ length: 30 }, (_, seed) => seed);

function middleCase(rounds: readonly Played[], of: 'joined' | 'seconds'): number {
  const values = rounds.map((round) => round[of]).sort((one, other) => one - other);
  return ((values[14] ?? NaN) + (values[15] ?? NaN)) / 2;
}

const playedBy = (skill: Skill) =>
  ROUNDS.map((seed) => play(playerWith(skill, seeded(seed + 500_000)), seed));

it('a newcomer plays for 30 to 75 seconds', () => {
  const seconds = middleCase(playedBy(NEWCOMER), 'seconds');
  expect(seconds).toBeGreaterThan(30);
  expect(seconds).toBeLessThan(75);
});

it('a practised player plays for 60 to 140 seconds', () => {
  const seconds = middleCase(playedBy(PRACTISED), 'seconds');
  expect(seconds).toBeGreaterThan(60);
  expect(seconds).toBeLessThan(140);
});

it('pressing at random joins fewer than 3 flocks', () => {
  const rounds = ROUNDS.map((seed) => play(pressesAtRandom(seeded(seed + 500_000)), seed));
  expect(middleCase(rounds, 'joined')).toBe(0);
  expect(rounds.filter(({ joined }) => joined >= 3).length).toBeLessThanOrEqual(6);
});
