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
    const save = { level: 27, bests: { 1: 58_300, 26: 119_000 } };
    expect(writeSave(store, save)).toBe(true);
    expect(readSave(store)).toEqual(save);
  });

  it('keeps the bests it can read and drops the others', () => {
    const kept = '{"level":2,"bests":{"1":900,"2":"9","3":0,"4":1.5,"0":9,"x":9,"5":null}}';
    expect(readSave(memory(kept))).toEqual({ level: 2, bests: { 1: 900 } });
  });

  it.each(['null', '7', '"fast"', '[]'])('reads no bests from %s', (bests) => {
    expect(readSave(memory(`{"level":2,"bests":${bests}}`))).toEqual({ level: 2, bests: {} });
  });

  it('reads the level beside fields it does not know', () => {
    expect(readSave(memory('{"level":4,"sound":false}'))).toEqual({ level: 4, bests: {} });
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
    expect(readSave(memory(text))).toEqual({ level: 1, bests: {} });
  });

  it('keeps the faster best of each level when another tab has written too', () => {
    const held = { level: 3, bests: { 1: 900, 2: 500, 3: 700 } };
    const stored = { level: 5, bests: { 1: 400, 2: 800, 4: 600 } };
    expect(mergeSave(held, stored)).toEqual({
      level: 3,
      bests: { 1: 400, 2: 500, 3: 700, 4: 600 },
    });
  });

  it('holds on to its bests when nothing can be read back', () => {
    const held = { level: 2, bests: { 1: 900 } };
    expect(mergeSave(held, readSave(refuse))).toEqual(held);
  });

  it('plays on when storage is refused', () => {
    const full = (): Store => ({ getItem: refuse, setItem: refuse });
    for (const store of [refuse, full]) {
      expect(readSave(store)).toEqual({ level: 1, bests: {} });
      expect(writeSave(store, { level: 2, bests: {} })).toBe(false);
    }
  });
});
