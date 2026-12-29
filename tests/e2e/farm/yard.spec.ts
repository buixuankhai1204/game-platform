import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_FAR_HEN_PX } from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import { drawNow, evidence, holdDrawing, open, skipDrawing, state } from './support';

const PHONE = { width: 375, height: 667 };
const TABLET = { width: 768, height: 1024 };
const WIDE = { width: 1440, height: 900 };
const BAR = 64;

async function expectWholeYard(page: Page, size: { width: number; height: number }) {
  await expect
    .poll(async () => {
      const s = await state(page);
      return [s.width, s.height];
    })
    .toEqual([size.width, size.height]);
  const { corners, side } = await state(page);
  expect(side).toBe(size.width > size.height ? 'long' : 'short');
  for (const { x, y } of corners) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(size.width);
    expect(y).toBeGreaterThan(BAR);
    expect(y).toBeLessThan(size.height);
  }
  expect(await page.locator('canvas').boundingBox()).toEqual({ x: 0, y: 0, ...size });
}

for (const size of [PHONE, { width: 667, height: 375 }, TABLET, WIDE]) {
  test(`the whole yard shows at ${size.width} by ${size.height}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.setViewportSize(size);
    if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
    await open(page);
    await expectWholeYard(page, size);
    if (size.width === 375 || size.height === 375) {
      expect((await state(page)).farHenLength).toBeGreaterThanOrEqual(SMALLEST_FAR_HEN_PX);
    }
    if (size === PHONE) await evidence(page, 'yard-375');
    if (size === TABLET) await evidence(page, 'wider-view-tablet');
    if (size === WIDE) await evidence(page, 'wider-view');
    expect(problems).toEqual([]);
  });
}

async function middleColour(page: Page) {
  const { farmer } = await state(page);
  const picture = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ picture, x, y }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${picture}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      context.drawImage(image, x - 35, y - 35, 70, 70, 0, 0, 70, 70);
      const { data } = context.getImageData(0, 0, 70, 70);
      return [0, 1, 2].map((channel) => {
        const values = data.filter((_, i) => i % 4 === channel).sort();
        return values[values.length >> 1]!;
      });
    },
    { picture, ...farmer.screen },
  );
}

for (const quality of ['full', 'lighter'] as const) {
  test(`the trodden patch is warm brown earth in the ${quality} picture`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.setViewportSize(PHONE);
    await page.clock.install();
    await holdDrawing(page);
    await open(page, quality);
    await page.clock.pauseAt(Date.now() + 60_000);
    await drawNow(page, 20);
    const [red, green, blue] = await middleColour(page);
    expect(red! / green!).toBeGreaterThan(1.15);
    expect(green! / blue!).toBeGreaterThan(1.2);
    if (quality === 'full' && process.env.EVIDENCE_DIR) {
      await expect(async () => {
        await page.clock.runFor(200);
        const { hens } = await state(page);
        expect(hens.some(({ x, z }) => Math.hypot(x, z) < 2.2)).toBe(true);
      }).toPass({ timeout: 25_000, intervals: [10] });
      await drawNow(page, 20);
      await evidence(page, 'earth-375');
    }
    expect(problems).toEqual([]);
  });
}

test('the whole yard still shows after the window turns', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.setViewportSize(PHONE);
  await skipDrawing(page);
  await open(page);
  for (const size of [WIDE, PHONE]) {
    await page.setViewportSize(size);
    await expectWholeYard(page, size);
  }
  expect(problems).toEqual([]);
});

test('without WebGL 2 the page says so and throws nothing', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.setViewportSize(PHONE);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      options?: unknown,
    ) {
      return kind === 'webgl2' ? null : original.call(this, kind, options);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.getByText('This game needs WebGL 2')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await evidence(page, 'no-webgl');
  expect(problems).toEqual([]);
});

async function scriptsOf(page: Page, path: string) {
  const bodies: Promise<string>[] = [];
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') bodies.push(r.text());
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  return (await Promise.all(bodies)).join('\n');
}

test('the farm page does not load Phaser', async ({ page }) => {
  await skipDrawing(page);
  const code = await scriptsOf(page, '/');
  expect(code).toContain('__THREE__');
  expect(code).not.toContain('phaser.io');
});

test('the coin room page does not load Three.js', async ({ page }) => {
  const code = await scriptsOf(page, '/coin-room.html');
  expect(code).toContain('phaser.io');
  expect(code).not.toContain('__THREE__');
});
