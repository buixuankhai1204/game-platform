import { expect, test, type Page } from '@playwright/test';
import {
  BUTTON_PX,
  HUD_BAR_PX,
  HUD_STRIP_PX,
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { watchForProblems } from '../support';
import {
  evidence,
  nextFrames,
  open,
  pickByKeys,
  pickByPointer,
  state,
  walkByKeys,
} from './support';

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
    await wait(page, PICK_GAP_SECONDS);
    await pickByKeys(page, id);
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
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await expect(async () => {
    await walkByKeys(page, 0);
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await nextFrames(page);
    expect(await picked(page)).toEqual([0]);
  }).toPass();
  expect((await state(page)).name).toBe('Playing');
  await wait(page, PICK_GAP_SECONDS);
  await pickByPointer(page, 1);
  await wait(page, PICK_GAP_SECONDS);
  await pickByPointer(page, 1);
  await expect.poll(async () => (await state(page)).name).toBe('Lost');
  expect((await state(page)).rings).toEqual({ white: null, red: 1, yellow: [0] });
  await expect(page.getByText('Same hen twice!')).toBeVisible();
  const stopped = await places(page);
  await nextFrames(page);
  expect(await places(page)).toEqual(stopped);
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
  await expect(async () => {
    await walkByKeys(page, 0);
    await page.keyboard.down('Space');
    await nextFrames(page);
    const now = await picked(page);
    if (now.length === 0) await page.keyboard.up('Space');
    expect(now).toEqual([0]);
  }).toPass();
  await wait(page, PICK_GAP_SECONDS);
  await walkByKeys(page, 0);
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await nextFrames(page);
  expect((await state(page)).name).toBe('Playing');
  expect(await picked(page)).toEqual([0]);
  await pickByKeys(page, 0);
  await expect.poll(async () => (await state(page)).name).toBe('Lost');
  expect(problems).toEqual([]);
});

test('the flock wanders while the round is played', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  const before = await places(page);
  await evidence(page, 'flock-start');
  if (process.env.EVIDENCE_DIR) await wait(page, 10);
  await expect
    .poll(async () => (await places(page)).filter((at, id) => `${at}` !== `${before[id]}`).length)
    .toBe(before.length);
  await evidence(page, 'flock-after-10s');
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

const SIZES = [
  { width: 375, height: 553 },
  PHONE,
  { width: 800, height: 850 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
];

async function expectReadable(page: Page) {
  const size = page.viewportSize()!;
  await expect.poll(async () => (await state(page)).width).toBe(size.width);
  const wide = size.width > size.height;
  const count = (await page.locator('#bar').boundingBox())!;
  const panel = (await page.locator('#panel').boundingBox())!;
  const room = wide ? HUD_BAR_PX : HUD_BAR_PX + HUD_STRIP_PX;
  expect(panel.y + panel.height).toBeLessThanOrEqual(room);
  for (const corner of (await state(page)).corners) expect(corner.y).toBeGreaterThan(room);
  if (wide) {
    expect(panel.x).toBeGreaterThanOrEqual(count.x + count.width);
    expect(panel.x + panel.width).toBeLessThanOrEqual(size.width - 2 * BUTTON_PX);
  }
  for (const text of await page.locator('#bar, #panel span').all()) {
    const box = (await text.boundingBox())!;
    const font = await text.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    if ((await text.getAttribute('id')) !== 'bar') expect(box.height).toBeLessThan(2 * font);
  }
}

test('the hint and the end panel are readable and off the yard in every shape', async ({
  page,
}) => {
  test.slow();
  await open(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(page.getByText('Arrows + space, or hold + tap')).toBeVisible();
    await expectReadable(page);
  }
  await pickByKeys(page, 0);
  await wait(page, PICK_GAP_SECONDS);
  await pickByKeys(page, 0);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(page.getByText('Tap or space to try again')).toBeVisible();
    await expectReadable(page);
  }
});
