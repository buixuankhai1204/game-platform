import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_BUTTON_PX, PICK_GAP_SECONDS } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import { evidence, frames, hideTab, open, ownFrameClock, state, walkUpAndTap } from './support';

const PHONE = { width: 375, height: 667 };

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => ownFrameClock(page));

const pauseButton = (page: Page) => page.getByRole('button', { name: 'Pause' });
const startOver = (page: Page) => page.getByRole('button', { name: 'Start from level 1' });
const named = async (page: Page) => (await state(page)).name;

async function still(page: Page) {
  const { farmer, hens, picked, rings } = await state(page);
  const places = hens.map(({ x, z, lift }) => ({ x, z, lift }));
  return { x: farmer.x, z: farmer.z, places, picked, rings };
}

async function expectFrozen(page: Page) {
  await expect.poll(() => named(page)).toBe('Paused');
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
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

  await page.keyboard.down('ArrowLeft');
  await hideTab(page, true);
  await hideTab(page, false);
  const hidden = await expectFrozen(page);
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
  await pauseButton(page).click();
  await page.mouse.click(40, 600);
  await expect.poll(() => named(page)).toBe('Playing');
  await page.keyboard.press('Space');
  await expect.poll(() => named(page)).toBe('Lost');
  const lost = await state(page);
  await hideTab(page, true);
  expect(await state(page)).toMatchObject({ name: 'Lost', picked: lost.picked });
  expect(problems).toEqual([]);
});

test('start from level 1 works by keyboard focus and by tap', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  const kept = '{"level":2,"bests":{"1":58300}}';
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [SAVE_KEY, kept]);
  const fresh = async () => {
    await expect.poll(() => named(page)).toBe('Playing');
    const { level, hens, picked } = await state(page);
    expect([level, hens.length, picked]).toEqual([1, 5, []]);
    expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBe(
      '{"level":1,"bests":{"1":58300}}',
    );
  };

  await open(page);
  await page.keyboard.press('p');
  await expect(startOver(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(startOver(page)).toBeFocused();
  for (const button of [pauseButton(page), startOver(page)]) {
    const { width, height } = (await button.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
  }
  await page.keyboard.press('Space');
  await fresh();

  await page.reload();
  await expect.poll(() => named(page)).toBe('Playing');
  await pauseButton(page).tap();
  await startOver(page).tap();
  await fresh();
  expect(problems).toEqual([]);
});
