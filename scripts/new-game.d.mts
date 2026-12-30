export function whyRefused(root: string, slug: string, title: string): string | null;
export function createGame(
  root: string,
  slug: string,
  title: string,
): Promise<{ reason: string; files?: undefined } | { files: string[]; reason?: undefined }>;
