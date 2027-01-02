import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { pagesFor } from '../../../scripts/pages.mjs';
import { GAMES_PER_PAGE, categoriesOf, gamesFrom } from '../../../src/logic/list/list';
import { evidence, watchForProblems } from '../support';

const files = pagesFor(readdirSync('.'), 'production');
const games = gamesFrom(
  Object.fromEntries(files.map((file) => [file, readFileSync(file, 'utf8')])),
);
const names = games.map(({ name }) => name);
const pages = Math.ceil(games.length / GAMES_PER_PAGE);

const shown = (page: Page) => page.locator('#games h2');
const search = (page: Page) => page.getByLabel('Search');
const inNav = (page: Page, nav: string, name: string) =>
  page.getByRole('navigation', { name: nav }).getByRole('link', { name, exact: true });

const openWithoutStarting = (page: Page) =>
  page.route('**/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));

let problems: string[];
test.beforeEach(({ page }) => {
  problems = watchForProblems(page);
});
test.afterEach(() => expect(problems).toEqual([]));

test('the pages together list every game, without an engine', async ({ page }) => {
  const scripts: Promise<number>[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') {
      scripts.push(response.body().then((body) => body.length));
    }
  });
  await page.goto('/list');
  const seen: string[] = [];
  for (let number = 1; number <= pages; number++) {
    await expect(inNav(page, 'Pages', String(number))).toHaveAttribute('aria-current', 'page');
    seen.push(...(await shown(page).allTextContents()));
    if (number < pages) await inNav(page, 'Pages', 'Next').click();
  }
  expect(seen).toEqual(names);
  await expect(inNav(page, 'Pages', 'Next')).toHaveCount(0);
  expect((await Promise.all(scripts)).reduce((sum, size) => sum + size, 0)).toBeLessThan(100_000);
});

test('each game shows its category and sentence and opens', async ({ page }) => {
  const moth = games.find(({ address }) => address === 'lantern-moth.html')!;
  await page.goto('/list.html?q=lantern+moth');
  const ticket = page.getByRole('link', { name: moth.name });
  await expect(ticket).toContainText(moth.category);
  await expect(ticket).toContainText(moth.sentence);
  await openWithoutStarting(page);
  await ticket.click();
  await expect(page).toHaveURL(/\/lantern-moth\.html$/);
  await expect(page).toHaveTitle(moth.name);
});

test('category, search and page stay through reload, back and forward', async ({ page }) => {
  await page.goto('/list?page=99');
  await expect(inNav(page, 'Pages', String(pages))).toHaveAttribute('aria-current', 'page');
  await inNav(page, 'Categories', 'Puzzle').click();
  await expect(page).toHaveURL(/\/list\?category=Puzzle$/);
  await expect(inNav(page, 'Categories', 'Puzzle')).toHaveAttribute('aria-current', 'true');
  await search(page).pressSequentially('  MÓTH ');
  await expect(shown(page)).toHaveText(['Lantern Moth']);
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('link')).toHaveCount(0);

  await page.reload();
  await expect(search(page)).toHaveValue('MÓTH');
  await expect(shown(page)).toHaveText(['Lantern Moth']);
  await page.goBack();
  await expect(page).toHaveURL(/page=99$/);
  await expect(search(page)).toHaveValue('');
  await expect(inNav(page, 'Categories', 'All')).toHaveAttribute('aria-current', 'true');
  await page.goForward();
  await expect(shown(page)).toHaveText(['Lantern Moth']);
});

test('Previous and a new search go back to page 1', async ({ page }) => {
  await page.goto('/list?page=2');
  await inNav(page, 'Pages', 'Previous').click();
  await expect(inNav(page, 'Pages', '1')).toHaveAttribute('aria-current', 'page');
  await expect(inNav(page, 'Pages', 'Previous')).toHaveCount(0);
  await inNav(page, 'Pages', '2').click();
  await expect(page).toHaveURL(/\/list\?page=2$/);
  await search(page).pressSequentially('e');
  await expect(page).toHaveURL(/\/list\?q=e$/);
});

test('choosing the chosen category again leaves Back one step away', async ({ page }) => {
  await page.goto('/list');
  for (let time = 0; time < 3; time++) await inNav(page, 'Categories', 'Puzzle').click();
  await page.goBack();
  await expect(page).toHaveURL(/\/list$/);
  await expect(inNav(page, 'Categories', 'All')).toHaveAttribute('aria-current', 'true');
});

test('nothing found says so, and one button brings everything back', async ({ page }) => {
  await page.goto('/list?category=Memory&q=<b>zebra</b>');
  await expect(page.getByText('No game fits this search.')).toBeVisible();
  await expect(shown(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show all games' }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(search(page)).toHaveValue('');
  await expect(shown(page)).toHaveText(names.slice(0, GAMES_PER_PAGE));
});

test('the keyboard alone searches, chooses a category and a page, and opens a game', async ({
  page,
}) => {
  await page.goto('/list');
  await page.keyboard.press('Tab');
  await expect(search(page)).toBeFocused();
  await page.keyboard.type('a');
  for (let step = 0; step < 2; step++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const [first] = categoriesOf(games);
  await expect(inNav(page, 'Categories', first!)).toBeFocused();
  await expect(page).toHaveURL(`/list?category=${first}&q=a`);

  await page.goto('/list');
  await inNav(page, 'Pages', '2').press('Enter');
  await expect(page.getByRole('status')).toBeFocused();
  await expect(page.getByRole('status')).toBeInViewport();
  await openWithoutStarting(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle(names[GAMES_PER_PAGE]!);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

  test('a tap chooses, and nothing is wider than the screen', async ({ page }) => {
    await page.goto('/list');
    await evidence(page, 'games-list-phone');
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await width()).toBe(375);
    await inNav(page, 'Pages', '2').tap();
    await expect(shown(page)).toHaveText(names.slice(GAMES_PER_PAGE, 2 * GAMES_PER_PAGE));
    await expect(page.getByRole('status')).toBeInViewport();
    expect(await width()).toBe(375);
    for (const link of await page.locator('.choice').all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});
