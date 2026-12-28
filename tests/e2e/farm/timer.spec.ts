import { expect, test, type Page } from '@playwright/test';
import { PICK_GAP_SECONDS, ROUND_OVER_WAIT_SECONDS } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { timeText } from '../../../src/logic/hens/timing';
import { watchForProblems } from '../support';
import {
  evidence,
  expectReadable,
  frames,
  hideTab,
  loaded,
  open,
  pickByPointer,
  state,
  walkUpAndTap,
} from './support';

const PHONE = { width: 375, height: 667 };
const SIZES = [
  { width: 320, height: 568 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
  PHONE,
];

test.use({ viewport: PHONE, hasTouch: true });

const time = async (page: Page) => (await state(page)).milliseconds;
const kept = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
const keepOnce = (page: Page, value: object) =>
  page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [SAVE_KEY, JSON.stringify(value)],
  );

async function expectStopped(page: Page) {
  await frames(page, 2);
  const at = await time(page);
  await frames(page, 5);
  expect(await time(page)).toBe(at);
  await expect(page.getByText(timeText(at), { exact: true })).toBeVisible();
  return at;
}

async function winLevel1(page: Page) {
  for (let id = 0; id < 5; id++) {
    await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
    await pickByPointer(page, id);
  }
  await expect.poll(async () => (await state(page)).name).toBe('Won');
}

async function expectReadableAtEverySize(page: Page) {
  await page.addStyleTag({ content: '#hud { font-family: Verdana, sans-serif; }' });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await frames(page, 2);
    await expectReadable(page);
  }
}

test('the timer starts with the first move and stands still while paused', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await frames(page, 5);
  await expect(page.getByText('0:00.0', { exact: true })).toBeVisible();
  expect(await time(page)).toBe(0);

  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => time(page)).toBeGreaterThan(100);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('p');
  await expectStopped(page);
  await page.keyboard.press('p');
  await hideTab(page, true);
  await hideTab(page, false);
  const paused = await expectStopped(page);
  await page.keyboard.press('p');
  await expect.poll(() => time(page)).toBeGreaterThan(paused);
  expect(problems).toEqual([]);
});

test('a first win stops the timer and is kept as the best of its level', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter');
  await winLevel1(page);
  const won = await expectStopped(page);
  const best = Math.round(won);
  await expect(page.getByText(`${timeText(won)} · New best!`)).toBeVisible();
  await expect(page.getByText(`Best ${timeText(won)}`)).toBeVisible();
  await evidence(page, 'new-best');
  expect(await kept(page)).toEqual({ level: 2, bests: { 1: best }, sound: true });
  await expectReadableAtEverySize(page);

  await page.reload();
  await loaded(page);
  await expect(page.getByText('Level 2 · Picked 0/6')).toBeVisible();
  await expect(page.getByText('Best ')).toBeHidden();
  await page.getByRole('button', { name: 'Pause' }).tap();
  await page.getByRole('button', { name: 'Start from level 1' }).tap();
  await expect(page.getByText(`Best ${timeText(best)}`)).toBeVisible();
  await expect(page.getByText('0:00.0', { exact: true })).toBeVisible();
  expect(await kept(page)).toEqual({ level: 1, bests: { 1: best }, sound: true });
  await walkUpAndTap(page);
  await expect.poll(() => time(page)).toBeGreaterThan(0);
  await evidence(page, 'timer-375');
  expect(problems).toEqual([]);
});

test('a slower win and a loss leave the best as it was', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await keepOnce(page, { level: 1, bests: { 1: 1 } });
  await open(page);
  await winLevel1(page);
  await expect(page.getByText('Tap or space for level 2')).toBeVisible();
  await expect(page.getByText('New best!')).toBeHidden();
  expect(await kept(page)).toEqual({ level: 2, bests: { 1: 1 }, sound: true });

  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000 + 50);
  await page.keyboard.press('Space');
  await expect.poll(() => time(page)).toBe(0);
  await walkUpAndTap(page);
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
  await walkUpAndTap(page);
  expect((await state(page)).name).toBe('Lost');
  await expectStopped(page);
  expect(await kept(page)).toEqual({ level: 2, bests: { 1: 1 }, sound: true });
  expect(problems).toEqual([]);
});

test('the longest bar fits at every size in a wide font', async ({ page }) => {
  const problems = watchForProblems(page);
  await keepOnce(page, { level: 26, bests: { 26: 5_999_900 } });
  await open(page);
  await expect(page.getByText('Best 99:59.9')).toBeVisible();
  await expectReadableAtEverySize(page);
  expect(problems).toEqual([]);
});

test('the timer stands at zero while the farm loads, even with a key held', async ({ page }) => {
  const problems = watchForProblems(page);
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/assets/farm/**', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?quality=lighter');
  await expect.poll(async () => (await state(page)).name).toBe('Loading');
  await page.keyboard.down('ArrowLeft');
  await frames(page, 5);
  expect(await time(page)).toBe(0);
  release();
  await loaded(page);
  await expect.poll(() => time(page)).toBeGreaterThan(0);
  await page.keyboard.up('ArrowLeft');
  expect(problems).toEqual([]);
});
