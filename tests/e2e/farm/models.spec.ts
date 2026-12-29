import { expect, test, type Page } from '@playwright/test';
import {
  FARMER_SPEED,
  PICK_GAP_SECONDS,
  PICKED_LOOKS_ALIKE_WITHIN_SECONDS,
} from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import {
  evidence,
  nextFrames,
  open,
  ownFrameClock,
  pickByKeys,
  skipDrawing,
  state,
  type FarmState,
  type Placed,
} from './support';

test.describe.configure({ timeout: 90_000 });

const sideOn = (hens: FarmState['hens']) =>
  (hens as unknown as (Placed & { heading: number })[])
    .filter((hen) => Math.abs(Math.cos(hen.heading)) > 0.9)
    .sort((a, b) => b.screen.y - a.screen.y)[0];

async function closeUp(page: Page, name: string, { screen }: Placed, width = 200, height = 180) {
  const folder = process.env.EVIDENCE_DIR;
  if (!folder) return;
  const clip = { x: screen.x - width / 2, y: screen.y - height * 0.65, width, height };
  await page.screenshot({ path: `${folder}/${name}.jpg`, quality: 85, clip });
}

const holdDrawing = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(window, { drawing: false });
    for (const draw of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ] as const) {
      const real = WebGL2RenderingContext.prototype[draw] as (...given: number[]) => void;
      WebGL2RenderingContext.prototype[draw] = function (this: unknown, ...given: number[]) {
        if ((window as unknown as { drawing: boolean }).drawing) real.apply(this, given);
      };
    }
  });

async function drawNow(page: Page, milliseconds = 50) {
  await page.evaluate(() => Object.assign(window, { drawing: true }));
  await page.clock.runFor(milliseconds);
  await page.evaluate(() => Object.assign(window, { drawing: false }));
}

async function drawTwoFrames(page: Page) {
  await page.evaluate(() => Object.assign(window, { drawing: true }));
  await nextFrames(page);
  await page.evaluate(() => Object.assign(window, { drawing: false }));
}

test.describe('close up', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

  test('draws a hen and the farmer without complaint', async ({ page }) => {
    const problems = watchForProblems(page);
    await page.clock.install();
    await holdDrawing(page);
    await open(page);
    await page.clock.pauseAt(Date.now() + 60_000);
    await drawNow(page);
    await closeUp(page, 'farmer-close', (await state(page)).farmer, 120, 150);
    let hen: Placed | undefined;
    await expect(async () => {
      await page.clock.runFor(200);
      expect(sideOn((await state(page)).hens)).toBeDefined();
      await drawNow(page);
      hen = sideOn((await state(page)).hens);
      expect(hen).toBeDefined();
    }).toPass({ intervals: [50] });
    await closeUp(page, 'hen-close', hen!, 110, 100);
    expect(problems).toEqual([]);
  });

  test('draws a pecking hen without complaint', async ({ page }) => {
    const problems = watchForProblems(page);
    await page.addInitScript(() => {
      let seed = 1;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    });
    await ownFrameClock(page);
    await page.addInitScript(() => Object.assign(window, { frameMs: 0 }));
    await holdDrawing(page);
    await open(page, 'full');
    const side = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          let framesSeen = 0;
          const observer = new MutationObserver(() => {
            const { hens } = JSON.parse(document.body.dataset.state!);
            const found = hens.findIndex(
              (hen: { mode: string; heading: number }) =>
                hen.mode === 'peck' && Math.abs(Math.cos(hen.heading)) > 0.8,
            );
            framesSeen = found < 0 ? 0 : framesSeen + 1;
            if (framesSeen < 6) return;
            observer.disconnect();
            Object.assign(window, { frameMs: 0, drawing: true });
            done(found);
          });
          observer.observe(document.body, { attributeFilter: ['data-state'] });
          Object.assign(window, { frameMs: 50, drawing: false });
        }),
    );
    await nextFrames(page);
    const hen = (await state(page)).hens[side]!;
    await closeUp(page, 'pecking', hen, 110, 90);
    expect(problems).toEqual([]);
  });

  test('walks the farmer a step between one picture and the next', async ({ page }) => {
    const problems = watchForProblems(page);
    await page.clock.install();
    await holdDrawing(page);
    await open(page);
    await page.clock.pauseAt(Date.now() + 60_000);
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(300);
    let from = (await state(page)).farmer;
    for (const frame of [1, 2, 3, 4]) {
      await page.clock.runFor(80);
      await drawNow(page, 20);
      const { farmer } = await state(page);
      const gone = Math.hypot(farmer.x - from.x, farmer.z - from.z);
      expect(gone).toBeGreaterThan(FARMER_SPEED * 0.06);
      expect(gone).toBeLessThan(FARMER_SPEED * 0.14);
      await closeUp(page, `walk-${frame}`, farmer, 240, 220);
      from = farmer;
    }
    expect(problems).toEqual([]);
  });
});

test('a pick and then a repeat are really drawn in a small window', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  const problems = watchForProblems(page);
  await holdDrawing(page);
  await open(page);
  await pickByKeys(page, 0);
  await drawTwoFrames(page);
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
  await pickByKeys(page, 0);
  expect(await state(page)).toMatchObject({ name: 'Lost', rings: { red: 0 } });
  await drawTwoFrames(page);
  expect(problems).toEqual([]);
});

test('a picked hen is back on the ground as soon as she must look like the rest', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const problems = watchForProblems(page);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
  await open(page);
  await pickByKeys(page, 0);
  await page.waitForTimeout(PICKED_LOOKS_ALIKE_WITHIN_SECONDS * 1000 + 50);
  expect((await state(page)).picked).toEqual([0]);
  await expect
    .poll(async () => (await state(page)).hens.filter((hen) => hen.lift !== 0))
    .toEqual([]);
  await evidence(page, 'after-pick');
  expect(problems).toEqual([]);
});
