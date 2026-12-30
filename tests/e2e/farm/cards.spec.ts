import { expect, test, type Page } from '@playwright/test';
import {
  HUD_BAR_PX,
  HUD_STRIP_PX,
  PICK_GAP_SECONDS,
  REACH,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { DOUBLE_PRESS_SECONDS } from '../../../src/logic/hens/presses';
import { watchForProblems } from '../support';
import {
  frames,
  nextFrames,
  open,
  pickByKeys,
  playButton,
  skipDrawing,
  state,
  walkByKeys,
  walkUpAndTap,
  writeWide,
} from './support';

const PHONE = { width: 375, height: 667 };
const WINDOWS = [
  PHONE,
  { width: 667, height: 375 },
  { width: 740, height: 360 },
  { width: 375, height: 375 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 320, height: 568 },
  { width: 568, height: 320 },
];

const TALLEST_HEN_PX = 60;

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const expectNamed = (page: Page, name: string) =>
  expect.poll(async () => (await state(page)).name).toBe(name);
const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);
const focusedText = (page: Page) => page.evaluate(() => document.activeElement!.textContent);

const keepLevel = (page: Page, level: number) =>
  page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [SAVE_KEY, JSON.stringify({ level })],
  );

async function pause(page: Page) {
  await page.keyboard.press('p');
  await expect(button(page, 'Go on')).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
}

async function lose(page: Page) {
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  await expect(button(page, 'Try again')).toBeVisible();
}

async function win(page: Page) {
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect(button(page, 'Next level')).toBeVisible();
}

async function tapTwice(page: Page, x: number, y: number, gapSeconds: number) {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(gapSeconds * 1000);
  await page.touchscreen.tap(x, y);
}

const middleOf = async (page: Page, name: string) => {
  const { x, y, width, height } = (await button(page, name).boundingBox())!;
  return [x + width / 2, y + height / 2] as const;
};

test('the pause card goes on by button or beside them, opens settings and leads home', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await keepLevel(page, 2);
  await open(page);
  await walkUpAndTap(page);
  const { picked } = await state(page);
  await pause(page);
  await button(page, 'Go on').tap();
  await expectNamed(page, 'Playing');

  await pause(page);
  await page.getByRole('heading', { name: 'Paused' }).tap();
  await expectNamed(page, 'Playing');

  await pause(page);
  const held = await state(page);
  await button(page, 'Settings').tap();
  await expect(button(page, 'Back')).toBeFocused();
  await expect(page.locator('#hud')).toBeHidden();
  await page.touchscreen.tap(20, 600);
  await page.keyboard.press('p');
  await nextFrames(page);
  const { farmer, hens } = held;
  const unchanged = { name: 'Paused', panel: 'settings', picked, farmer, hens };
  expect(await state(page)).toMatchObject(unchanged);
  await button(page, 'Back').tap();
  await expect(button(page, 'Settings')).toBeFocused();

  await button(page, 'Home').tap();
  await expectNamed(page, 'Home');
  await expect(playButton(page)).toHaveText('Play level 2');
  await expect(playButton(page)).toBeFocused();
  expect(await state(page)).toMatchObject({ level: 2, picked: [], milliseconds: 0 });
  expect(problems).toEqual([]);
});

test('Escape pauses, goes on, closes settings and leads home from a lost round', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Paused');
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Playing');
  await pause(page);
  await button(page, 'Settings').click();
  await expect(button(page, 'Back')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Go on')).toBeVisible();
  expect(await state(page)).toMatchObject({ name: 'Paused', panel: null });
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Playing');
  await lose(page);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Home');
  expect(problems).toEqual([]);
});

test('a won round tells its level and time, and leads on or home', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await win(page);
  const card = page.getByRole('region', { name: 'Result' });
  await expect(card).toContainText('Level 1 done!');
  await expect(card).toContainText('New best!');
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await button(page, 'Next level').tap();
  await expectNamed(page, 'Playing');
  expect(await state(page)).toMatchObject({ level: 2, picked: [], milliseconds: 0 });
  await expect(card).toBeHidden();

  await win(page);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Home');
  await expect(playButton(page)).toHaveText('Play level 3');
  expect(problems).toEqual([]);
});

