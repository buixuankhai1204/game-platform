import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_BUTTON_PX, SMALLEST_TEXT_PX } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  keepCalmHens,
  atHome,
  frames,
  hideTab,
  loaded,
  nextFrames,
  playButton,
  skipDrawing,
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
const PANELS = [
  ['Levels', 'levels'],
  ['Settings', 'settings'],
  ['How to play', 'howTo'],
  ['Credits', 'credits'],
] as const;

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const named = async (page: Page) => (await state(page)).name;
const panel = async (page: Page) => (await state(page)).panel;

async function openHome(page: Page, address = '/?quality=lighter&surprise=stone') {
  await keepCalmHens(page);
  await page.goto(address);
  await atHome(page);
}

const keepLevel = (page: Page, level: number) =>
  page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [SAVE_KEY, JSON.stringify({ level })],
  );

async function expectUntouchedRound(page: Page, level: number) {
  await expect.poll(() => named(page), { timeout: 1000 }).toBe('Playing');
  await frames(page, 5);
  const now = await state(page);
  expect(now).toMatchObject({ level, picked: [], milliseconds: 0, panel: null });
  expect(now.hens).toHaveLength(level + 4);
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  return now.farmer;
}

test('home shows its name, buttons and wandering hens, with no timer and no surprise', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await keepLevel(page, 3);
  await openHome(page);
  await expect(page.getByRole('heading', { name: 'Same Hen Twice' })).toBeVisible();
  await expect(playButton(page)).toHaveText('Play level 3');
  await expect(playButton(page)).toBeFocused();
  await expect(page.locator('#hud')).toBeHidden();
  const before = await state(page);
  expect(before.hens).toHaveLength(7);
  const firstSurpriseSeconds = 1;
  await page.waitForFunction(
    (until) => JSON.parse(document.body.dataset.state!).wind.seconds > until,
    before.wind.seconds + 2 * firstSurpriseSeconds,
  );
  const after = await state(page);
  const moved = after.hens.map(({ x, z }, i) =>
    Math.hypot(x - before.hens[i]!.x, z - before.hens[i]!.z),
  );
  expect(Math.max(...moved)).toBeGreaterThan(0.1);
  expect(after).toMatchObject({ name: 'Home', milliseconds: 0, surprise: null });
  expect(after.rings.white).toBeNull();
  expect(after.farmer).toEqual(before.farmer);
  expect(problems).toEqual([]);
});

test('play starts a round by tap, Enter and Space, and does nothing else', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await keepLevel(page, 2);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  for (const press of [
    () => playButton(page).tap(),
    () => page.keyboard.press('Enter'),
    () => page.keyboard.press('Space'),
  ]) {
    await openHome(page);
    const { farmer } = await state(page);
    asked.length = 0;
    await page.keyboard.down('w');
    await press();
    expect(await expectUntouchedRound(page, 2)).toEqual(farmer);
    expect(asked).toEqual([]);
    await page.keyboard.up('w');
  }
  await walkUpAndTap(page);
  expect((await state(page)).picked).toHaveLength(1);
  expect(problems).toEqual([]);
});

for (const [title, name] of PANELS) {
  test(`${title} opens a panel that only Back and Escape close`, async ({ page }) => {
    const problems = watchForProblems(page);
    await openHome(page);
    await button(page, title).tap();
    await expect.poll(() => panel(page)).toBe(name);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(playButton(page)).toBeHidden();
    await expect(button(page, 'Back')).toBeFocused();

    const { farmer } = await state(page);
    await page.touchscreen.tap(20, 600);
    await page.mouse.click(350, 100);
    await page.keyboard.press('p');
    await expect(button(page, 'Back')).toBeFocused();
    await button(page, 'Back').evaluate((element) => element.blur());
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowUp');
    await hideTab(page, true);
    await hideTab(page, false);
    await nextFrames(page);
    expect(await state(page)).toMatchObject({ name: 'Home', panel: name, picked: [], farmer });

    await page.keyboard.press('Escape');
    await expect.poll(() => panel(page)).toBeNull();
    await expect(button(page, title)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => panel(page)).toBe(name);
    await button(page, 'Back').tap();
    await expect.poll(() => panel(page)).toBeNull();
    await page.keyboard.press('Escape');
    await page.touchscreen.tap(20, 600);
    await nextFrames(page);
    expect(await state(page)).toMatchObject({ name: 'Home', panel: null, milliseconds: 0 });
    await expect(playButton(page)).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('a key held through a change of menu presses no button of the next one', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page);
  await button(page, 'Settings').focus();
  await page.keyboard.down('Enter');
  await expect(button(page, 'Back')).toBeFocused();
  await page.keyboard.down('Enter');
  await nextFrames(page);
  expect(await panel(page)).toBe('settings');
  await page.keyboard.up('Enter');

  await button(page, 'Back').evaluate((element) => element.blur());
  await page.keyboard.down('Space');
  await button(page, 'Back').focus();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await nextFrames(page);
  expect(await panel(page)).toBe('settings');
  expect(problems).toEqual([]);
});

test('M turns the sound off at home and it is kept', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page);
  await page.keyboard.press('m');
  await expect.poll(async () => (await state(page)).soundOn).toBe(false);
  await page.reload();
  await loaded(page);
  expect((await state(page)).soundOn).toBe(false);
  expect(problems).toEqual([]);
});

test('home and a panel are whole and large enough in the four windows', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page);
  for (const title of [null, 'How to play']) {
    if (title) await button(page, title).tap();
    for (const size of WINDOWS) {
      await page.setViewportSize(size);
      await expect.poll(async () => (await state(page)).width).toBe(size.width);
      const seen = page.locator('#menu :is(h1, h2, button):visible');
      expect(await seen.count()).toBe(title ? 2 : 6);
      for (const part of await seen.all()) {
        const box = (await part.boundingBox())!;
        expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width);
        expect(box.y + box.height).toBeLessThanOrEqual(size.height);
        const font = await part.evaluate((element) =>
          parseFloat(getComputedStyle(element).fontSize),
        );
        expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
      }
      for (const one of await page.locator('#menu button:visible').all()) {
        expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
      }
    }
  }
  expect(problems).toEqual([]);
});
