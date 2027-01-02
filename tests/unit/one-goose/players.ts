import {
  GAIN,
  hasGapBehind,
  LOSS,
  msToCloud,
  placeOf,
  TICK_MS,
  TICKS_PER_SECOND,
  type Flight,
  type Flock,
} from '../../../src/logic/one-goose/flight';
import { act, createRound, hold, step, type Round } from '../../../src/logic/one-goose/round';
import { gapAfter } from '../../../src/logic/one-goose/steady';
import { seeded } from './seeded';

type Random = () => number;
type Button = (round: Round) => boolean;

export interface Skill {
  readonly reactsAfterMs: number;
  readonly aimsOffBy: number;
  readonly misjudges: number;
  readonly pressesAtLeastMs: number;
  readonly looksAfterMs: number;
  readonly sparesMs: number;
}

export interface Played {
  readonly joined: number;
  readonly seconds: number;
  readonly end: Flight['end'];
}

const WAY_A_SECOND = 250;
const LOOKS_EVERY_MS = 600;
const LONGEST_SECONDS = 400;

const ticksIn = (ms: number) => Math.round(ms / TICK_MS);
const eitherWay = (random: Random, most: number) => (random() * 2 - 1) * most;

export function playerWith(skill: Skill, random: Random): Button {
  let flock: Flock | null = null;
  let seen: Flight[] = [];
  let pressed: boolean[] = [];
  let held = false;
  let changedAt = 0;
  let gap: number | null = null;
  let aside = 0;
  let judged = 1;

  const reckon = (late: Flight, wind: Flock['wind']) => {
    let { y, faster } = late;
    for (const press of pressed.slice(-ticksIn(skill.reactsAfterMs))) {
      faster += ((press ? GAIN[wind] : -LOSS[wind]) * judged) / TICKS_PER_SECOND;
      y -= faster / TICKS_PER_SECOND;
    }
    return { y, faster };
  };
  const middle = ({ geese }: Flight, ahead: number) =>
    (placeOf(geese, ahead) + placeOf(geese, ahead + 1)) / 2;
  const nearestGap = (late: Flight, { level }: Flock, y: number) =>
    [...late.geese.keys()]
      .filter((goose) => hasGapBehind(late.geese, goose))
      .filter((goose) => {
        const wayMs = (Math.abs(middle(late, goose) - y) / WAY_A_SECOND) * 1000;
        return (
          msToCloud(middle(late, goose), late.cloud, level.cloudSpeed) >= wayMs + skill.sparesMs
        );
      })
      .sort((one, other) => Math.abs(middle(late, one) - y) - Math.abs(middle(late, other) - y))[0];

  return (round) => {
    if (round.coming) return held;
    if (round.flock !== flock) {
      flock = round.flock;
      seen = [];
      pressed = [];
      changedAt = -Infinity;
      held = false;
      gap = null;
    }
    const now = seen.push(round.flight) - 1;
    const late = seen[now - ticksIn(skill.reactsAfterMs)];
    const sinceLook = now - ticksIn(skill.looksAfterMs);
    if (late && sinceLook >= 0) {
      const { y, faster } = reckon(late, flock.wind);
      if (sinceLook % ticksIn(LOOKS_EVERY_MS) === 0) {
        gap = nearestGap(late, flock, y) ?? gap;
        aside = eitherWay(random, skill.aimsOffBy);
        judged = 1 + eitherWay(random, skill.misjudges);
      }
      if (gap !== null && now - changedAt >= ticksIn(skill.pressesAtLeastMs)) {
        const change = (faster < 0 ? GAIN[flock.wind] : -LOSS[flock.wind]) * judged;
        const stopping = y + faster ** 2 / (2 * change);
        const aim = middle(late, gapAfter(flock, gap, late.fallsMs)) + aside;
        const holds = stopping > aim;
        if (holds !== held) changedAt = now;
        held = holds;
      }
    }
    pressed.push(held);
    return held;
  };
}

export function pressesAtRandom(random: Random): Button {
  let left = 0;
  let held = false;
  return () => {
    if (left-- <= 0) {
      held = !held;
      left = ticksIn(100 + random() * 700);
    }
    return held;
  };
}

export function play(button: Button, seed: number): Played {
  const random = seeded(seed);
  let round = act(createRound(random), random);
  let ticks = 0;
  for (; round.phase === 'playing' && ticks < LONGEST_SECONDS * TICKS_PER_SECOND; ticks++)
    round = step(hold(round, button(round)), TICK_MS + 1e-9, random).round;
  return { joined: round.joined, seconds: ticks / TICKS_PER_SECOND, end: round.flight.end };
}
