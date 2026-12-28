import { expect, test, type Page, type Route } from '@playwright/test';
import { LARGEST_DOWNLOAD_BYTES } from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import { evidence, LOADED_WITHIN_MS, loaded, open } from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1280, height: 800 };
const BLOCKED = '**/grass_nor.jpg';
const slow = { timeout: LOADED_WITHIN_MS };

const canvasWidth = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width);

test.use({ viewport: PHONE, hasTouch: true });

test('a bar shows the progress, and the first round needs at most 6 MB', async ({ page }) => {
  const problems = watchForProblems(page);
  const bodies: Promise<number>[] = [];
  page.on('response', (r) => bodies.push(r.body().then((body) => body.length)));
  let held: Route | undefined;
  await page.route('**/sky.hdr', (route) => {
    held = route;
  });
  await page.goto('/?quality=lighter');
  const bar = page.getByRole('progressbar');
  await expect.poll(() => bar.evaluate((p: HTMLProgressElement) => p.value), slow).toBeCloseTo(0.8);
  await expect(page.getByText('Loading the farm', { exact: true })).toBeVisible();
  await expect(page.locator('#hud')).toBeHidden();
  await evidence(page, 'loading');
  await held!.continue();
  await loaded(page);
  await expect(bar).toBeHidden();
  const bytes = (await Promise.all(bodies)).reduce((sum, size) => sum + size, 0);
  expect(bytes).toBeLessThanOrEqual(LARGEST_DOWNLOAD_BYTES);
  expect(problems).toEqual([]);
});

test('a missing picture is said, and a tap or space tries again', async ({ page }) => {
  const problems = watchForProblems(page);
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url().split('/').pop()!));
  await page.route(BLOCKED, (route) => route.abort());
  await page.goto('/?quality=lighter');
  const message = page.getByText('Could not load the farm.');
  await expect(message).toBeVisible(slow);
  await evidence(page, 'load-failed');

  asked.length = 0;
  await page.keyboard.press('Space');
  await expect.poll(() => asked, slow).toEqual(['grass_nor.jpg']);
  await expect(message).toBeVisible(slow);

  await page.unroute(BLOCKED);
  await page.touchscreen.tap(PHONE.width / 2, PHONE.height / 2);
  await loaded(page);
  await expect(page.getByText('Pick every hen once')).toBeVisible();
  expect(problems.filter((problem) => !problem.includes('net::ERR_FAILED'))).toEqual([]);
});

test.describe('the picture', () => {
  test.use({ deviceScaleFactor: 3 });

  test('has up to 2 pixels per CSS px when full and 1 when lighter', async ({ page }) => {
    test.slow();
    const problems = watchForProblems(page);
    await open(page, 'full');
    expect(await canvasWidth(page)).toBe(2 * PHONE.width);
    await open(page, 'lighter');
    expect(await canvasWidth(page)).toBe(PHONE.width);
    expect(problems).toEqual([]);
  });
});

for (const [shot, viewport, deviceScaleFactor] of [
  ['farm-375', PHONE, 2],
  ['farm-wide', WIDE, 1],
] as const) {
  test.describe(shot, () => {
    test.use({ viewport, deviceScaleFactor });

    test('shows the full picture without complaint', async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await open(page, 'full');
      await page.keyboard.press('ArrowLeft');
      await evidence(page, shot);
      expect(problems).toEqual([]);
    });
  });
}
