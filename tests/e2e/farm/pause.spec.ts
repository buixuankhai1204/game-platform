import { expect, test, type Page } from '@playwright/test';
import { PICK_GAP_SECONDS, REACH, SMALLEST_BUTTON_PX } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  hideTab,
  loaded,
  open,
  ownFrameClock,
  startAgainButton,
  state,
  walkByKeys,
  walkUpAndTap,
  skipDrawing,
} from './support';

const PHONE = { width: 375, height: 667 };

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await ownFrameClock(page);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
});

const pauseButton = (page: Page) => page.getByRole('button', { name: 'Pause' });
const named = async (page: Page) => (await state(page)).name;

async function walkUpTo(page: Page) {
  const { picked } = await state(page);
  await walkByKeys(page, picked[0]!, -REACH);
}

async function still(page: Page) {
  const { farmer, hens, picked, rings } = await state(page);
  const places = hens.map(({ x, z, lift }) => ({ x, z, lift }));
  return { x: farmer.x, z: farmer.z, places, picked, rings };
}

async function expectFrozen(page: Page) {
  await expect.poll(() => named(page)).toBe('Paused');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  const before = await still(page);
  await frames(page, 5);
  expect(await still(page)).toEqual(before);
  return before;
}

async function expectSameAfterResume(page: Page, before: Awaited<ReturnType<typeof still>>) {
  await expect.poll(() => named(page)).toBe('Playing');
  await page.keyboard.down('ArrowLeft');
  await frames(page, 3);
  const after = await still(page);
  expect([after.x, after.z, after.picked]).toEqual([before.x, before.z, before.picked]);
  await page.keyboard.up('ArrowLeft');
}

test('P, the button and a hidden tab freeze everything until P, a tap or space', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter');
  await walkUpAndTap(page);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.press('p');
  const hopping = await expectFrozen(page);
  expect(Math.max(...hopping.places.map(({ lift }) => lift))).toBeGreaterThan(0);
  await evidence(page, 'paused-375');
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000);
  await page.keyboard.press('p');
  await expectSameAfterResume(page, hopping);

  await page.keyboard.down('ArrowLeft');
  await pauseButton(page).tap();
  const tapped = await expectFrozen(page);
  await page.setViewportSize({ width: 667, height: 375 });
  await frames(page, 2);
  expect(await still(page)).toEqual(tapped);
  await page.mouse.move(60, 200);
  await page.mouse.down();
  await expectSameAfterResume(page, tapped);
  await page.mouse.up();

  await walkUpTo(page);
  await page.keyboard.down('ArrowLeft');
  await hideTab(page, true);
  await hideTab(page, false);
  const hidden = await expectFrozen(page);
  expect(hidden.rings.white).not.toBeNull();
  await page.keyboard.press('Space');
  await expectSameAfterResume(page, hidden);
  expect(problems).toEqual([]);
});

test('after the pause button and a tap to go on, space picks a hen', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await walkUpAndTap(page);
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000);
  const button = (await pauseButton(page).boundingBox())!;
  await page.mouse.move(button.x + 20, button.y + 20);
  await page.mouse.down();
  await page.mouse.move(40, 600);
  await page.mouse.up();
  await expect(pauseButton(page)).not.toBeFocused();
  expect(await named(page)).toBe('Playing');
  await pauseButton(page).click();
  await page.mouse.click(40, 600);
  await expect.poll(() => named(page)).toBe('Playing');
  await walkUpTo(page);
  await page.keyboard.press('Space');
  await expect.poll(() => named(page)).toBe('Lost');
  const lost = await state(page);
  await hideTab(page, true);
  expect(await state(page)).toMatchObject({ name: 'Lost', picked: lost.picked });
  expect(problems).toEqual([]);
});

test('start again plays the same level and keeps the level reached, by keys and by tap', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  const kept = '{"level":2,"bests":{"1":58300}}';
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [SAVE_KEY, kept]);
  const fresh = async () => {
    await expect.poll(() => named(page)).toBe('Playing');
    const { level, hens, picked } = await state(page);
    expect([level, hens.length, picked]).toEqual([2, 6, []]);
    expect(
      await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY),
    ).toMatchObject({ level: 2, bests: { 1: 58300 }, sound: true });
  };

  await open(page);
  await page.keyboard.press('p');
  await expect(startAgainButton(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(startAgainButton(page)).toBeFocused();
  for (const button of [pauseButton(page), startAgainButton(page)]) {
    const { width, height } = (await button.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
  }
  await page.keyboard.press('Space');
  await fresh();

  await page.reload();
  await loaded(page);
  await pauseButton(page).tap();
  await expect(startAgainButton(page)).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
  const { x, y, width } = (await startAgainButton(page).boundingBox())!;
  const home = (await page.getByRole('button', { name: 'Home' }).boundingBox())!;
  const { hens } = await state(page);
  for (const top of [y, home.y]) {
    for (const above of [1, 2, 4]) {
      await page.touchscreen.tap(x + width / 2, top - above);
      await frames(page, 3);
      expect(await state(page)).toMatchObject({ name: 'Paused', level: 2, hens });
    }
  }
  await startAgainButton(page).tap();
  await fresh();
  expect(problems).toEqual([]);
});

test('a second finger pauses while the first one walks', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const touch = await page.context().newCDPSession(page);
  const walking = { x: 60, y: 560, id: 0 };
  const { x, y, width, height } = (await pauseButton(page).boundingBox())!;
  const tapping = { x: x + width / 2, y: y + height / 2, id: 1 };
  const send = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof walking)[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [walking]);
  await send('touchStart', [walking, tapping]);
  await send('touchEnd', [tapping]);
  await expectFrozen(page);
  expect(problems).toEqual([]);
});

test('a finger tap just beside the pause button pauses, beside start again it never restarts', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await page.addInitScript((key) => localStorage.setItem(key, '{"level":2}'), SAVE_KEY);
  await open(page);
  await walkUpAndTap(page);
  const { picked } = await state(page);
  const touch = await page.context().newCDPSession(page);
  const tapBeside = async (x: number, y: number) => {
    const finger = { x, y, radiusX: 20, radiusY: 20 };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const pause = (await pauseButton(page).boundingBox())!;
  await tapBeside(pause.x + pause.width / 2, pause.y + pause.height + 12);
  await expectFrozen(page);
  const restart = (await startAgainButton(page).boundingBox())!;
  await tapBeside(restart.x + restart.width / 2, restart.y - 12);
  await frames(page, 3);
  expect(await state(page)).toMatchObject({ level: 2, picked });
  expect(problems).toEqual([]);
});
