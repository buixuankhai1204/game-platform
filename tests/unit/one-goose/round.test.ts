import { describe, expect, it } from 'vitest';
import { beginFlight, CLOUD_START } from '../../../src/logic/one-goose/flight';
import {
  act,
  createRound,
  hold,
  pause,
  RESTART_AFTER_MS,
  resume,
  step,
  type Happening,
  type Round,
} from '../../../src/logic/one-goose/round';
import { gapForSteadyFlyer } from '../../../src/logic/one-goose/steady';
import { seeded } from './seeded';

const SEED = 3;
const FRAME_MS = 10;
const random = () => seeded(SEED);
const playing = () => act(createRound(random()), random());

interface Flown {
  readonly round: Round;
  readonly happened: readonly Happening[];
}

function flyOn(from: Round, ms: number, by: number, draws: () => number): Flown {
  let round = from;
  const happened: Happening[] = [];
  for (let flown = 0; flown < ms; flown += by) {
    const stepped = step(round, by, draws);
    round = stepped.round;
    happened.push(...stepped.happened);
  }
  return { round, happened };
}

function justBeforeJoining(round: Round, joined = round.joined): Round {
  const gap = gapForSteadyFlyer(round.flock) ?? NaN;
  const ahead = round.flock.geese[gap] ?? NaN;
  const y = ahead + round.flock.level.gap / 2;
  const flight = { ...beginFlight(round.flock), y, faster: 0, wayIn: 107, cloud: 100 };
  return { ...round, flight, joined };
}

function ended(): Round {
  const { flight } = playing();
  const atTheCloud = { ...playing(), joined: 4, flight: { ...flight, cloud: flight.y } };
  return step(atTheCloud, FRAME_MS, random()).round;
}

describe('phases', () => {
  it('waits when ready, and the first act starts the same round', () => {
    const ready = createRound(random());
    expect(step(ready, 1000, random()).round).toEqual(ready);
    expect(act(ready, random())).toEqual({ ...ready, phase: 'playing' });
  });

  it('changes nothing while paused, and both ways back go on from the same place', () => {
    const before = flyOn(playing(), 700, FRAME_MS, random()).round;
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000, random())).toEqual({ round: paused, happened: [] });
    expect(resume(paused)).toEqual(before);
    expect(act(paused, random())).toEqual(before);
  });

  it('pauses and holds only in a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(random()), ended(), pause(playing())]) {
      expect(pause(round)).toEqual(round);
      expect(hold(round, true)).toEqual(round);
    }
    for (const round of [createRound(random()), ended(), playing()]) {
      expect(resume(round)).toEqual(round);
    }
    expect(act(playing(), random())).toEqual(playing());
  });

  it('lets go of the button at a pause and at the end', () => {
    const held = hold(playing(), true);
    expect(held.held).toBe(true);
    expect(resume(pause(held)).held).toBe(false);
    const over = flyOn(held, 10_000, FRAME_MS, random()).round;
    expect(over).toMatchObject({ phase: 'over', held: false });
  });

  it('keeps the count at the end, and starts afresh only half a second later', () => {
    const over = { ...ended(), overForMs: 0 };
    expect(over).toMatchObject({ phase: 'over', joined: 4 });
    const hurried = step(over, RESTART_AFTER_MS - 1, random()).round;
    expect(act(hurried, random())).toEqual(hurried);
    const later = step(hurried, 1, random()).round;
    expect(later.overForMs).toBe(500);
    expect(act(later, random())).toEqual(createRound(random()));
  });
});

describe('the button', () => {
  it('makes our goose faster while held and slower while free', () => {
    const { faster } = playing().flight;
    expect(step(hold(playing(), true), 500, random()).round.flight.faster).toBeCloseTo(
      faster + 170,
    );
    expect(step(playing(), 500, random()).round.flight.faster).toBeCloseTo(faster - 170);
  });
});

describe('a joined flock', () => {
  it('counts one, and the next one is there 1200 ms later', () => {
    const joined = step(justBeforeJoining(playing()), FRAME_MS, random());
    expect(joined.happened).toContain('joined');
    expect(joined.round).toMatchObject({ phase: 'playing', joined: 1 });
    const next = joined.round.coming?.flock;
    const nearly = step(joined.round, 1190, random()).round;
    expect(nearly.coming?.flock).toBe(next);
    const there = step(nearly, FRAME_MS, random()).round;
    expect(there).toMatchObject({ joined: 1, coming: null, flock: next });
    expect(there.flight.cloud).toBe(CLOUD_START);
  });

  it('is followed by a harder one', () => {
    const { coming } = step(justBeforeJoining(playing(), 9), FRAME_MS, random()).round;
    expect(coming?.flock.level).toMatchObject({ flockSpeed: 680, falls: 2, windy: true });
  });
});

describe('time', () => {
  it('passes the same in one long step and in many short ones, over a join and a fall', () => {
    const start = justBeforeJoining(playing(), 9);
    const [oneDraw, manyDraws] = [random(), random()];
    const long = flyOn(start, 5000, 5000, oneDraw);
    const short = flyOn(start, 5000, 4, manyDraws);
    expect(short).toEqual(long);
    expect(long.round).toMatchObject({ phase: 'playing', joined: 10, coming: null });
    expect(long.round.flight.geese).not.toEqual(long.round.flock.geese);
    expect(long.happened).toEqual(expect.arrayContaining(['joined', 'came', 'tired']));
  });

  it('tells each thing that happens once', () => {
    const idle = flyOn(playing(), 40_000, FRAME_MS, random());
    expect(idle.happened).toEqual(['came', 'sky ended']);
    const { flight, flock } = justBeforeJoining(playing());
    const beside = { ...playing(), flock, flight: { ...flight, wayIn: 0 } };
    const turned = flyOn(beside, 200, FRAME_MS, random());
    expect(turned.happened).toEqual(['turning']);
    const touching = { ...beside, flight: { ...flight, y: (flock.geese[3] ?? NaN) + 20 } };
    const bumped = flyOn(touching, 200, FRAME_MS, random());
    expect(bumped.happened).toEqual(['bumped']);
    expect(bumped.round.phase).toBe('over');
  });
});
