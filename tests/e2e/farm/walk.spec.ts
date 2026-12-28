import { expect, test, type Page } from '@playwright/test';
import { YARD } from '../../../src/logic/hens/rules';
import { FARMER_HALF_WIDTH } from '../../../src/logic/hens/steering';
import { watchForProblems } from '../support';
import { evidence, open, state } from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };

const farmer = async (page: Page) => (await state(page)).farmer;

const offBy = (page: Page, to: { x: number; y: number }) => async () => {
  const { screen } = await farmer(page);
  return Math.hypot(screen.x - to.x, screen.y - to.y);
};

async function expectStill(page: Page) {
  const frames = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  await frames();
  const before = await farmer(page);
  await frames();
  expect(await farmer(page)).toEqual(before);
}

for (const [size, name, length] of [
  [PHONE, 'walk-375', YARD.length],
  [WIDE, 'walk-wide', YARD.width],
] as const) {
  test(`the up arrow walks up the screen to the fence, ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.setViewportSize(size);
    await open(page);
    const { farmer: start, hens } = await state(page);
    expect(hens).toHaveLength(5);
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await farmer(page)).screen.y).toBeLessThan(start.screen.y - 30);
    await evidence(page, name);
    await expect
      .poll(async () => Math.hypot((await farmer(page)).x, (await farmer(page)).z))
      .toBeCloseTo(length / 2 - FARMER_HALF_WIDTH);
    await expectStill(page);
    expect(Math.abs((await farmer(page)).screen.x - start.screen.x)).toBeLessThan(1);
    expect(problems).toEqual([]);
  });
}

test('a finger walks the farmer to it, a second one is ignored', async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const problems = watchForProblems(page);
  await open(page);
  const touch = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((point, id) => ({ ...point, id })),
    });
  for (const size of [PHONE, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await state(page)).width).toBe(size.width);
    const { hens } = await state(page);
    const first = { x: size.width * 0.3, y: size.height * 0.7 };
    while (hens.some(({ screen }) => Math.hypot(screen.x - first.x, screen.y - first.y) <= 28)) {
      first.x += 10;
    }
    await send('touchStart', first);
    await send('touchStart', first, { x: size.width * 0.8, y: size.height * 0.3 });
    await expect.poll(offBy(page, first)).toBeLessThan(1);
    await send('touchEnd');
  }
  await expectStill(page);
  expect(problems).toEqual([]);
  await context.close();
});

test('a key held when the window loses focus walks no further', async ({ page }) => {
  await open(page);
  const start = await farmer(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await farmer(page)).screen.x).toBeGreaterThan(start.screen.x);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expectStill(page);
});
