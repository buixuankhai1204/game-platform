import { describe, expect, it } from 'vitest';
import {
  changeSave,
  keepWin,
  readSave,
  SAVE_KEY,
  writeSave,
  type Store,
} from '../../../src/logic/hens/save';

function memory(text?: string): () => Store {
  const kept = new Map(text === undefined ? [] : [[SAVE_KEY, text]]);
  const store: Store = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
  };
  return () => store;
}

function refuse(): never {
  throw new Error('SecurityError');
}

describe('what is kept', () => {
  it('gives back the level and the bests written', () => {
    const store = memory();
    const save = { level: 27, bests: { 1: 58_300, 26: 119_000 }, sound: false };
    expect(writeSave(store, save)).toBe(true);
    expect(readSave(store)).toEqual(save);
  });

  it('keeps the bests it can read and drops the others', () => {
    const kept = '{"level":2,"bests":{"1":900,"2":"9","3":0,"4":1.5,"0":9,"x":9,"5":null}}';
    expect(readSave(memory(kept))).toEqual({ level: 2, bests: { 1: 900 }, sound: true });
  });

  it.each(['null', '7', '"fast"', '[]'])('reads no bests from %s', (bests) => {
    expect(readSave(memory(`{"level":2,"bests":${bests}}`))).toEqual({
      level: 2,
      bests: {},
      sound: true,
    });
  });

  it('reads the level beside fields it does not know', () => {
    expect(readSave(memory('{"level":4,"volume":3}'))).toEqual({
      level: 4,
      bests: {},
      sound: true,
    });
  });

  it.each(['"off"', '0', 'null', 'true'])('leaves sound on when it reads %s', (sound) => {
    expect(readSave(memory(`{"sound":${sound}}`)).sound).toBe(true);
  });

  it('reads sound turned off beside a level it cannot read', () => {
    expect(readSave(memory('{"level":0,"sound":false}'))).toMatchObject({ level: 1, sound: false });
  });

  it.each([
    undefined,
    '',
    'level 3',
    'null',
    '7',
    '"7"',
    '[]',
    '{}',
    '{"level":"3"}',
    '{"level":0}',
    '{"level":-2}',
    '{"level":2.5}',
    '{"level":1e300}',
  ])('starts at level 1 from %j', (text) => {
    expect(readSave(memory(text))).toEqual({ level: 1, bests: {}, sound: true });
  });

  const stale = { level: 1, bests: { 1: 900, 2: 500, 3: 700 }, sound: true };
  const newer = '{"level":3,"bests":{"1":400,"2":800,"4":600},"sound":false}';
  const faster = { 1: 400, 2: 500, 3: 700, 4: 600 };

  it.each([
    ['turns sound on', { sound: true }, { level: 3, bests: faster, sound: true }],
    [
      'wins',
      { level: 2, bests: { 1: 600, 2: 300 } },
      { level: 2, bests: { ...faster, 2: 300 }, sound: false },
    ],
    ['starts again', { level: 1 }, { level: 1, bests: faster, sound: false }],
  ])('changes only what it must when an older tab %s', (_, change, expected) => {
    const store = memory(newer);
    expect(changeSave(store, stale, change)).toEqual(expected);
    expect(readSave(store)).toEqual(expected);
  });

  it.each([undefined, 'level 3', '{}'])('keeps what this tab holds over %j', (text) => {
    const held = { level: 4, bests: { 1: 900 }, sound: false };
    expect(changeSave(memory(text), held, {})).toEqual(held);
  });

  it('keeps what this tab holds when storage is refused', () => {
    const held = { level: 4, bests: { 1: 900 }, sound: false };
    expect(changeSave(refuse, held, { sound: true })).toEqual({ ...held, sound: true });
  });

  it('plays on when storage is refused', () => {
    const full = (): Store => ({ getItem: refuse, setItem: refuse });
    for (const store of [refuse, full]) {
      expect(readSave(store)).toEqual({ level: 1, bests: {}, sound: true });
      expect(writeSave(store, { level: 2, bests: {}, sound: true })).toBe(false);
    }
  });

  it('keeps the higher level when a slower tab wins', () => {
    const store = memory('{"level":9,"bests":{"1":500}}');
    const held = { level: 1, bests: {}, sound: true };
    expect(keepWin(store, held, 2, { 1: 900 })).toEqual({ ...held, level: 9, bests: { 1: 500 } });
    expect(readSave(store).level).toBe(9);
    expect(keepWin(store, held, 10, {}).level).toBe(10);
  });

  it('still starts again from level 1 below the level kept', () => {
    const store = memory('{"level":9}');
    changeSave(store, { level: 9, bests: {}, sound: true }, { level: 1 });
    expect(readSave(store).level).toBe(1);
  });

  it('lets this tab win over storage that reads but refuses writes', () => {
    const full = (): Store => ({ getItem: () => '{"level":9,"sound":true}', setItem: refuse });
    let held = readSave(full);
    held = changeSave(full, held, { sound: false });
    held = changeSave(full, held, { level: 1 });
    expect(held).toMatchObject({ level: 1, sound: false });
    expect(keepWin(full, held, 2, {})).toMatchObject({ level: 2, sound: false });
  });
});
