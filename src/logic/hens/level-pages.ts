import type { Bests } from './timing';

export interface LevelPage {
  page: number;
  pages: number;
  levels: { level: number; best: number | undefined }[];
}

export const LEVELS_A_PAGE = 12;

export function levelPage(reached: number, bests: Bests, wanted = Infinity): LevelPage {
  const pages = Math.ceil(reached / LEVELS_A_PAGE);
  const page = Math.max(1, Math.min(wanted, pages));
  const before = (page - 1) * LEVELS_A_PAGE;
  const levels = Array.from({ length: Math.min(LEVELS_A_PAGE, reached - before) }, (_, index) => {
    const level = before + index + 1;
    return { level, best: bests[level] };
  });
  return { page, pages, levels };
}

export function rowStep(at: number, count: number, columns: number, by: -1 | 1): number | null {
  const to = at + by * columns;
  if (to < 0) return null;
  if (to < count) return to;
  const lastRow = Math.floor((count - 1) / columns);
  return Math.floor(at / columns) < lastRow ? count - 1 : null;
}
