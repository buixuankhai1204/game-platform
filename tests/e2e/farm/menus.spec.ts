import { expect, test, type Page } from '@playwright/test';
import {
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { contrast, type Rgb } from '../../contrast';
import { watchForProblems } from '../support';
import { atHome, open, pickByKeys, playButton, skipDrawing, state, walkUpAndTap } from './support';

const PHONE = { width: 375, height: 667 };
const SIDEWAYS = { width: 667, height: 375 };
const DESKTOP = { width: 1440, height: 900 };
const WINDOWS = [
  PHONE,
  SIDEWAYS,
  { width: 768, height: 1024 },
  DESKTOP,
  { width: 320, height: 568 },
  { width: 568, height: 320 },
];
const PANELS = ['Levels', 'How to play', 'Credits'];
const LEAST_CONTRAST = 4.5;
const FARMER_CLEAR_PX = 20;

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const expectNamed = (page: Page, name: string) =>
  expect.poll(async () => (await state(page)).name).toBe(name);
const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);
const settled = (page: Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));

async function resize(page: Page, size: typeof PHONE) {
  await page.setViewportSize(size);
  await expect.poll(async () => (await state(page)).width).toBe(size.width);
  await settled(page);
}

async function openHome(page: Page, save = {}) {
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
}

const writtenIn = (page: Page, screen: string) =>
  page.evaluate((selector) => {
    const numbers = (color: string) => color.match(/[\d.]+/g)!.map(Number);
    const written = [...document.querySelectorAll(`${selector} *`)].filter(
      (one) =>
        one.checkVisibility({ visibilityProperty: true }) &&
        [...one.childNodes].some(
          ({ nodeType, textContent }) => nodeType === 3 && textContent!.trim(),
        ),
    );
    return written.map((one) => {
      const { color, fontSize } = getComputedStyle(one);
      let under: Element | null = one;
      while (under && numbers(getComputedStyle(under).backgroundColor)[3] === 0) {
        under = under.parentElement;
      }
      const [red, green, blue] = numbers(color);
      const ground = numbers(getComputedStyle(under!).backgroundColor);
      return {
        text: one.textContent,
        font: parseFloat(fontSize),
        letters: [red!, green!, blue!] as const,
        ground: [ground[0]!, ground[1]!, ground[2]!] as const,
        box: one.getBoundingClientRect().toJSON() as DOMRect,
      };
    });
  }, screen);

async function expectWholeAndReadable(page: Page, screen = '#menu') {
  const { width, height } = page.viewportSize()!;
  const within = ({ left, top, right, bottom }: DOMRect, what: string | null) => {
    expect(Math.min(left, top), `${what} at ${width}`).toBeGreaterThanOrEqual(0);
    expect(right, `${what} at ${width}`).toBeLessThanOrEqual(width);
    expect(bottom, `${what} at ${width}`).toBeLessThanOrEqual(height);
  };
  const written = await writtenIn(page, screen);
  expect(written).not.toEqual([]);
  for (const { text, font, letters, ground, box } of written) {
    within(box, text);
    expect(font, `${text}`).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    expect(contrast(letters as Rgb, ground as Rgb), `${text}`).toBeGreaterThanOrEqual(
      LEAST_CONTRAST,
    );
  }
  for (const part of await page
    .locator(`${screen} :is(.paper, .title, button, input, progress):visible`)
    .all()) {
    const box = await part.evaluate((one) => one.getBoundingClientRect().toJSON() as DOMRect);
    within(box, screen);
    if (await part.evaluate((one) => one.matches('button, input[type=range]'))) {
      expect(box.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
    }
  }
}

test('home and its panels are whole, readable and in the look of the game in every window', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  const bests = Object.fromEntries(
    Array.from({ length: 23 }, (_, i) => [i + 1, 21_300 + i * 2_700]),
  );
  await openHome(page, { level: 24, bests, wilderBests: { lively: bests, wild: {} } });
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
    const title = (await page.getByRole('heading', { name: 'Same Hen Twice' }).boundingBox())!;
    const play = (await playButton(page).boundingBox())!;
    if (size.height < 400) expect(title.x + title.width).toBeLessThanOrEqual(play.x);
    else expect(title.y + title.height + 30).toBeLessThanOrEqual(play.y);
    const { corners, farmer } = await state(page);
    const [top, bottom] = [Math.min, Math.max].map((most) => most(...corners.map(({ y }) => y)));
    const covered = (Math.min(bottom!, size.height) - play.y) / (bottom! - top!);
    if (size.height > size.width) {
      expect(farmer.screen.y).toBeLessThan(play.y - FARMER_CLEAR_PX);
      expect(covered).toBeLessThan(0.5);
    }
  }
  await resize(page, PHONE);
  for (const name of PANELS) {
    await button(page, name).press('Enter');
    for (const size of WINDOWS) {
      await resize(page, size);
      await expectWholeAndReadable(page);
    }
    await resize(page, PHONE);
    await page.keyboard.press('Escape');
  }
  expect(problems).toEqual([]);
});