test('a lost round is tried again or left by button', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await page.evaluate(() => {
    const card = document.querySelector('#result-card')!;
    const order: string[] = [];
    Object.assign(window, { order });
    new MutationObserver((changes) => {
      for (const { type, target } of changes) {
        if (type === 'attributes' && target === card) order.push('shown');
        else if (type === 'childList') order.push(target.nodeName);
      }
    }).observe(card, { subtree: true, childList: true, attributeFilter: ['hidden'] });
  });
  await lose(page);
  const order = await page.evaluate(() => (window as unknown as { order: string[] }).order);
  expect(order.slice(0, 3)).toEqual(['shown', 'H2', 'P']);
  await expect(page.getByRole('region', { name: 'Result' })).toContainText(/Level 1 · 0:\d\d\.\d/);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await button(page, 'Try again').tap();
  await expectNamed(page, 'Playing');
  expect((await state(page)).level).toBe(1);
  await lose(page);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await button(page, 'Home').tap();
  await expectNamed(page, 'Home');
  expect(problems).toEqual([]);
});

test('arrows and Tab reach every button of a card, and the focus is seen', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  for (const first of ['ArrowDown', 'ArrowUp', 'Tab']) {
    await pause(page);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await page.keyboard.press(first);
    const seen = [await focusedText(page)];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press(first === 'Tab' ? 'Tab' : 'ArrowDown');
      seen.push(await focusedText(page));
    }
    expect(seen).toEqual(['Go on', 'Start again', 'Settings', 'Home']);
    const outline = await button(page, 'Home').evaluate((one) => getComputedStyle(one).outline);
    expect(outline).toContain('3px solid');
    await page.keyboard.press('Escape');
    await expectNamed(page, 'Playing');
  }
  expect((await state(page)).milliseconds).toBe(0);

  await pause(page);
  await button(page, 'Sound').focus();
  await page.keyboard.press('Escape');
  await expectNamed(page, 'Playing');
  await expect(button(page, 'Sound')).not.toBeFocused();

  await expect(button(page, 'Pause')).toBeVisible();
  await lose(page);
  await expect(button(page, 'Pause')).toBeHidden();
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('ArrowDown');
  await expect(button(page, 'Try again')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(button(page, 'Home')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(playButton(page)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(button(page, 'Levels')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expectNamed(page, 'Playing');
  expect(problems).toEqual([]);
});

test('a double tap or a double key works one button, and a later press the next', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await page.goto('/?quality=lighter&surprise=none');
  await expectNamed(page, 'Home');
  const settings = await middleOf(page, 'Settings');
  await tapTwice(page, ...settings, 0.1);
  await nextFrames(page);
  expect((await state(page)).panel).toBe('settings');
  await wait(page, DOUBLE_PRESS_SECONDS);
  await page.touchscreen.tap(...(await middleOf(page, 'Back')));
  await expect(button(page, 'Settings')).toBeFocused();
  await wait(page, DOUBLE_PRESS_SECONDS);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await nextFrames(page);
  expect((await state(page)).panel).toBe('settings');
  await page.keyboard.press('Escape');
  await expect(playButton(page)).toBeVisible();

  await tapTwice(page, ...(await middleOf(page, 'Play level 1')), 0.1);
  await expectNamed(page, 'Playing');
  await frames(page, 5);
  expect(await state(page)).toMatchObject({ milliseconds: 0, picked: [] });
  await expect(page.getByText('Pick every hen once')).toBeVisible();
  expect(problems).toEqual([]);
});

test('an exact button takes a finger that lands or lifts on it, and no near miss', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await walkUpAndTap(page);
  const { picked } = await state(page);
  await pause(page);
  const touch = await page.context().newCDPSession(page);
  const { x, y, width, height } = (await button(page, 'Home').boundingBox())!;
  const roll = async (from: number, to: number) => {
    const at = (below: number) => [
      { x: x + width / 2, y: y + height + below, radiusX: 20, radiusY: 20 },
    ];
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
    if (to !== from) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(to) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await roll(3, 3);
  await nextFrames(page);
  expect(await state(page)).toMatchObject({ name: 'Paused', picked });
  await button(page, 'Home').evaluate((one) =>
    one.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })),
  );
  await expectNamed(page, 'Home');

  await playButton(page).press('Enter');
  await expectNamed(page, 'Playing');
  await pause(page);
  await wait(page, DOUBLE_PRESS_SECONDS);
  await roll(-1, 2);
  await expectNamed(page, 'Home');
  expect(problems).toEqual([]);
});

