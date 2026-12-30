import type { Temper } from './tempers';
import type { Bests } from './timing';

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Save {
  level: number;
  bests: Bests;
  wilderBests: Readonly<Record<Exclude<Temper, 'calm'>, Bests>>;
  sound: boolean;
  music: number;
  effects: number;
  hens: Temper;
}

export const SAVE_KEY = 'same-hen-twice';

const LOUDEST = 10;
const TEMPERS: readonly Temper[] = ['calm', 'lively', 'wild'];

function fields(text: string | null): Partial<Record<keyof Save, unknown>> {
  try {
    return Object(JSON.parse(text ?? 'null'));
  } catch {
    return {};
  }
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

function isVolume(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= LOUDEST;
}

function isTemper(value: unknown): value is Temper {
  return TEMPERS.some((temper) => temper === value);
}

function parseBests(value: unknown): Bests {
  const readable = Object.entries(Object(value)).filter(
    ([level, time]) => isCount(Number(level)) && isCount(time),
  );
  return Object.fromEntries(readable) as Bests;
}

function parseWilderBests(value: unknown): Save['wilderBests'] {
  const { lively, wild } = Object(value);
  return { lively: parseBests(lively), wild: parseBests(wild) };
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

function parseSave(text: string | null, held: Save): Save {
  const { level, bests, wilderBests, sound, music, effects, hens } = fields(text);
  return {
    level: isCount(level) ? level : held.level,
    bests: fasterBests(held.bests, parseBests(bests)),
    wilderBests: fasterWilderBests(held.wilderBests, parseWilderBests(wilderBests)),
    sound: typeof sound === 'boolean' ? sound : held.sound,
    music: isVolume(music) ? music : held.music,
    effects: isVolume(effects) ? effects : held.effects,
    hens: isTemper(hens) ? hens : held.hens,
  };
}

function fasterBests(some: Bests, others: Bests): Bests {
  const bests: Record<number, number> = { ...others };
  for (const [level, time] of Object.entries(some)) {
    bests[Number(level)] = Math.min(time, bests[Number(level)] ?? time);
  }
  return bests;
}

function fasterWilderBests(
  some: Save['wilderBests'],
  others: Save['wilderBests'],
): Save['wilderBests'] {
  return {
    lively: fasterBests(some.lively, others.lively),
    wild: fasterBests(some.wild, others.wild),
  };
}

export function bestsOf(save: Save, temper: Temper): Bests {
  return temper === 'calm' ? save.bests : save.wilderBests[temper];
}

export function hensWithBests(save: Save): Temper | null {
  const count = (temper: Temper) => Object.keys(bestsOf(save, temper)).length;
  if (count(save.hens) > 0) return save.hens;
  const [most] = [...TEMPERS].sort((a, b) => count(b) - count(a));
  return count(most!) > 0 ? most! : null;
}

export function readSave(store: () => Store, held: Save = FRESH): Save {
  try {
    return parseSave(store().getItem(SAVE_KEY), held);
  } catch {
    return held;
  }
}

export function writeSave(store: () => Store, save: Save): boolean {
  try {
    store().setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

function latest(store: () => Store, held: Save): Save {
  const stored = readSave(store, held);
  const { bests, wilderBests } = stored;
  return writeSave(store, stored) ? stored : { ...held, bests, wilderBests };
}

export function changeSave(store: () => Store, held: Save, change: Partial<Save>): Save {
  const stored = latest(store, held);
  const bests = fasterBests(stored.bests, change.bests ?? {});
  const wilderBests = fasterWilderBests(
    stored.wilderBests,
    change.wilderBests ?? FRESH.wilderBests,
  );
  const save = { ...stored, ...change, bests, wilderBests };
  writeSave(store, save);
  return save;
}

export function keepWin(
  store: () => Store,
  held: Save,
  reached: number,
  bests: Bests,
  temper: Temper = 'calm',
): Save {
  const level = Math.max(latest(store, held).level, reached);
  const won =
    temper === 'calm' ? { bests } : { wilderBests: { ...FRESH.wilderBests, [temper]: bests } };
  return changeSave(store, held, { level, ...won });
}
