import { describe, expect, it } from 'vitest';
import type { Beach, Kind } from '../../../src/logic/low-tide/beach';
import {
  act,
  createRound,
  pause,
  pickThing,
  RESTART_AFTER_MS,
  resume,
  step,
  WAVE_MS,
  type Round,
} from '../../../src/logic/low-tide/round';

const MIDDLE = () => 0.5;

const beachOf = (kinds: Kind[], changes: Partial<Beach> = {}): Beach => ({
  pile: kinds.map((kind, id) => ({ id, kind, x: id * 200, y: 0 })),
  jars: [0, 1, 2].map((kind) => ({ kind: kind as Kind, held: 0 })),
  pockets: [],
  filled: 0,
  picksLeft: 7,
  nextId: 100,
  ...changes,
});

const playing = (beach = beachOf([0, 1, 3])): Round => ({
  ...act(createRound(MIDDLE), MIDDLE),
  beach,
});
const inWave = () => pickThing(playing(beachOf([0, 1, 3], { picksLeft: 1 })), 0, MIDDLE).round;
const ended = () =>
  pickThing(playing(beachOf([0, 3], { pockets: [3, 3, 3, 3], filled: 2 })), 1, MIDDLE).round;

describe('phases', () => {
  it('waits when ready, and the first act starts and picks nothing', () => {
    const ready = createRound(MIDDLE);
    expect(ready).toMatchObject({ phase: 'ready', waveMs: 0, lost: null });
    expect(step(ready, 1000)).toBe(ready);
    expect(pickThing(ready, ready.beach.pile.at(-1)!.id, MIDDLE)).toEqual({
      round: ready,
      happened: [],
    });
    expect(act(ready, MIDDLE)).toEqual({ ...ready, phase: 'playing' });
  });

  it('goes on unchanged when acted on while playing, also in a wave', () => {
    for (const round of [playing(), inWave()]) expect(act(round, MIDDLE)).toBe(round);
  });

  it('stands still while paused, also in a wave, and both ways back go on from there', () => {
    const before = step(inWave(), 200);
    const paused = pause(before);
    expect(paused.phase).toBe('paused');
    expect(step(paused, 5000)).toBe(paused);
    expect(pickThing(paused, 1, MIDDLE)).toEqual({ round: paused, happened: [] });
    expect(resume(paused)).toEqual(before);
    expect(act(paused, MIDDLE)).toEqual(before);
  });

  it('pauses only a round being played, and resumes only a paused one', () => {
    for (const round of [createRound(MIDDLE), ended(), pause(playing())]) {
      expect(pause(round)).toBe(round);
    }
    for (const round of [createRound(MIDDLE), ended(), playing()]) {
      expect(resume(round)).toBe(round);
    }
  });

  it('starts afresh only half a second after the end', () => {
    const over = ended();
    expect(act(over, MIDDLE)).toBe(over);
    const hurried = step(over, RESTART_AFTER_MS - 1);
    expect(act(hurried, MIDDLE)).toBe(hurried);
    expect(act(step(hurried, 1), MIDDLE)).toEqual(createRound(MIDDLE));
    expect(RESTART_AFTER_MS).toBe(500);
  });
});

describe('a pick', () => {
  it('changes the beach and tells what happened', () => {
    const { round, happened } = pickThing(playing(), 0, MIDDLE);
    expect(round).toMatchObject({ phase: 'playing', waveMs: 0, lost: null });
    expect(round.beach.jars[0]!.held).toBe(1);
    expect(happened.map(({ type }) => type)).toEqual(['picked']);
  });

  it('without a jar or a free pocket ends the round and names the thing', () => {
    const over = ended();
    expect(over).toMatchObject({ phase: 'over', lost: 1, overForMs: 0, beach: { filled: 2 } });
    expect(over.beach.pile.map(({ id }) => id)).toEqual([0, 1]);
    expect(pickThing(over, 0, MIDDLE)).toEqual({ round: over, happened: [] });
  });

  it('is not taken before the wave is in', () => {
    const wave = inWave();
    expect(wave.waveMs).toBe(WAVE_MS);
    const almostIn = step(wave, WAVE_MS - 1);
    expect(pickThing(almostIn, 1, MIDDLE)).toEqual({ round: almostIn, happened: [] });
    const calm = step(almostIn, 5);
    expect(calm).toEqual({ ...wave, waveMs: 0 });
    const top = calm.beach.pile.at(-1)!.id;
    expect(pickThing(calm, top, MIDDLE).happened[0]).toMatchObject({ type: 'picked' });
  });
});
