import type { Bests } from './timing';

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Save {
  level: number;
  bests: Bests;
  sound: boolean;
}

export const SAVE_KEY = 'same-hen-twice';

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

function parseBests(value: unknown): Bests {
  const readable = Object.entries(Object(value)).filter(
    ([level, time]) => isCount(Number(level)) && isCount(time),
  );
  return Object.fromEntries(readable) as Bests;
}

const FRESH: Save = { level: 1, bests: {}, sound: true };

function parseSave(text: string | null, held: Save): Save {
  const { level, bests, sound } = fields(text);
  return {
    level: isCount(level) ? level : held.level,
    bests: fasterBests(held.bests, parseBests(bests)),
    sound: typeof sound === 'boolean' ? sound : held.sound,
  };
}

function fasterBests(some: Bests, others: Bests): Bests {
  const bests: Record<number, number> = { ...others };
  for (const [level, time] of Object.entries(some)) {
    bests[Number(level)] = Math.min(time, bests[Number(level)] ?? time);
  }
  return bests;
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
  return writeSave(store, stored) ? stored : { ...held, bests: stored.bests };
}

export function changeSave(store: () => Store, held: Save, change: Partial<Save>): Save {
  const stored = latest(store, held);
  const bests = fasterBests(stored.bests, change.bests ?? {});
  const save = { ...stored, ...change, bests };
  writeSave(store, save);
  return save;
}

export function keepWin(store: () => Store, held: Save, reached: number, bests: Bests): Save {
  const level = Math.max(latest(store, held).level, reached);
  return changeSave(store, held, { level, bests });
}
