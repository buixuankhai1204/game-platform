import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems } from '../support';

interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  score: number;
  best: number;
  marker: number;
  zone: { start: number; width: number };
  texts: { text: string; left: number; right: number; top: number; bottom: number }[];
}

const PHONE = { width: 375, height: 667 };
const PAUSE_BUTTON = { x: 340, y: 35 };

test.use({ viewport: PHONE, hasTouch: true });

const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
const phase = async (page: Page) => (await state(page)).phase;

const press = (page: Page) => page.keyboard.press('Space');
const tap = (page: Page) => page.touchscreen.tap(PHONE.width / 2, 600);

async function start(page: Page) {
  await page.clock.install();
  await page.goto('/starter.html');
  await expect.poll(() => phase(page)).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

async function runUntil(page: Page, wanted: (state: State) => boolean) {
  await expect(async () => {
    await page.clock.runFor(48);
    expect(wanted(await state(page))).toBe(true);
  }).toPass({ timeout: 10_000, intervals: [1] });
}

const inLight = ({ marker, zone }: State) =>
  marker > zone.start && marker < zone.start + zone.width;

async function hit(page: Page, act: typeof tap) {
  await runUntil(page, inLight);
  await act(page);
}

async function miss(page: Page, act: typeof tap) {
  await runUntil(page, (now) => !inLight(now));
  await act(page);
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function expectTextsOnScreen(page: Page) {
  const { texts } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of texts) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

const WAYS = [
  {
    name: 'touch',
    act: tap,
    pause: (page: Page) => page.touchscreen.tap(PAUSE_BUTTON.x, PAUSE_BUTTON.y),
  },
  { name: 'keyboard', act: press, pause: (page: Page) => page.keyboard.press('p') },
];

for (const { name, act, pause } of WAYS) {
  test(`a round is played, paused, ended and started again by ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    const look = async (picture: string) => {
      await page.clock.runFor(48);
      await expectTextsOnScreen(page);
      if (name === 'touch') await evidence(page, picture);
    };
    await start(page);
    await look('starter-ready');
    await act(page);
    await hit(page, act);
    await look('starter-playing');
    expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });

    await pause(page);
    const { marker } = await state(page);
    await look('starter-paused');
    await page.clock.runFor(1000);
    expect(await state(page)).toMatchObject({ phase: 'paused', marker, score: 1 });
    await act(page);
    expect(await phase(page)).toBe('playing');

    await miss(page, act);
    expect(await state(page)).toMatchObject({ phase: 'over', score: 1, best: 1 });
    await page.clock.runFor(200);
    await act(page);
    await look('starter-over');
    expect(await phase(page)).toBe('over');
    await page.clock.runFor(600);
    await act(page);
    await page.clock.runFor(48);
    expect(await state(page)).toMatchObject({ phase: 'ready', score: 0, best: 1 });
    expect(problems).toEqual([]);
  });
}

test('hiding the tab pauses, and coming back does not resume', async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  await tap(page);
  await page.clock.runFor(100);
  await setHidden(page, true);
  const { marker } = await state(page);
  await page.clock.runFor(1000);
  await setHidden(page, false);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ phase: 'paused', marker });
  await page.keyboard.press('p');
  expect(await phase(page)).toBe('playing');
  expect(problems).toEqual([]);
});

test('after three restarts one tap scores once and a held key starts nothing', async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  for (let round = 0; round < 3; round++) {
    await tap(page);
    await miss(page, tap);
    await page.clock.runFor(600);
    await page.keyboard.down('Space');
    await page.clock.runFor(48);
    await page.keyboard.down('Space');
    expect(await phase(page)).toBe('ready');
    await page.keyboard.up('Space');
  }
  await tap(page);
  await hit(page, tap);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
  expect(problems).toEqual([]);
});

test('a tap and Space in one frame act once', async ({ page }) => {
  await start(page);
  await tap(page);
  await press(page);
  expect(await phase(page)).toBe('playing');
  await hit(page, tap);
  await press(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
});

test('the best score survives a reload', async ({ page }) => {
  await start(page);
  await tap(page);
  await hit(page, tap);
  await miss(page, tap);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
  expect((await state(page)).best).toBe(1);
});

test('the game plays on when storage refuses', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refused', 'SecurityError');
      },
    }),
  );
  await start(page);
  await tap(page);
  await hit(page, tap);
  await miss(page, tap);
  await page.clock.runFor(600);
  await tap(page);
  await page.clock.runFor(48);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: 1 });
  expect(problems).toEqual([]);
});

test('turning the phone in a round keeps the game in the middle', async ({ page }) => {
  await start(page);
  await tap(page);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectTextsOnScreen(page);
  const [score] = (await state(page)).texts;
  expect((score!.left + score!.right) / 2).toBeCloseTo(0.5);
  expect(await phase(page)).toBe('playing');
});