test('settings return the focus to their button where a click gives none', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto('/?quality=lighter&surprise=none');
  await expectNamed(page, 'Home');
  await button(page, 'Settings').evaluate((one) => {
    one.addEventListener('mousedown', (event) => event.preventDefault());
  });
  await button(page, 'Settings').click();
  await expect(button(page, 'Back')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Settings')).toBeFocused();
  expect(problems).toEqual([]);
});

const LONGEST = {
  '#count': 'Level 100 · Picked 30/30',
  '#clock span:first-child': '10:00.0',
  '#clock span:last-child': 'Best 10:00.0',
  '#result-card p': '10:00.0',
  '#result-card strong': 'New best!',
  '#result-card button': 'Next level',
};

const roomBesideLongest = (page: Page, title: string) =>
  page.evaluate(
    (texts) => {
      const at = (selector: string) => document.querySelector(selector)!;
      for (const [selector, text] of Object.entries(texts)) at(selector).textContent = text;
      const card = at('#result-card').getBoundingClientRect();
      const written = [...document.querySelectorAll('#bar span')].filter((one) =>
        one.checkVisibility({ visibilityProperty: true }),
      );
      const ends = written.map((one) => one.getBoundingClientRect().right);
      const whole = card.left >= 0 && card.right <= at('#sound').getBoundingClientRect().left;
      return { whole, room: card.left - Math.max(0, ...ends) };
    },
    { ...LONGEST, '#result-card h2': title },
  );

async function expectWhole(page: Page, name: string, buttons: number) {
  const card = page.getByRole('region', { name });
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await state(page)).width).toBe(size.width);
    await card.evaluate((one) => Promise.all(one.getAnimations().map(({ finished }) => finished)));
    const outer = (await card.boundingBox())!;
    const parts = await card.locator(':is(h2, p, button)').all();
    expect(await card.getByRole('button').count()).toBe(buttons);
    for (const part of parts) {
      const box = (await part.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(outer.x);
      expect(box.y).toBeGreaterThanOrEqual(outer.y);
      expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
      expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height);
      const font = await part.evaluate((one) => parseFloat(getComputedStyle(one).fontSize));
      expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    }
    for (const one of await card.getByRole('button').all()) {
      expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
    }
    expect(outer.x).toBeGreaterThanOrEqual(0);
    expect(outer.x + outer.width).toBeLessThanOrEqual(size.width);
    expect(outer.y + outer.height).toBeLessThanOrEqual(size.height);
    if (name === 'Paused') continue;
    const wide = size.width > size.height;
    const yardTop = Math.min(...(await state(page)).corners.map(({ y }) => y));
    const hasRoom = Math.min(size.width, size.height) >= 700;
    const strip = HUD_BAR_PX + (wide ? 0 : HUD_STRIP_PX);
    const lowest = hasRoom ? yardTop - TALLEST_HEN_PX : strip;
    expect(outer.y + outer.height).toBeLessThanOrEqual(lowest);
    if (wide) {
      for (const title of ['Same hen twice!', 'Level 100 done!']) {
        const { whole, room } = await roomBesideLongest(page, title);
        expect(whole).toBe(true);
        expect(room).toBeGreaterThanOrEqual(0);
      }
      await nextFrames(page);
    }
    const others = wide ? '#bar span:visible, #buttons button:visible' : '#buttons button:visible';
    for (const other of await page.locator(others).all()) {
      const box = (await other.boundingBox())!;
      const beside = box.x + box.width <= outer.x || box.x >= outer.x + outer.width;
      expect(beside || box.y + box.height <= outer.y).toBe(true);
    }
  }
}

