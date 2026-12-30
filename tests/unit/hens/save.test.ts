import { describe, expect, it } from 'vitest';
import {
  bestsOf,
  changeSave,
  hensWithBests,
  keepWin,
  readSave,
  SAVE_KEY,
  writeSave,
  type Save,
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

const FRESH: Save = {
  level: 1,
  bests: {},
  wilderBests: { lively: {}, wild: {} },
  sound: true,
  music: 5,
  effects: 8,
  hens: 'lively',
};

describe('what is kept', () => {
  it('gives back the level and the bests written', () => {
    const store = memory();
    const save: Save = {
      level: 27,
      bests: { 1: 58_300, 26: 119_000 },
      wilderBests: { lively: { 1: 61_000 }, wild: { 2: 75_500 } },
      sound: false,
      music: 0,
      effects: 10,
      hens: 'wild',
    };
    expect(writeSave(store, save)).toBe(true);
    expect(readSave(store)).toEqual(save);
  });

  it('keeps the bests it can read and drops the others', () => {
    const kept = '{"level":2,"bests":{"1":900,"2":"9","3":0,"4":1.5,"0":9,"x":9,"5":null}}';
    expect(readSave(memory(kept))).toEqual({ ...FRESH, level: 2, bests: { 1: 900 } });
  });

  it.each(['null', '7', '"fast"', '[]'])('reads no bests from %s', (bests) => {
    expect(readSave(memory(`{"level":2,"bests":${bests}}`))).toEqual({ ...FRESH, level: 2 });
  });

  it('reads the level beside fields it does not know', () => {
    expect(readSave(memory('{"level":4,"volume":3}'))).toEqual({ ...FRESH, level: 4 });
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
    expect(readSave(memory(text))).toEqual(FRESH);
  });

  const stale = { ...FRESH, level: 1, bests: { 1: 900, 2: 500, 3: 700 }, sound: true };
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
    expect(changeSave(store, stale, change)).toEqual({ ...FRESH, ...expected });
    expect(readSave(store)).toEqual({ ...FRESH, ...expected });
  });

  it.each([undefined, 'level 3', '{}'])('keeps what this tab holds over %j', (text) => {
    const held = { ...FRESH, level: 4, bests: { 1: 900 }, sound: false };
    expect(changeSave(memory(text), held, {})).toEqual(held);
  });

  it('keeps what this tab holds when storage is refused', () => {
    const held = { ...FRESH, level: 4, bests: { 1: 900 }, sound: false };
    expect(changeSave(refuse, held, { sound: true })).toEqual({ ...held, sound: true });
  });

  it('plays on when storage is refused', () => {
    const full = (): Store => ({ getItem: refuse, setItem: refuse });
    for (const store of [refuse, full]) {
      expect(readSave(store)).toEqual(FRESH);
      expect(writeSave(store, { ...FRESH, level: 2 })).toBe(false);
    }
  });

  it('keeps the higher level when a slower tab wins', () => {
    const store = memory('{"level":9,"bests":{"1":500}}');
    expect(keepWin(store, FRESH, 2, { 1: 900 })).toEqual({ ...FRESH, level: 9, bests: { 1: 500 } });
    expect(readSave(store).level).toBe(9);
    expect(keepWin(store, FRESH, 10, {}).level).toBe(10);
  });

  it('still starts again from level 1 below the level kept', () => {
    const store = memory('{"level":9}');
    changeSave(store, { ...FRESH, level: 9 }, { level: 1 });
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

  it('reads a save of the version before', () => {
    const before = '{"level":7,"bests":{"1":900,"6":4000},"sound":false}';
    const save = readSave(memory(before));
    expect(save).toEqual({ ...FRESH, level: 7, bests: { 1: 900, 6: 4000 }, sound: false });
    expect(bestsOf(save, 'calm')).toEqual({ 1: 900, 6: 4000 });
    expect(bestsOf(save, 'lively')).toEqual({});
    expect(bestsOf(save, 'wild')).toEqual({});
  });

  const full: Save = {
    level: 6,
    bests: { 1: 900 },
    wilderBests: { lively: { 1: 800 }, wild: { 1: 700 } },
    sound: false,
    music: 2,
    effects: 3,
    hens: 'wild',
  };

  it.each<[keyof Save, unknown]>([
    ['level', 0],
    ['bests', 'fast'],
    ['wilderBests', null],
    ['wilderBests', { lively: 7, wild: [] }],
    ['sound', 'off'],
    ...[11, -1, 2.5, '5', null].flatMap((volume): [keyof Save, unknown][] => [
      ['music', volume],
      ['effects', volume],
    ]),
    ['hens', 'angry'],
    ['hens', null],
    ['hens', ['calm']],
  ])('falls back for %s alone when it reads %j', (key, broken) => {
    const text = JSON.stringify({ ...full, [key]: broken });
    expect(readSave(memory(text))).toEqual({ ...full, [key]: FRESH[key] });
  });

  it('keeps wild bests beside lively ones it cannot read', () => {
    const text = JSON.stringify({ ...full, wilderBests: { lively: 'fast', wild: { 1: 700 } } });
    expect(readSave(memory(text)).wilderBests).toEqual({ lively: {}, wild: { 1: 700 } });
  });

  it.each(['calm', 'lively', 'wild'] as const)('keeps a win with %s hens to itself', (temper) => {
    const store = memory(JSON.stringify(full));
    const won = keepWin(store, full, 7, { 1: 500 }, temper);
    expect(readSave(store)).toEqual(won);
    for (const other of ['calm', 'lively', 'wild'] as const) {
      expect(bestsOf(won, other)).toEqual(other === temper ? { 1: 500 } : bestsOf(full, other));
    }
  });

  it('loses no best when two tabs win with different tempers', () => {
    const store = memory();
    const first = keepWin(store, FRESH, 2, { 1: 900 }, 'lively');
    const second = keepWin(store, FRESH, 2, { 1: 700 }, 'wild');
    const third = keepWin(store, first, 2, { 1: 800 }, 'calm');
    expect(second.wilderBests).toEqual({ lively: { 1: 900 }, wild: { 1: 700 } });
    expect(third).toMatchObject({ bests: { 1: 800 }, wilderBests: second.wilderBests });
    expect(readSave(store)).toEqual(third);
  });

  it('keeps the faster wild time when a slower tab wins', () => {
    const store = memory(JSON.stringify(full));
    expect(keepWin(store, FRESH, 2, { 1: 750 }, 'wild').wilderBests).toEqual(full.wilderBests);
    expect(readSave(store).wilderBests).toEqual(full.wilderBests);
  });

  it('keeps the wilder bests and settings this tab holds over a save that lost them', () => {
    expect(changeSave(memory('{}'), full, {})).toEqual(full);
  });

  it('takes wilder bests from storage that refuses writes', () => {
    const readOnly = (): Store => ({ getItem: () => JSON.stringify(full), setItem: refuse });
    expect(changeSave(readOnly, FRESH, {}).wilderBests).toEqual(full.wilderBests);
  });

  it('keeps settings and bests of every temper when writes are refused', () => {
    const readOnly = (): Store => ({ getItem: () => JSON.stringify(full), setItem: refuse });
    const held = changeSave(readOnly, readSave(readOnly), { music: 9, hens: 'calm' });
    const won = keepWin(readOnly, held, 7, { 1: 600 }, 'lively');
    expect(won).toEqual({
      ...full,
      level: 7,
      wilderBests: { lively: { 1: 600 }, wild: { 1: 700 } },
      music: 9,
      hens: 'calm',
    });
  });
});

it.each([
  ['the chosen hens, if they have a time', { 1: 9 }, { 1: 8 }, { 1: 7, 2: 7 }, 'lively'],
  ['else the hens with most times', { 1: 9 }, {}, { 1: 7, 2: 7 }, 'wild'],
  ['the calm hens of an old save', { 1: 9 }, {}, {}, 'calm'],
  ['none where nobody has a time', {}, {}, {}, null],
])('best times point to %s', (_, calm, lively, wild, hens) => {
  expect(hensWithBests({ ...FRESH, bests: calm, wilderBests: { lively, wild } })).toBe(hens);
});
