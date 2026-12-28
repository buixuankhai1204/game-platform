import { expect, test, type Page } from '@playwright/test';
import {
  BUTTON_PX,
  HEN_LENGTH,
  HUD_BAR_PX,
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_TEXT_PX,
  YARD,
} from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import { evidence, nextFrames, open, pickByPointer, state, walkByKeys } from './support';

const PHONE = { width: 375, height: 667 };

const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);
const picked = async (page: Page) => (await state(page)).picked;
const places = async (page: Page) => (await state(page)).hens.map(({ x, z }) => [x, z]);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(PHONE);
});

test('a round is won with keys, and a later press starts another', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  const hint = page.getByText('Pick every hen once');
  await expect(hint).toBeVisible();
  const before = await places(page);
  for (let id = 0; id < before.length; id++) {
    await walkByKeys(page, id);
    await wait(page, PICK_GAP_SECONDS);
    await page.keyboard.press('Space');
    if (id === 0) {
      await page.waitForFunction(() => JSON.parse(document.body.dataset.state!).hens[0].lift > 0.2);
      await expect(page.getByText('Picked 1/5')).toBeVisible();
      await expect(hint).toBeHidden();
      await expect.poll(async () => (await state(page)).hens[0]!.lift).toBe(0);
      await evidence(page, 'playing-375');
    }
  }
  await expect.poll(async () => (await state(page)).name).toBe('Won');
  await page.keyboard.press('Space');
  await nextFrames(page);
  await expect(page.getByText('Level 1 done!')).toBeVisible();
  await evidence(page, 'won');
  expect((await state(page)).name).toBe('Won');
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  expect(await picked(page)).toEqual([]);
  expect(await places(page)).not.toEqual(before);
  expect(problems).toEqual([]);
});

test('a round is won with a pointer alone', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  for (let id = 0; id < 5; id++) {
    await wait(page, PICK_GAP_SECONDS);
    await pickByPointer(page, id);
    await expect.poll(async () => (await picked(page)).length).toBe(id + 1);
  }
  expect((await state(page)).name).toBe('Won');
  expect(problems).toEqual([]);
});

test('a repeated hen loses, by pointer and by keys, but not by a double press', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await walkByKeys(page, 0);
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect.poll(() => picked(page)).toEqual([0]);
  expect((await state(page)).name).toBe('Playing');
  await wait(page, PICK_GAP_SECONDS);
  await pickByPointer(page, 1);
  await wait(page, PICK_GAP_SECONDS);
  await pickByPointer(page, 1);
  await expect.poll(async () => (await state(page)).name).toBe('Lost');
  expect((await state(page)).rings).toEqual({ white: null, red: 1, yellow: [0] });
  await expect(page.getByText('Same hen twice!')).toBeVisible();
  await evidence(page, 'lost');
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.mouse.click(PHONE.width / 2, PHONE.height / 2);
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await pickByPointer(page, 0);
  await wait(page, PICK_GAP_SECONDS);
  await pickByPointer(page, 0);
  await expect.poll(async () => (await state(page)).name).toBe('Lost');
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.mouse.click(PHONE.width / 2, PHONE.height / 2);
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await walkByKeys(page, 0);
  await page.keyboard.down('Space');
  await wait(page, PICK_GAP_SECONDS);
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await wait(page, 0.2);
  expect((await state(page)).name).toBe('Playing');
  expect(await picked(page)).toEqual([0]);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).name).toBe('Lost');
  expect(problems).toEqual([]);
});

test('releasing the left mouse button ends the walk while the right one is held', async ({
  page,
}) => {
  await open(page);
  const start = (await state(page)).farmer;
  await page.mouse.move(PHONE.width / 2, PHONE.height - 20);
  await page.mouse.down();
  await page.mouse.down({ button: 'right' });
  await expect.poll(async () => (await state(page)).farmer.z).toBeGreaterThan(start.z);
  await page.mouse.up();
  const stopped = (await state(page)).farmer.z;
  await page.waitForTimeout(500);
  expect((await state(page)).farmer.z - stopped).toBeLessThan(0.5);
});

async function expectReadable(page: Page) {
  const size = page.viewportSize()!;
  if (size.width > size.height) {
    const count = (await page.locator('#bar').boundingBox())!;
    const panel = (await page.locator('#panel').boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(HUD_BAR_PX);
    expect(panel.x).toBeGreaterThanOrEqual(count.x + count.width);
    expect(panel.x + panel.width).toBeLessThanOrEqual(size.width - 2 * BUTTON_PX);
  }
  for (const text of await page.locator('#bar, #panel span').all()) {
    const box = (await text.boundingBox())!;
    const font = await text.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    expect(await text.evaluate((e) => e.scrollWidth <= e.clientWidth || !e.clientWidth)).toBe(true);
  }
}

test('the text is large enough and whole, upright and sideways', async ({ page }) => {
  await open(page);
  for (const size of [PHONE, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await expect(page.getByText('Arrows + space, or hold + tap')).toBeVisible();
    await expectReadable(page);
  }
  await walkByKeys(page, 0);
  await page.keyboard.press('Space');
  await wait(page, PICK_GAP_SECONDS);
  await page.keyboard.press('Space');
  for (const size of [{ width: 667, height: 375 }, PHONE]) {
    await page.setViewportSize(size);
    await expect(page.getByText('Tap or space to try again')).toBeVisible();
    await expectReadable(page);
  }
});

function stageNextFlock(page: Page, hens: [number, number][]) {
  const draws = hens.flatMap(([x, z]) => [
    x / (YARD.width - HEN_LENGTH) + 0.5,
    z / (YARD.length - HEN_LENGTH) + 0.5,
  ]);
  return page.evaluate((draws) => {
    const random = Math.random;
    Math.random = () => draws.shift() ?? random();
  }, draws);
}

test('the end panel moves off the ringed hens in a squat upright window', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 800, height: 850 });
  await open(page);
  const lose = async (first: number, repeated: number) => {
    for (const id of [first, repeated, repeated]) {
      await walkByKeys(page, id);
      await wait(page, PICK_GAP_SECONDS);
      await page.keyboard.press('Space');
    }
    await expect.poll(async () => (await state(page)).name).toBe('Lost');
  };
  await lose(0, 1);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await stageNextFlock(page, [
    [0, -6.4],
    [0, 6.4],
    [-3, 0],
    [3, 0],
    [3, 3],
  ]);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await lose(1, 0);
  await nextFrames(page);
  const panel = (await page.locator('#panel').boundingBox())!;
  for (const { x, y } of (await state(page)).hens.slice(0, 2).map((hen) => hen.screen)) {
    const under =
      x > panel.x && x < panel.x + panel.width && y > panel.y && y < panel.y + panel.height;
    expect(under).toBe(false);
  }
});
