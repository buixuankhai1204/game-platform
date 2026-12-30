import { expect, test, type Page } from '@playwright/test';
import { DOUBLE_PRESS_SECONDS } from '../../../src/logic/hens/presses';
import { PICK_GAP_SECONDS, ROUND_OVER_WAIT_SECONDS } from '../../../src/logic/hens/rules';
import { SAVE_KEY, type Save } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  evidence,
  holdDrawing,
  nextFrames,
  pickByKeys,
  playButton,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const SIDEWAYS = { width: 667, height: 375 };
const DESKTOP = { width: 1440, height: 900 };
const BESTS = { 1: 95_400, 2: 41_200, 3: 48_700, 4: 52_300 };
const LONGEST_KNOCK_SECONDS = 0.15;
const BESIDE_HER = 0.9;
const CLEAR_OF_OTHERS_PX = 40;

test.beforeEach(async ({ page }) => {
  await holdDrawing(page);
  await countKnocks(page);
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const expectNamed = (page: Page, name: string) =>
  expect.poll(async () => (await state(page)).name).toBe(name);
const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);
const kept = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);

async function pictureOf(page: Page, name: string) {
  if (!process.env.EVIDENCE_DIR) return;
  await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
  await page.evaluate(() => Object.assign(window, { drawing: true }));
  await nextFrames(page);
  await evidence(page, name);
  await page.evaluate(() => Object.assign(window, { drawing: false }));
}

const countKnocks = (page: Page) =>
  page.addInitScript((longest) => {
    const heard = { knocks: 0 };
    Object.assign(window, { heard });
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...given) {
      const isShort = this.buffer!.duration < longest;
      if (isShort && this.context.state === 'running') heard.knocks++;
      start.apply(this, given);
    };
  }, LONGEST_KNOCK_SECONDS);

async function expectKnockAndTune(page: Page) {
  const knocks = () =>
    page.evaluate(() => (window as unknown as { heard: { knocks: number } }).heard.knocks);
  await expect.poll(knocks).toBeGreaterThan(0);
  await expect.poll(async () => (await state(page)).music.playing).toBe(true);
}

async function arrive(page: Page) {
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify({ level: 5, bests: BESTS })],
  );
  const quality = process.env.EVIDENCE_DIR ? 'full' : 'lighter';
  await page.goto(`/?quality=${quality}&surprise=none`);
  await atHome(page);
}

const beside = ({ farmer, hens }: FarmState, id: number) => {
  const { x, z, screen } = hens[id]!;
  const alone = hens.every(
    (hen) =>
      hen.id === id ||
      Math.hypot(hen.screen.x - screen.x, hen.screen.y - screen.y) > CLEAR_OF_OTHERS_PX,
  );
  return alone && Math.hypot(x - farmer.x, z - farmer.z) < BESIDE_HER;
};

async function fingerOf(page: Page) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  return async (id: number) => {
    const count = (await state(page)).picked.length;
    const isOver = async () => (await state(page)).picked.length > count;
    await expect(async () => {
      await send('touchStart', (await state(page)).hens[id]!.screen);
      await expect(async () => {
        const now = await state(page);
        if (now.picked.length > count) return;
        await send('touchMove', now.hens[id]!.screen);
        expect(beside(now, id)).toBe(true);
      })
        .toPass({ intervals: [50] })
        .finally(() => send('touchEnd'));
      if (await isOver()) return;
      const { x, y } = (await state(page)).hens[id]!.screen;
      await page.touchscreen.tap(x, y);
      await nextFrames(page);
      expect(await isOver()).toBe(true);
    }).toPass({ intervals: [100] });
    await wait(page, PICK_GAP_SECONDS);
  };
}

