import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_BUTTON_PX, SMALLEST_TEXT_PX } from '../../../src/logic/hens/rules';
import { SAVE_KEY, type Save } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import { atHome, skipDrawing, state } from './support';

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
    await expect(hens(page, name)).toHaveAccessibleDescription(/walks|Across the yard/);
  }
  await expect(page.getByText('This round keeps its hens')).toBeHidden();

  await tapSlider(page, 'Music', 0.99);
  await expect.poll(() => kept(page)).toMatchObject({ music: 10, effects: 8 });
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

test('settings are whole and large enough in the four windows', async ({ page }) => {
  const problems = watchForProblems(page);
  await openSettings(page);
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
      expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
    }
  }
  expect(problems).toEqual([]);
});
