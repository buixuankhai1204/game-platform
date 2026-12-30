import { expect, test, type Page } from '@playwright/test';
import { DOUBLE_PRESS_SECONDS } from '../../../src/logic/hens/presses';
import {
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  pickByKeys,
  playButton,
  skipDrawing,
  startAgainButton,
  state,
  walkUpAndTap,
} from './support';

const PHONE = { width: 375, height: 667 };
const WINDOWS = [
  PHONE,
  { width: 667, height: 375 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const shownLevels = (page: Page) => page.getByRole('button', { name: /^Level \d+/ });
const expectFirstLevel = (page: Page, name: string) =>
  expect(shownLevels(page).first()).toHaveAccessibleName(name);

async function openHome(page: Page, save: object) {
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
}

test('levels open on the last page with the bests of the chosen hens, and pages turn', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  const wilderBests = { lively: { 25: 38_200 }, wild: {} };
  await openHome(page, { level: 30, bests: { 25: 9_000 }, wilderBests, hens: 'lively' });
  await button(page, 'Levels').tap();
  await expect(shownLevels(page)).toHaveCount(6);
  await expectFirstLevel(page, 'Level 25, best 0:38.2');
  await expect(page.getByText('Best times with lively hens')).toBeVisible();

  await page.waitForTimeout(DOUBLE_PRESS_SECONDS * 1000 + 50);
  const { x, y, width, height } = (await button(page, 'Previous page').boundingBox())!;
  for (let turn = 0; turn < 2; turn++) {
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  }
  await expect(page.getByText('Page 1 of 3')).toBeVisible();
  await expect(shownLevels(page)).toHaveCount(12);
  await expectFirstLevel(page, 'Level 1');

  await button(page, 'Next page').tap();
  await expect(page.getByText('Page 2 of 3')).toBeVisible();
  await expectFirstLevel(page, 'Level 13');
  await button(page, 'Level 23').focus();
  await page.keyboard.press('ArrowDown');
  await expect(button(page, 'Previous page')).toBeFocused();

  await button(page, 'Back').tap();
  await button(page, 'Levels').press('Enter');
  await expectFirstLevel(page, 'Level 25, best 0:38.2');
  expect(problems).toEqual([]);
});

test('arrows walk the levels by row and by column, past the places left empty', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await openHome(page, { level: 5 });
  await button(page, 'Levels').press('Enter');
  await expect(button(page, 'Back')).toBeFocused();
  for (const [key, name] of [
    ['ArrowRight', 'Level 1'],
    ['ArrowRight', 'Level 2'],
    ['ArrowDown', 'Level 5'],
    ['ArrowRight', 'Back'],
    ['ArrowUp', 'Level 5'],
    ['ArrowDown', 'Back'],
    ['ArrowUp', 'Level 5'],
    ['ArrowUp', 'Level 2'],
    ['ArrowUp', 'Back'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(button(page, name)).toBeFocused();
  }
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  const { level, picked, farmer, hens } = await state(page);
  expect({ level, picked, hens: hens.length }).toEqual({ level: 1, picked: [], hens: 5 });
  await page.keyboard.press('p');
  expect((await state(page)).farmer).toEqual(farmer);
  expect(problems).toEqual([]);
});

test('an earlier level started, started again and won keeps the level reached and the bests', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await openHome(page, { level: 3, bests: { 1: 1, 2: 41_500 }, hens: 'calm' });
  await button(page, 'Levels').tap();
  await button(page, 'Level 1, best 0:00.0').tap();
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  expect((await state(page)).hens).toHaveLength(5);

  await walkUpAndTap(page);
  await page.keyboard.press('p');
  await startAgainButton(page).tap();
  await expect.poll(() => state(page)).toMatchObject({ name: 'Playing', level: 1, picked: [] });
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect.poll(async () => (await state(page)).name).toBe('Won');
  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000 + 50);
  await page.keyboard.press('Escape');
  await expect(playButton(page)).toHaveText('Play level 3');

  await page.reload();
  await atHome(page);
  await expect(playButton(page)).toHaveText('Play level 3');
  await button(page, 'Levels').tap();
  await expect(button(page, 'Level 1, best 0:00.0')).toBeVisible();
  await expect(button(page, 'Level 2, best 0:41.5')).toBeVisible();
  await expect(shownLevels(page)).toHaveCount(3);
  expect(problems).toEqual([]);
});

test('levels and credits are whole and large enough in the four windows', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page, { level: 24, bests: { 13: 754_500 }, hens: 'calm' });
  for (const title of ['Levels', 'Credits']) {
    await button(page, title).press('Enter');
    for (const size of WINDOWS) {
      await page.setViewportSize(size);
      await expect.poll(async () => (await state(page)).width).toBe(size.width);
      const parts = page.locator('#menu :is(h2, li, button, span):visible');
      for (const part of await parts.all()) {
        const { box, font, isButton } = await part.evaluate((element) => ({
          box: element.getBoundingClientRect().toJSON() as DOMRect,
          font: parseFloat(getComputedStyle(element).fontSize),
          isButton: element instanceof HTMLButtonElement,
        }));
        expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(size.width);
        expect(box.bottom).toBeLessThanOrEqual(size.height);
        expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
        if (isButton) expect(box.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
      }
    }
    await page.keyboard.press('Escape');
  }
  expect(problems).toEqual([]);
});