for (const letters of ['its own', 'wide'])
  test(`both cards in ${letters} letters are whole in every window, and a result covers no hen`, async ({
    page,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await open(page);
    if (letters === 'wide') await writeWide(page);
    await pause(page);
    await expectWhole(page, 'Paused', 4);
    await page.setViewportSize(PHONE);
    await page.keyboard.press('p');
    await win(page);
    await expectWhole(page, 'Result', 2);
    await page.setViewportSize(PHONE);
    await wait(page, ROUND_OVER_WAIT_SECONDS);
    await page.keyboard.press('Space');
    await expectNamed(page, 'Playing');
    await lose(page);
    await expectWhole(page, 'Result', 2);
    expect(problems).toEqual([]);
  });

test('a hold right after Go on walks once the double press is ruled out, and picks nothing', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  const touch = await page.context().newCDPSession(page);
  const ways = {
    mouse: {
      down: () => page.mouse.down(),
      up: () => page.mouse.up(),
    },
    touch: {
      down: (x: number, y: number) =>
        touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
      up: () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    },
  };
  for (const [name, { down, up }] of Object.entries(ways)) {
    await pause(page);
    const { farmer } = await state(page);
    const [x, y] = await middleOf(page, 'Go on');
    await page.evaluate((from) => {
      const seen = { clickedAt: 0, movedAt: 0 };
      Object.assign(window, { seen });
      window.addEventListener('click', ({ timeStamp }) => (seen.clickedAt = timeStamp), {
        capture: true,
        once: true,
      });
      new MutationObserver(() => {
        const { x, z } = JSON.parse(document.body.dataset.state!).farmer;
        if (x !== from.x || z !== from.z) seen.movedAt ||= performance.now();
      }).observe(document.body, { attributeFilter: ['data-state'] });
    }, farmer);
    await page.mouse.move(x, y);
    await down(x, y);
    await up();
    await down(x, y);
    await expectNamed(page, 'Playing');
    const walked = async () => {
      const now = (await state(page)).farmer;
      return Math.hypot(now.x - farmer.x, now.z - farmer.z);
    };
    await expect.poll(walked, name).toBeGreaterThan(0.3);
    await up();
    const waited = await page.evaluate(() => {
      const { seen } = window as unknown as { seen: { clickedAt: number; movedAt: number } };
      return seen.clickedAt > 0 ? seen.movedAt - seen.clickedAt : null;
    });
    expect(waited, name).toBeGreaterThanOrEqual(DOUBLE_PRESS_SECONDS * 1000);
    expect((await state(page)).picked).toEqual([]);
  }
  expect(problems).toEqual([]);
});

for (const end of ['Won', 'Lost']) {
  test(`a finger held since the double tap that ended a round moves nothing in the next (${end})`, async ({
    page,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await open(page);
    const { hens } = await state(page);
    const last = end === 'Won' ? hens.length - 1 : 0;
    const before = end === 'Won' ? hens.slice(0, last) : hens.slice(0, 1);
    for (const { id } of before) await pickByKeys(page, id);
    await wait(page, PICK_GAP_SECONDS);
    const touch = await page.context().newCDPSession(page);
    await walkByKeys(page, last, -REACH);
    const { x, y } = (await state(page)).hens[last]!.screen;
    await page.touchscreen.tap(x, y);
    await nextFrames(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await expectNamed(page, end);
    await wait(page, ROUND_OVER_WAIT_SECONDS);
    await page.keyboard.press('Space');
    await expectNamed(page, 'Playing');
    const { farmer } = await state(page);
    await wait(page, DOUBLE_PRESS_SECONDS);
    await frames(page, 5);
    expect(await state(page)).toMatchObject({ farmer, milliseconds: 0, picked: [] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(problems).toEqual([]);
  });
}
