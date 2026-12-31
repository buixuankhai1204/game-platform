import { describe, expect, it } from 'vitest';
import {
  act,
  createRound,
  pause,
  RESTART_AFTER_MS,
  resume,
  step,
  type Round,
} from '../../../src/logic/night-shunting/round';
import { choose, type Siding } from '../../../src/logic/night-shunting/yard';

const MIDDLE = () => 0.5;
const FULL: Siding = [0, 1, 0, 1, 2];
const WITH_WAGONS = 2;

const playing = () => act(createRound(MIDDLE), null, MIDDLE);

function lastMove(full = FULL): Round {
  const round = playing();
  const next = { siding: 2, colour: 0, movesLeft: 1 } as const;
  const sidings: Siding[] = [[1], [], full, [], []];
  return { ...round, yard: { sidings, chosen: 0, next, trains: 6 } };
}

const over = () => act(lastMove(), 1, MIDDLE);

describe('phases', () => {
  it('starts with the first act, which chooses nothing even on a siding', () => {
    const ready = createRound(MIDDLE);
    expect(step(ready, 1000)).toEqual(ready);
    expect(act(ready, WITH_WAGONS, MIDDLE)).toEqual({ ...ready, phase: 'playing' });
    expect(ready.yard.chosen).toBeNull();
  });

  it('stands still while paused, and both ways back choose nothing', () => {
    const before = playing();
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000)).toEqual(paused);
    expect(resume(paused)).toEqual(before);
    expect(act(paused, WITH_WAGONS, MIDDLE)).toEqual(before);
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(MIDDLE), over(), pause(playing())]) {
      expect(pause(round)).toEqual(round);
    }
    for (const round of [createRound(MIDDLE), over(), playing()]) {
      expect(resume(round)).toEqual(round);
    }
  });

  it('ends when a wagon arrives at a full siding, and names it', () => {
    const ended = over();
    expect(ended).toMatchObject({ phase: 'over', yard: { trains: 6, next: { siding: 2 } } });
    expect(ended.happenings.at(-1)).toEqual({ kind: 'full', siding: 2 });
  });

  it('starts afresh only half a second after the end', () => {
    expect(act(over(), 0, MIDDLE)).toEqual(over());
    const hurried = step(over(), RESTART_AFTER_MS - 1);
    expect(act(hurried, 0, MIDDLE)).toEqual(hurried);
    expect(hurried.yard).toEqual(over().yard);
    expect(act(step(hurried, 1), 0, MIDDLE)).toEqual(createRound(MIDDLE));
    expect(RESTART_AFTER_MS).toBe(500);
  });
});

describe('an act while playing', () => {
  it('does nothing beside the sidings, and time changes nothing', () => {
    const round = playing();
    expect(act(round, null, MIDDLE)).toBe(round);
    expect(step(round, 60_000)).toBe(round);
  });

  it('passes the siding to the yard and hands on what happened', () => {
    const chosen = act(playing(), WITH_WAGONS, MIDDLE);
    expect(chosen).toMatchObject({
      phase: 'playing',
      yard: { chosen: WITH_WAGONS },
      happenings: [],
    });
    const round = lastMove([]);
    const { yard, happenings } = choose(round.yard, 1, MIDDLE);
    expect(act(round, 1, MIDDLE)).toEqual({ ...round, yard, happenings });
    expect(happenings.map(({ kind }) => kind)).toEqual(['moved', 'arrived', 'announced']);
  });
});
