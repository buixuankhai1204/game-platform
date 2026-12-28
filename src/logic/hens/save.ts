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

function parseSave(text: string | null): Save {
  const { level, bests, sound } = fields(text);
  return {
    level: isCount(level) ? level : 1,
    bests: parseBests(bests),
    sound: sound !== false,
  };
}

export function readSave(store: () => Store): Save {
  try {
    return parseSave(store().getItem(SAVE_KEY));
  } catch {
    return parseSave(null);
  }
}

export function mergeSave(held: Save, stored: Save): Save {
  const bests: Record<number, number> = { ...stored.bests };
  for (const [level, time] of Object.entries(held.bests)) {
    bests[Number(level)] = Math.min(time, bests[Number(level)] ?? time);
  }
  return { ...held, bests };
}

export function writeSave(store: () => Store, save: Save): boolean {
  try {
    store().setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
