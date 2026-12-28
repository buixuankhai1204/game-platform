export interface Credit {
  path: string;
  author?: string;
  license: string;
  source?: string;
}
export function checkCredits(files: string[], entries: Credit[]): string[];
export function checkMap(
  name: string,
  map: object,
  imageExists: (image: string) => boolean,
): string[];
export function checkAssets(root: string): string[];