test('the pause card and both result cards wear the look, and no button leaves a gap', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  const soundInRound = await button(page, 'Sound').boundingBox();
  await page.keyboard.press('p');
  await expect(button(page, 'Go on')).toBeVisible();
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
  }
  await resize(page, PHONE);
  await page.keyboard.press('p');
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expectNamed(page, 'Won');
  await settled(page);
  await expectWholeAndReadable(page);
  const sound = (await button(page, 'Sound').boundingBox())!;
  expect(sound).toEqual(soundInRound);
  expect(sound.x + sound.width).toBeGreaterThanOrEqual(PHONE.width - 12);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('Space');
  await expectNamed(page, 'Playing');
  await resize(page, DESKTOP);
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  await expectNamed(page, 'Lost');
  await settled(page);
  await expectWholeAndReadable(page);
  expect(problems).toEqual([]);
});

test('arrows and Tab go through home by row and column, and the focus is always seen', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await openHome(page);
  for (const [key, name] of [
    ['Tab', 'Levels'],
    ['ArrowRight', 'Settings'],
    ['ArrowDown', 'Credits'],
    ['ArrowLeft', 'How to play'],
    ['ArrowUp', 'Levels'],
    ['ArrowUp', 'Play level 1'],
    ['ArrowDown', 'Levels'],
    ['ArrowDown', 'How to play'],
    ['ArrowDown', 'Play level 1'],
    ['ArrowUp', 'Credits'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(button(page, name)).toBeFocused();
    const { outline, boxShadow } = await button(page, name).evaluate((one) => {
      const style = getComputedStyle(one);
      return { outline: style.outline, boxShadow: style.boxShadow };
    });
    expect(outline).toContain('3px solid');
    expect(boxShadow).toMatch(/^rgb\(255, 244, 216\) 0px 0px 0px 7px/);
  }
  expect(problems).toEqual([]);
});

test('menus fade and rise within 0.2 seconds, and not at all with less motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openHome(page);
  const motion = (name: string) =>
    page.getByRole('region', { name }).evaluate((one) => {
      const [moving] = one.getAnimations();
      return moving ? Number(moving.effect!.getComputedTiming().endTime) : null;
    });
  await settled(page);
  await page.addStyleTag({ content: '#menu section { animation-play-state: paused; }' });
  await button(page, 'Credits').press('Enter');
  expect(await motion('Credits')).toBe(200);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('Escape');
  await expect(playButton(page)).toBeVisible();
  expect(await motion('Home')).toBeNull();
});

test('the loading and failure screens wear the look', async ({ page }) => {
  let fail = () => {};
  const failed = new Promise<void>((done) => (fail = done));
  await page.route('**/grass_nor.jpg', async (route) => {
    await failed;
    await route.abort();
  });
  await page.goto('/?quality=lighter', { waitUntil: 'domcontentloaded' });
  await expectNamed(page, 'Loading');
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page, '#loading');
  }
  fail();
  await expectNamed(page, 'LoadFailed');
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page, '#failed');
  }
});