test.describe('by touch', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('a whole visit by touch: every panel, a won round, the next one and home', async ({
    page,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await arrive(page);
    await pictureOf(page, 'home-375');
    const look = async (name: string, picture: string, use = async () => {}) => {
      await button(page, name).tap();
      await expect(heading(page, name)).toBeVisible();
      await pictureOf(page, picture);
      await use();
      await wait(page, DOUBLE_PRESS_SECONDS);
      await button(page, 'Back').tap();
      await expect(playButton(page)).toBeVisible();
      await wait(page, DOUBLE_PRESS_SECONDS);
    };
    await look('Settings', 'settings-375', async () => {
      await page.getByText('Calm', { exact: true }).tap();
      await expect.poll(async () => (await kept(page)).hens).toBe('calm');
    });
    await expectKnockAndTune(page);
    await look('How to play', 'how-to-375');
    await look('Credits', 'credits-375');
    await button(page, 'Levels').tap();
    await expect(heading(page, 'Levels')).toBeVisible();
    await pictureOf(page, 'levels-375');
    await wait(page, DOUBLE_PRESS_SECONDS);
    await button(page, /^Level 1\b/).tap();
    await expectNamed(page, 'Playing');

    const pick = await fingerOf(page);
    await pick(0);
    await button(page, 'Pause').tap();
    await expect(heading(page, 'Paused')).toBeVisible();
    await pictureOf(page, 'paused-375');
    await wait(page, DOUBLE_PRESS_SECONDS);
    await button(page, 'Go on').tap();
    await expectNamed(page, 'Playing');
    for (const id of [1, 2, 3, 4]) await pick(id);
    await expectNamed(page, 'Won');
    await pictureOf(page, 'won-375');
    await wait(page, ROUND_OVER_WAIT_SECONDS);
    await button(page, 'Next level').tap();
    await expectNamed(page, 'Playing');
    expect((await state(page)).level).toBe(2);
    await button(page, 'Pause').tap();
    await expect(heading(page, 'Paused')).toBeVisible();
    await wait(page, DOUBLE_PRESS_SECONDS);
    await button(page, 'Home').tap();
    await expect(button(page, 'Play level 5')).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe('by keyboard', () => {
  test.use({ viewport: SIDEWAYS, hasTouch: false });

  test('a whole visit by keyboard: every panel, a lost round, another try and home', async ({
    page,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await arrive(page);
    await pictureOf(page, 'home-sideways');
    await page.setViewportSize(DESKTOP);
    await expect.poll(async () => (await state(page)).width).toBe(DESKTOP.width);
    await pictureOf(page, 'home-desktop');

    const { keyboard } = page;
    const walkTo = async (name: string | RegExp, ...keys: string[]) => {
      for (const key of keys) await keyboard.press(key);
      await expect(button(page, name)).toBeFocused();
    };
    const closeWithEscape = async (opener: string) => {
      await keyboard.press('Escape');
      await expect(button(page, opener)).toBeFocused();
    };
    await expect(playButton(page)).toBeFocused();
    await walkTo('Settings', 'ArrowDown', 'ArrowRight');
    await keyboard.press('Enter');
    await expect(button(page, 'Back')).toBeFocused();
    await keyboard.press('ArrowUp');
    await expect(page.getByRole('radio', { name: 'Lively' })).toBeFocused();
    await keyboard.press('ArrowLeft');
    await expect.poll(async () => (await kept(page)).hens).toBe('calm');
    await closeWithEscape('Settings');
    await expectKnockAndTune(page);
    await walkTo('Credits', 'ArrowDown');
    await keyboard.press('Space');
    await expect(heading(page, 'Credits')).toBeVisible();
    await closeWithEscape('Credits');
    await walkTo('How to play', 'ArrowLeft');
    await keyboard.press('Enter');
    await expect(heading(page, 'How to play')).toBeVisible();
    await expect(button(page, 'Back')).toBeFocused();
    await wait(page, DOUBLE_PRESS_SECONDS);
    await keyboard.press('Enter');
    await expect(button(page, 'How to play')).toBeFocused();
    await walkTo('Levels', 'ArrowUp');
    await wait(page, DOUBLE_PRESS_SECONDS);
    await keyboard.press('Enter');
    await walkTo(/^Level 1\b/, 'ArrowDown');
    await wait(page, DOUBLE_PRESS_SECONDS);
    await keyboard.press('Enter');
    await expectNamed(page, 'Playing');
    expect((await state(page)).level).toBe(1);

    await pickByKeys(page, 0);
    await keyboard.press('p');
    await expect(heading(page, 'Paused')).toBeVisible();
    await walkTo('Settings', 'ArrowDown', 'ArrowDown', 'ArrowDown');
    await keyboard.press('Enter');
    await expect(button(page, 'Back')).toBeFocused();
    await closeWithEscape('Settings');
    await keyboard.press('Escape');
    await expectNamed(page, 'Playing');
    await wait(page, PICK_GAP_SECONDS);
    await pickByKeys(page, 0);
    await expectNamed(page, 'Lost');
    await pictureOf(page, 'lost-desktop');
    await wait(page, ROUND_OVER_WAIT_SECONDS);
    await walkTo('Try again', 'ArrowDown');
    await keyboard.press('Enter');
    await expectNamed(page, 'Playing');
    await keyboard.press('Escape');
    await expect(heading(page, 'Paused')).toBeVisible();
    await walkTo('Go on', 'ArrowUp');
    await walkTo('Home', 'ArrowUp');
    await wait(page, DOUBLE_PRESS_SECONDS);
    await keyboard.press('Enter');
    await expect(button(page, 'Play level 5')).toBeFocused();
    expect(problems).toEqual([]);
  });
});
