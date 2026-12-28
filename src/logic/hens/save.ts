export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Save {
  level: number;
}

export const SAVE_KEY = 'same-hen-twice';

function fields(text: string | null): Partial<Record<keyof Save, unknown>> {
  try {
    return Object(JSON.parse(text ?? 'null'));
  } catch {
    return {};
  }
}

function parseSave(text: string | null): Save {
  const { level } = fields(text);
  const readable = typeof level === 'number' && Number.isSafeInteger(level) && level >= 1;
  return { level: readable ? level : 1 };
}

export function readSave(store: () => Store): Save {
  try {
    return parseSave(store().getItem(SAVE_KEY));
  } catch {
    return parseSave(null);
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
