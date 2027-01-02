import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pagesFor } from '../../../scripts/pages.mjs';
import {
  GAMES_PER_PAGE,
  categoriesOf,
  gamesFrom,
  matching,
  pageOf,
  readView,
  writeView,
  type Game,
} from '../../../src/logic/list/list';

const game = (name: string, category: string, sentence = ''): Game => ({
  address: `${name}.html`,
  name,
  category,
  sentence,
});
const GAMES = [
  game('Café Rush', 'Action', 'Carry cups.'),
  game('Cup Stack', 'Puzzle', 'Stack every cup.'),
  game('Moth', 'Puzzle', 'Free it.'),
];
const names = (category: string, search: string) =>
  matching(GAMES, { category, search, page: 1 }).map(({ name }) => name);

describe('the pages in this repository', () => {
  const pages = pagesFor(readdirSync('.'), 'production').filter((page) => page !== 'list.html');
  const games = gamesFrom(Object.fromEntries(pages.map((p) => [`/${p}`, readFileSync(p, 'utf8')])));

  it('are all in the list', () => {
    expect(games.map(({ address }) => address).sort()).toEqual(pages);
  });

  it.each(games)('$address has a name, a category and one sentence', (found) => {
    expect(found.name).not.toBe('');
    expect(found.category).not.toBe('');
    expect(found.sentence).toMatch(/^[^.!?]+[.!?]$/);
  });
});

it('reads tags over several lines and leaves out the list and the starter', () => {
  const html = `<title>Salt
    &amp;lt; Sea</title><meta
      name="description"
      content='Say "ah" &amp; wait.'
    /><meta name="category" content="Action" />`;
  expect(gamesFrom({ '/list.html': html, '/starter.html': html, '/salt.html': html })).toEqual([
    {
      address: 'salt.html',
      name: 'Salt &lt; Sea',
      category: 'Action',
      sentence: 'Say "ah" & wait.',
    },
  ]);
});

it('offers each category once, in order', () => {
  expect(categoriesOf([...GAMES].reverse())).toEqual(['Action', 'Puzzle']);
});

it.each([
  ['', '', ['Café Rush', 'Cup Stack', 'Moth']],
  ['', '  CAFE ', ['Café Rush']],
  ['', 'móth', ['Moth']],
  ['', 'cup puzzle', ['Cup Stack']],
  ['', 'cup', ['Café Rush', 'Cup Stack']],
  ['Puzzle', 'cup', ['Cup Stack']],
  ['Action', 'moth', []],
])('in category %j, %j finds %j', (category, search, found) => {
  expect(names(category, search)).toEqual(found);
});

it.each([
  [0, 1, 1, 1, 0],
  [GAMES_PER_PAGE, 2, 1, 1, GAMES_PER_PAGE],
  [GAMES_PER_PAGE + 1, 2, 2, 2, 1],
  [GAMES_PER_PAGE + 1, 99, 2, 2, 1],
  [GAMES_PER_PAGE + 1, -3, 1, 2, GAMES_PER_PAGE],
  [GAMES_PER_PAGE + 1, NaN, 1, 2, GAMES_PER_PAGE],
])('of %i games, page %d is page %i of %i with %i games', (size, asked, page, pages, shown) => {
  const games = Array.from({ length: size }, (_, index) => game(`${index}`, 'Action'));
  const result = pageOf(games, asked);
  expect([result.page, result.pages, result.shown.length]).toEqual([page, pages, shown]);
});

describe('the address', () => {
  it('gives back the view that was written', () => {
    const view = { category: 'Puzzle', search: 'a&b = é', page: 3 };
    expect(readView(writeView(view), ['Puzzle'])).toEqual(view);
  });

  it('is empty for the whole list, and ignores what it does not know', () => {
    const whole = { category: '', search: '', page: 1 };
    expect(writeView({ ...whole, search: '  ' })).toBe('');
    expect(readView('?category=Chess&page=two', ['Puzzle'])).toEqual(whole);
  });
});
