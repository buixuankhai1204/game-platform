import { describe, expect, it } from 'vitest';
import type { Bee } from '../../../src/logic/meadow-gate/meadow';
import {
  act,
  createRound,
  OVER_AFTER_MS,
  pause,
  RESTART_AFTER_MS,
  resume,
  SEND_AGAIN_AFTER_MS,
  send,
  step,
  tap,
  type Round,
} from '../../../src/logic/meadow-gate/round';

const MIDDLE = () => 0.5;
const bee = (id: number, wants = 3): Bee => ({ id, kind: 6, wants });

const ready = createRound(MIDDLE);
const justStarted = act(ready, MIDDLE);
const playing = step(justStarted, SEND_AGAIN_AFTER_MS);
const crowded: Round = {
  ...playing,
  meadow: { ...playing.meadow, waiting: [bee(10), bee(11), bee(12)] },
  offers: [bee(13), playing.offers[1], playing.offers[2]],
};
const lost = send(crowded, 0, MIDDLE).round;
const over = step(lost, OVER_AFTER_MS);

describe('phases', () => {
  it('starts at a tap on a bee without sending it, and stands still until then', () => {
    expect(step(ready, 1000)).toBe(ready);
    expect(tap(ready, 1, MIDDLE)).toEqual({ round: { ...ready, phase: 'playing' }, happened: [] });
  });

  it('stands still while paused, and a tap on a bee goes on without sending it', () => {
    const paused = pause(playing);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000)).toBe(paused);
    expect(send(paused, 1, MIDDLE).round).toBe(paused);
    expect(resume(paused)).toEqual(playing);
    expect(tap(paused, 1, MIDDLE)).toEqual({ round: playing, happened: [] });
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [ready, over, pause(playing)]) expect(pause(round)).toBe(round);
    for (const round of [ready, over, playing]) expect(resume(round)).toBe(round);
  });

  it('starts afresh only half a second after the end', () => {
    const hurried = step(over, RESTART_AFTER_MS - 1);
    expect(tap(hurried, 1, MIDDLE).round).toBe(hurried);
    expect(tap(step(hurried, 1), 1, MIDDLE).round).toEqual(ready);
    expect(RESTART_AFTER_MS).toBe(500);
  });
});

describe('sending a bee', () => {
  it('deals a new bee on the place of the one sent and moves the choice there', () => {
    const { round, happened } = tap(playing, 2, MIDDLE);
    expect(happened.length).toBeGreaterThan(0);
    expect(round.offers.slice(0, 2)).toEqual(playing.offers.slice(0, 2));
    expect(round.offers[2].id).toBe(3);
    expect(round).toMatchObject({ chosen: 2, nextId: 4, sentForMs: 0 });
    expect(round.meadow.rowsAhead).toHaveLength(3);
  });

  it('does nothing beside the bees or at Space', () => {
    expect(tap(playing, null, MIDDLE)).toEqual({ round: playing, happened: [] });
    expect(act(playing, MIDDLE)).toBe(playing);
  });

  it('waits 250 ms after the start and after the last bee', () => {
    for (const round of [justStarted, send(playing, 1, MIDDLE).round]) {
      const tooSoon = step(round, 249);
      expect(send(tooSoon, 0, MIDDLE)).toEqual({ round: tooSoon, happened: [] });
      expect(send(step(tooSoon, 1), 0, MIDDLE).happened.length).toBeGreaterThan(0);
    }
  });
});

describe('a bee without a place', () => {
  it('ends the round after 700 ms, without another bee sent or dealt', () => {
    expect(lost.meadow.lost?.id).toBe(13);
    expect(lost).toMatchObject({ phase: 'playing', offers: crowded.offers, nextId: 3 });
    const nearly = step(lost, 699);
    expect(nearly.phase).toBe('playing');
    expect(send(nearly, 1, MIDDLE)).toEqual({ round: nearly, happened: [] });
    expect(step(nearly, 1)).toMatchObject({ phase: 'over', overForMs: 0 });
  });

  it('keeps the time that is left over a pause', () => {
    const paused = step(pause(step(lost, 600)), 5000);
    expect(step(resume(paused), 99).phase).toBe('playing');
    expect(step(resume(paused), 100).phase).toBe('over');
  });

  it('counts the half second from the end, whatever the length of a frame', () => {
    expect(step(lost, OVER_AFTER_MS + 40)).toMatchObject({ phase: 'over', overForMs: 40 });
  });
});
