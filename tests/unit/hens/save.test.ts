import { describe, expect, it } from 'vitest';
import { mergeSave, readSave, SAVE_KEY, writeSave, type Store } from '../../../src/logic/hens/save';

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

  it('keeps the faster best of each level when another tab has written too', () => {
    const held = { level: 3, bests: { 1: 900, 2: 500, 3: 700 }, sound: false };
    const stored = { level: 5, bests: { 1: 400, 2: 800, 4: 600 }, sound: true };
    expect(mergeSave(held, stored)).toEqual({
      level: 3,
      bests: { 1: 400, 2: 500, 3: 700, 4: 600 },
      sound: false,
    });
  });

  it('holds on to its bests when nothing can be read back', () => {
    const held = { level: 2, bests: { 1: 900 }, sound: false };
    expect(mergeSave(held, readSave(refuse))).toEqual(held);
  });

  it('plays on when storage is refused', () => {
    const full = (): Store => ({ getItem: refuse, setItem: refuse });
    for (const store of [refuse, full]) {
      expect(readSave(store)).toEqual({ level: 1, bests: {}, sound: true });
      expect(writeSave(store, { level: 2, bests: {}, sound: true })).toBe(false);
    }
  });
});
