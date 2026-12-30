import { expect, test, type Page } from '@playwright/test';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { plantGarden } from '../../../src/logic/hens/planting';
import { HEN_SPEED_LIMIT } from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import {
  keepCalmHens,
  evidence,
  frames,
  frameTakes,
  hideTab,
  loaded,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  walkUpAndTap,
  type FarmState,
} from './support';

const SLOW_FRAME_MS = 100;
const LEVEL_UNLIKE_THE_GARDEN = 4;

test.use({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true });
test.beforeEach(({ page }) => ownFrameClock(page));

const canvasWidth = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width);

test('slow play makes the picture lighter and keeps the round, a pause does not', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
  await keepCalmHens(page);
  await page.goto('/');
  await loaded(page);
  await walkUpAndTap(page);
  await page.keyboard.press('p');
  await frameTakes(page, SLOW_FRAME_MS);
  await frames(page, 15);
  await hideTab(page, true);
  await hideTab(page, false);
  await frames(page, 2);
  expect((await state(page)).quality).toBe('full');
  expect(await canvasWidth(page)).toBe(750);

  await page.evaluate(() => {
    let last: FarmState;
    new MutationObserver((_, observer) => {
      const now: FarmState = JSON.parse(document.body.dataset.state!);
      if (now.quality === 'lighter') {
        Object.assign(window, { switched: [last, now] });
        observer.disconnect();
      }
      last = now;
    }).observe(document.body, { attributes: true });
  });
  await page.keyboard.press('p');
  await expect.poll(async () => (await state(page)).quality, { timeout: 30_000 }).toBe('lighter');
  const [before, after] = await page.evaluate(
    () => (window as unknown as { switched: [FarmState, FarmState] }).switched,
  );
  expect(after.picked).toEqual(before.picked);
  expect(after.picked).toHaveLength(1);
  expect(after.rings.yellow).toEqual(before.rings.yellow);
  expect(after.hens).toHaveLength(before.hens.length);
  after.hens.forEach(({ x, z }, id) => {
    const hen = before.hens[id]!;
    expect(Math.hypot(x - hen.x, z - hen.z)).toBeLessThan((HEN_SPEED_LIMIT * SLOW_FRAME_MS) / 900);
  });
  expect(await canvasWidth(page)).toBe(375);
  await expect(page.getByText('Level 1 · Picked 1/5')).toBeVisible();
  await evidence(page, 'lighter-375');
  expect(problems).toEqual([]);
});

test.describe('counting frames', () => {
  test.use({ viewport: { width: 320, height: 480 }, deviceScaleFactor: 1 });
  test.beforeEach(({ page }) => skipDrawing(page));

  test('the freeze while the farm is first drawn does not count as slow play', async ({ page }) => {
    await page.addInitScript(() => {
      const takes: number[] = [];
      Object.assign(window, { takes, drawnOnce: false });
      Object.defineProperty(window, 'frameMs', { get: () => takes.shift() ?? 1000 / 60, set() {} });
      const read = WebGL2RenderingContext.prototype.readPixels;
      WebGL2RenderingContext.prototype.readPixels = function (...given: unknown[]) {
        Object.assign(window, { drawnOnce: true });
        takes.push(5000, ...Array<number>(16).fill(100));
        read.apply(this, given as Parameters<typeof read>);
      };
    });
    await keepCalmHens(page);
    await page.goto('/');
    await loaded(page);
    await page.waitForFunction(
      () => {
        const { drawnOnce, takes } = window as unknown as { drawnOnce: boolean; takes: number[] };
        return drawnOnce && takes.length === 0;
      },
      undefined,
      { polling: 100 },
    );
    await frames(page, 2);
    expect((await state(page)).quality).toBe('full');
  });

  test('a long wait in a hidden tab does not count as slow play', async ({ page }) => {
    await keepCalmHens(page);
    await page.goto('/');
    await loaded(page);
    const quality = await page.evaluate(async (slow) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const takes = (frameMs: number) => Object.assign(window, { frameMs });
      const tab = (hidden: boolean) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      const draw = async (count: number) => {
        for (let i = 0; i < count; i++) await frame();
      };
      press('KeyP');
      await draw(2);
      press('Space');
      takes(slow);
      await draw(5);
      tab(true);
      tab(false);
      press('Space');
      takes(5000);
      await draw(1);
      takes(slow);
      await draw(12);
      const state: FarmState = JSON.parse(document.body.dataset.state!);
      return [state.name, state.quality];
    }, SLOW_FRAME_MS);
    expect(quality).toEqual(['Playing', 'full']);
  });
});

test('the lighter picture alone draws a soft spot under each hen and the farmer', async ({
  page,
}) => {
  await skipDrawing(page);
  await page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level: LEVEL_UNLIKE_THE_GARDEN })],
  );
  await page.addInitScript(() => {
    const spots = new Set<number>();
    Object.assign(window, { spots });
    WebGL2RenderingContext.prototype.drawElementsInstanced = (_, corners, __, ___, count) => {
      if (corners === 6) spots.add(count);
    };
  });
  const drawnSpots = async () => {
    await page.evaluate(() => (window as unknown as { spots: Set<number> }).spots.clear());
    await frames(page, 2);
    return page.evaluate(() => [...(window as unknown as { spots: Set<number> }).spots]);
  };
  await keepCalmHens(page);
  await page.goto('/');
  await loaded(page);
  const underAll = (await state(page)).hens.length + 1;
  const { trees, bushes } = plantGarden();
  for (const plants of [trees.length, bushes.length, trees.length + bushes.length]) {
    expect(underAll).not.toBe(plants);
  }
  expect(await drawnSpots()).not.toContain(underAll);
  await frameTakes(page, SLOW_FRAME_MS);
  await expect.poll(async () => (await state(page)).quality, { timeout: 30_000 }).toBe('lighter');
  expect(await drawnSpots()).toContain(underAll);
  await open(page);
  expect(await drawnSpots()).toContain(underAll);
});

test('the lighter picture is ready before play and smooths its edges', async ({ page }) => {
  await skipDrawing(page);
  await page.addInitScript(() => {
    Object.assign(window, { programs: 0 });
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      (window as unknown as { programs: number }).programs++;
      link.call(this, program);
    };
  });
  const programs = () => page.evaluate(() => (window as unknown as { programs: number }).programs);
  await keepCalmHens(page);
  await page.goto('/');
  await loaded(page);
  await frames(page, 2);
  const readied = await programs();
  await frameTakes(page, SLOW_FRAME_MS);
  await expect.poll(async () => (await state(page)).quality, { timeout: 30_000 }).toBe('lighter');
  await frames(page, 2);
  expect(await programs()).toBe(readied);

  await open(page);
  expect(
    await page
      .locator('canvas')
      .evaluate(
        (canvas: HTMLCanvasElement) =>
          canvas.getContext('webgl2')!.getContextAttributes()!.antialias,
      ),
  ).toBe(true);
});

test('an address that asks for the full picture keeps it', async ({ page }) => {
  await skipDrawing(page);
  await open(page, 'full');
  await frameTakes(page, SLOW_FRAME_MS);
  await frames(page, 15);
  expect((await state(page)).quality).toBe('full');
  expect(await canvasWidth(page)).toBe(750);
});
