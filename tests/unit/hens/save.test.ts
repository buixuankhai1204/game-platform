import { describe, expect, it } from 'vitest';
import { readSave, SAVE_KEY, writeSave, type Store } from '../../../src/logic/hens/save';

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
  it('gives back the level written', () => {
    const store = memory();
    expect(writeSave(store, { level: 27 })).toBe(true);
    expect(readSave(store)).toEqual({ level: 27 });
  });

  it('reads the level beside fields it does not know', () => {
    expect(readSave(memory('{"level":4,"sound":false}'))).toEqual({ level: 4 });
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
    expect(readSave(memory(text))).toEqual({ level: 1 });
  });

  it('plays on when storage is refused', () => {
    const full = (): Store => ({ getItem: refuse, setItem: refuse });
    for (const store of [refuse, full]) {
      expect(readSave(store)).toEqual({ level: 1 });
      expect(writeSave(store, { level: 2 })).toBe(false);
    }
  });
});
