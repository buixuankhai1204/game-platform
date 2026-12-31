import { expect, test, type Page } from '@playwright/test';
import {
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY, type Save } from '../../../src/logic/hens/save';
import { timeText } from '../../../src/logic/hens/timing';
import { watchForProblems } from '../support';
import {
  atHome,
  nextFrames,
  open,
  pickByKeys,
  playButton,
  skipDrawing,
  startAgain,
  state,
  walkUpAndTap,
} from './support';

const PHONE = { width: 375, height: 667 };
const WINDOWS = [
  PHONE,
  { width: 667, height: 375 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 568, height: 320 },
];
const MOVING_BOX_ROUNDING_PX = 0.01;

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });
const hens = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const allSound = (page: Page) => page.getByRole('switch', { name: 'All sound', exact: true });

const kept = (page: Page): Promise<Partial<Save>> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), SAVE_KEY);

async function openSettings(page: Page) {
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
  await button(page, 'Settings').tap();
  await expect(button(page, 'Back')).toBeFocused();
}

async function tapSlider(page: Page, name: string, share: number) {
  const { x, y, width, height } = (await slider(page, name).boundingBox())!;
  await page.touchscreen.tap(x + width * share, y + height / 2);
}

test('settings are set by touch, kept at once and there after a reload', async ({ page }) => {
  const problems = watchForProblems(page);
  await openSettings(page);
  await expect(slider(page, 'Music')).toHaveValue('5');
  await expect(slider(page, 'Sounds')).toHaveValue('8');
  await expect(allSound(page)).toBeChecked();
  await expect(hens(page, 'Lively')).toBeChecked();
  for (const name of ['Calm', 'Lively', 'Wild']) {
    await expect(hens(page, name)).toHaveAccessibleDescription(/walks/);
  }
  await expect(page.getByText('from the next round')).toBeHidden();

  await tapSlider(page, 'Music', 0.99);
  await expect.poll(() => kept(page)).toMatchObject({ music: 10, effects: 8 });
  await expect(slider(page, 'Music')).toHaveAttribute('style', '--filled: 100%;');
  await tapSlider(page, 'Sounds', 0.01);
  await expect.poll(() => kept(page)).toMatchObject({ music: 10, effects: 0 });
  await page.getByText('Wild', { exact: true }).tap();
  await expect.poll(() => kept(page)).toMatchObject({ hens: 'wild', sound: true });
  await allSound(page).tap();
  await expect.poll(async () => (await state(page)).soundOn).toBe(false);
  const all = { music: 10, effects: 0, hens: 'wild', sound: false };
  expect(await kept(page)).toMatchObject(all);

  await page.reload();
  await atHome(page);
  await button(page, 'Settings').tap();
  await expect(slider(page, 'Music')).toHaveValue('10');
  await expect(slider(page, 'Sounds')).toHaveValue('0');
  await expect(allSound(page)).not.toBeChecked();
  await expect(hens(page, 'Wild')).toBeChecked();
  expect(problems).toEqual([]);
});

