export interface ScanOptions {
  countries: string[];
  days: number;
  limit: number;
  known: string[];
}
export interface ChartGame {
  id: string;
  name: string;
  url: string;
  released: string;
  ageDays: number;
  countries: string[];
  bestRank: number;
  ratingsPerDay: number;
  genreIds: string[];
  summary: string;
}
export function readOptions(args: string[]): ScanOptions;
export function scan(
  options: ScanOptions,
  today: number,
  read: (url: string) => Promise<unknown>,
): Promise<{ games: ChartGame[]; failed: string[]; measured: boolean }>;
