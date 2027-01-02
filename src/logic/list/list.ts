export const GAMES_PER_PAGE = 6;
const NOT_GAMES = ['list.html', 'starter.html'];
const CHARACTERS: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

export interface Game {
  address: string;
  name: string;
  category: string;
  sentence: string;
}

export interface View {
  category: string;
  search: string;
  page: number;
}

const plain = (html = '') =>
  html
    .replace(/&(amp|lt|gt|quot|#39);/g, (entity) => CHARACTERS[entity]!)
    .replace(/\s+/g, ' ')
    .trim();

const metaOf = (html: string, name: string) =>
  plain(html.match(new RegExp(`<meta\\s+name="${name}"\\s+content=(["'])(.*?)\\1`, 's'))?.[2]);

export function gamesFrom(pages: Record<string, string>): Game[] {
  return Object.entries(pages)
    .map(([path, html]) => ({
      address: path.replace(/^.*\//, ''),
      name: plain(html.match(/<title>(.*?)<\/title>/s)?.[1]),
      category: metaOf(html, 'category'),
      sentence: metaOf(html, 'description'),
    }))
    .filter(({ address }) => !NOT_GAMES.includes(address))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export const categoriesOf = (games: Game[]) =>
  [...new Set(games.map(({ category }) => category))].sort((a, b) => a.localeCompare(b, 'en'));

const folded = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

export function matching(games: Game[], { category, search }: View): Game[] {
  const words = folded(search).split(/\s+/);
  return games.filter((game) => {
    const text = folded(`${game.name} ${game.category} ${game.sentence}`);
    return (!category || game.category === category) && words.every((word) => text.includes(word));
  });
}

export function pageOf(games: Game[], asked: number) {
  const pages = Math.max(1, Math.ceil(games.length / GAMES_PER_PAGE));
  const page = Math.min(Math.max(1, Math.trunc(asked) || 1), pages);
  return { page, pages, shown: games.slice((page - 1) * GAMES_PER_PAGE, page * GAMES_PER_PAGE) };
}

export function readView(query: string, categories: string[]): View {
  const asked = new URLSearchParams(query);
  const category = asked.get('category') ?? '';
  return {
    category: categories.includes(category) ? category : '',
    search: asked.get('q') ?? '',
    page: Number(asked.get('page')) || 1,
  };
}

export function writeView({ category, search, page }: View): string {
  const query = new URLSearchParams();
  if (category) query.set('category', category);
  if (search.trim()) query.set('q', search.trim());
  if (page > 1) query.set('page', String(page));
  const written = query.toString();
  return written && `?${written}`;
}