test('settings are changed by keys, and M moves the switch', async ({ page }) => {
  const problems = watchForProblems(page);
  await openSettings(page);
  await page.keyboard.press('Shift+Tab');
  await expect(hens(page, 'Lively')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(hens(page, 'Wild')).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(hens(page, 'Calm')).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(allSound(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(allSound(page)).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(allSound(page)).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(slider(page, 'Sounds')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(slider(page, 'Music')).toHaveValue('3');
  await page.keyboard.press('m');
  await expect(allSound(page)).not.toBeChecked();
  expect(await kept(page)).toMatchObject({ music: 3, effects: 9, hens: 'calm', sound: false });

  await page.keyboard.press('Escape');
  await expect(button(page, 'Settings')).toBeFocused();
  expect(problems).toEqual([]);
});

test('Up and Down reach the three hens as one control and choose none', async ({ page }) => {
  const problems = watchForProblems(page);
  await openSettings(page);
  const stops = [
    slider(page, 'Music'),
    slider(page, 'Sounds'),
    allSound(page),
    hens(page, 'Lively'),
    button(page, 'Back'),
  ];
  for (const stop of stops) {
    await page.keyboard.press('ArrowDown');
    await expect(stop).toBeFocused();
  }
  await page.keyboard.press('ArrowUp');
  await expect(hens(page, 'Lively')).toBeFocused();
  await expect(hens(page, 'Lively')).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await expect(allSound(page)).toBeFocused();
  await expect(slider(page, 'Music')).toHaveValue('5');
  await expect(slider(page, 'Sounds')).toHaveValue('8');
  expect(problems).toEqual([]);
});

const keepOnce = (page: Page, save: Partial<Save>) =>
  page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [SAVE_KEY, JSON.stringify(save)],
  );

const hensAre = async (page: Page) => (await state(page)).hensAre;

async function chooseWildWhilePaused(page: Page) {
  await page.keyboard.press('p');
  await button(page, 'Settings').tap();
  await expect(page.getByText('from the next round')).toBeVisible();
  await page.getByText('Wild', { exact: true }).tap();
  await expect.poll(() => kept(page)).toMatchObject({ hens: 'wild' });
  await button(page, 'Back').tap();
}

test('a paused round keeps its hens and its best, and the next takes the choice', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  const bests = { bests: { 1: 61_000 }, wilderBests: { lively: {}, wild: { 1: 9_000 } } };
  await keepOnce(page, bests);
  await open(page);
  await walkUpAndTap(page);
  const { picked } = await state(page);
  await chooseWildWhilePaused(page);
  await button(page, 'Go on').tap();
  await nextFrames(page);
  expect(await state(page)).toMatchObject({ name: 'Playing', hensAre: 'calm', picked });
  await expect(page.getByText('Best 1:01.0')).toBeVisible();

  await page.keyboard.press('p');
  await startAgain(page);
  await expect.poll(() => hensAre(page)).toBe('wild');
  await expect(page.getByText('Best 0:09.0')).toBeVisible();
  expect(problems).toEqual([]);
});

test('the panel names the next round when opened from a pause, and not at home', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  const note = page.getByText('from the next round');
  await openSettings(page);
  await expect(note).toBeHidden();
  await button(page, 'Back').tap();
  await playButton(page).press('Enter');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await page.keyboard.press('p');
  await button(page, 'Settings').press('Enter');
  await expect(button(page, 'Back')).toBeFocused();
  await expect(note).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Home').press('Enter');
  await expect(playButton(page)).toBeFocused();
  await button(page, 'Settings').tap();
  await expect(button(page, 'Back')).toBeFocused();
  await expect(note).toBeHidden();
  expect(problems).toEqual([]);
});

test('a win counts for the hens of its round, not for those chosen since', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  const slowest = 6_000_000;
  const wilderBests = { lively: {}, wild: { 1: 1 } };
  await keepOnce(page, { bests: { 1: slowest }, wilderBests });
  await open(page);
  await chooseWildWhilePaused(page);
  await button(page, 'Go on').tap();
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect(page.getByText('New best!')).toBeVisible();
  const won = await kept(page);
  expect(won.bests![1]).toBeLessThan(slowest);
  expect(won).toMatchObject({ level: 2, hens: 'wild', wilderBests });
  expect(problems).toEqual([]);
});

test('hens at home take the choice at once, and the first win shows among the levels', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await openSettings(page);
  const paces = async () => (await state(page)).hens.map(({ pace }) => pace ?? null);
  await hens(page, 'Wild').tap();
  await expect.poll(async () => (await paces()).some((pace) => pace !== null)).toBe(true);
  await hens(page, 'Calm').tap();
  await expect.poll(async () => (await paces()).every((pace) => pace === null)).toBe(true);
  expect(await state(page)).toMatchObject({ name: 'Home', hensAre: 'calm' });
  await hens(page, 'Lively').tap();
  await button(page, 'Back').tap();

  await playButton(page).press('Enter');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect(button(page, 'Next level')).toBeVisible();
  const best = (await kept(page)).wilderBests!.lively[1]!;
  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000 + 50);
  await page.keyboard.press('Escape');
  await button(page, 'Levels').tap();
  await expect(button(page, `Level 1, best ${timeText(best)}`)).toBeVisible();
  expect(problems).toEqual([]);
});

test('settings are whole and large enough in every window, opened from pause', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await page.keyboard.press('p');
  await button(page, 'Settings').tap();
  await expect(page.getByText('from the next round')).toBeVisible();
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await state(page)).width).toBe(size.width);
    const panel = page.getByRole('region', { name: 'Settings' });
    const outer = (await panel.boundingBox())!;
    expect(Math.min(outer.x, outer.y)).toBeGreaterThanOrEqual(0);
    expect(outer.x + outer.width).toBeLessThanOrEqual(size.width);
    expect(outer.y + outer.height).toBeLessThanOrEqual(size.height);
    for (const part of await panel.locator(':is(h2, legend, span, button, input):visible').all()) {
      const box = (await part.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(outer.x);
      expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
      expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height);
      const font = await part.evaluate((one) => parseFloat(getComputedStyle(one).fontSize));
      const text = await part.textContent();
      if (text) expect(font, text).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    }
    for (const one of await panel.locator('button, label, input[type=range]').all()) {
      const { height } = (await one.boundingBox())!;
      expect(height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX - MOVING_BOX_ROUNDING_PX);
    }
  }
  expect(problems).toEqual([]);
});
