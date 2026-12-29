import { expect, test, type Page, type Route } from '@playwright/test';
import { LARGEST_DOWNLOAD_BYTES, PICK_GAP_SECONDS } from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import {
  evidence,
  LOADED_WITHIN_MS,
  loaded,
  nextFrames,
  open,
  pickByKeys,
  state,
  walkByKeys,
  skipDrawing,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1280, height: 800 };
const SMALL = { width: 320, height: 240 };
const BLOCKED = '**/grass_nor.jpg';
const slow = { timeout: LOADED_WITHIN_MS };

const canvasWidth = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width);

test.use({ viewport: PHONE, hasTouch: true });

test('a bar shows the progress, and the first round needs at most 6 MB', async ({ page }) => {
  const problems = watchForProblems(page);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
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
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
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
  const expected = ['net::ERR_FAILED', 'Could not load assets/farm/grass_nor.jpg'];
  expect(problems.filter((problem) => !expected.some((text) => problem.includes(text)))).toEqual(
    [],
  );
});

test.describe('the picture', () => {
  test.use({ viewport: SMALL, deviceScaleFactor: 3 });

  test('draws shadows and up to 2 pixels per CSS px when full, neither when lighter', async ({
    page,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await skipDrawing(page);
    await open(page, 'full');
    expect((await state(page)).shadows).toBe(true);
    expect(await canvasWidth(page)).toBe(2 * SMALL.width);
    await open(page, 'lighter');
    expect((await state(page)).shadows).toBe(false);
    expect(await canvasWidth(page)).toBe(SMALL.width);
    expect(problems).toEqual([]);
  });
});

async function loseWithRings(page: Page, shape: string) {
  await walkByKeys(page, 0);
  await evidence(page, `farm-${shape}`);
  for (const id of [0, 1, 0]) {
    await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
    await pickByKeys(page, id);
  }
  await expect.poll(async () => (await state(page)).name, slow).toBe('Lost');
  await nextFrames(page);
  await evidence(page, `lost-${shape}`);
}

for (const [shape, viewport, deviceScaleFactor] of [
  ['375', PHONE, 2],
  ['wide', WIDE, 1],
] as const) {
  test.describe(shape, () => {
    test.use({ viewport, deviceScaleFactor });

    test('pictures the rings on the full picture', async ({ page }) => {
      test.skip(!process.env.EVIDENCE_DIR, 'only makes screenshots');
      test.setTimeout(600_000);
      const problems = watchForProblems(page);
      await open(page, 'full');
      await loseWithRings(page, shape);
      expect(problems).toEqual([]);
    });
  });
}
