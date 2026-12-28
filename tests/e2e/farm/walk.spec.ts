import { expect, test, type Page } from '@playwright/test';
import { FARMER_ROOM, YARD } from '../../../src/logic/hens/rules';
import { FARMER_HALF_WIDTH } from '../../../src/logic/hens/steering';
import { watchForProblems } from '../support';
import { evidence, frames, nextFrames, open, skipDrawing, state, type FarmState } from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };

const farmer = async (page: Page) => (await state(page)).farmer;

const offBy = (page: Page, to: { x: number; y: number }) => async () => {
  const { screen } = await farmer(page);
  return Math.hypot(screen.x - to.x, screen.y - to.y);
};

async function expectStill(page: Page) {
  await nextFrames(page);
  const before = await farmer(page);
  await nextFrames(page);
  expect(await farmer(page)).toEqual(before);
}

const BEFORE_ANY_HEN_PX = 10;

const watchFirstStretch = (page: Page, fromY: number) =>
  page.evaluate((below) => {
    new MutationObserver((_, observer) => {
      const { farmer }: FarmState = JSON.parse(document.body.dataset.state!);
      if (farmer.screen.y >= below) return;
      Object.assign(window, { early: farmer.screen });
      observer.disconnect();
    }).observe(document.body, { attributeFilter: ['data-state'] });
  }, fromY - BEFORE_ANY_HEN_PX);

const firstStretch = async (page: Page) => {
  const seen = await page.waitForFunction(() => (window as unknown as { early?: object }).early);
  return (await seen.jsonValue()) as { x: number; y: number };
};

for (const [size, name, axis, length] of [
  [PHONE, 'walk-375', 'z', YARD.length],
  [WIDE, 'walk-wide', 'x', YARD.width],
] as const) {
  test(`the up arrow walks up the screen to the fence, ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.setViewportSize(size);
    await open(page);
    const { farmer: start, hens } = await state(page);
    expect(hens).toHaveLength(5);
    await watchFirstStretch(page, start.screen.y);
    await page.keyboard.down('ArrowUp');
    const early = await firstStretch(page);
    expect(Math.abs(early.x - start.screen.x)).toBeLessThan(1);
    await evidence(page, name);
    await expect
      .poll(async () => (await farmer(page))[axis])
      .toBeCloseTo(FARMER_HALF_WIDTH - length / 2);
    await expectStill(page);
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

const watchCloseness = (page: Page) =>
  page.evaluate(() => {
    const seen = { closest: Infinity };
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const { farmer, hens }: FarmState = JSON.parse(document.body.dataset.state!);
      for (const hen of hens) {
        seen.closest = Math.min(seen.closest, Math.hypot(hen.x - farmer.x, hen.z - farmer.z));
      }
    }).observe(document.body, { attributeFilter: ['data-state'] });
  });

const closest = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { closest: number } }).seen.closest);

const away = async (page: Page, id: number) => {
  const { farmer, hens } = await state(page);
  return Math.hypot(hens[id]!.x - farmer.x, hens[id]!.z - farmer.z);
};

const TOUCHING = FARMER_ROOM + 0.15;
const PUSHED_FRAMES = 20;
const HENS_WALKED_AT = [0, 1];

const walkAt = (page: Page, id: number) =>
  page.waitForFunction(
    ({ id, touching, frames }) => {
      const { side, farmer, hens }: FarmState = JSON.parse(document.body.dataset.state!);
      const x = hens[id]!.x - farmer.x;
      const z = hens[id]!.z - farmer.z;
      const held = window as unknown as { pushed?: number };
      held.pushed = (held.pushed ?? 0) + (Math.hypot(x, z) < touching ? 1 : 0);
      const done = held.pushed >= frames;
      if (done) held.pushed = 0;
      const wanted =
        side === 'short'
          ? { ArrowLeft: -x, ArrowRight: x, ArrowUp: -z, ArrowDown: z }
          : { ArrowLeft: z, ArrowRight: -z, ArrowUp: -x, ArrowDown: x };
      for (const [code, distance] of Object.entries(wanted)) {
        const type = !done && distance > 0.1 ? 'keydown' : 'keyup';
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
      return done;
    },
    { id, touching: TOUCHING, frames: PUSHED_FRAMES },
  );

test('walking at a hen by key or by finger, the farmer never stands in her', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.setViewportSize(PHONE);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
  await open(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter');
  await watchCloseness(page);
  for (const id of HENS_WALKED_AT) await walkAt(page, id);
  await evidence(page, 'round-a-hen');

  await page.mouse.move(0, PHONE.height - 1);
  await page.mouse.down();
  for (const id of HENS_WALKED_AT) {
    await expect(async () => {
      const { screen } = (await state(page)).hens[id]!;
      await page.mouse.move(screen.x, screen.y);
      expect(await away(page, id)).toBeLessThan(TOUCHING);
    }).toPass({ intervals: [50] });
    await frames(page, PUSHED_FRAMES / 2);
  }
  await page.mouse.up();
  expect(await closest(page)).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
  expect(problems).toEqual([]);
});
