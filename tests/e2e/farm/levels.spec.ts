import { expect, test, type Page } from '@playwright/test';
import {
  HEN_SPEED_LIMIT,
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  evidence,
  expectReadable,
  loaded,
  nextFrames,
  open,
  pickByPointer,
  playButton,
  state,
  walkUpAndTap,
  skipDrawing,
} from './support';

const PHONE = { width: 375, height: 667 };

const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);

async function now(page: Page) {
  const { name, level, hens, picked } = await state(page);
  return { name, level, hens: hens.length, picked: picked.length };
}

const playing = (level: number, hens: number) => ({ name: 'Playing', level, hens, picked: 0 });

async function winLevel1(page: Page) {
  for (let id = 0; id < 5; id++) {
    await wait(page, PICK_GAP_SECONDS);
    await pickByPointer(page, id);
  }
  await expect.poll(async () => (await state(page)).name).toBe('Won');
}

async function expectFreshFlock(page: Page, restart: () => Promise<void>, level: number) {
  const stood = (await state(page)).hens;
  const since = Date.now();
  await restart();
  await expect.poll(() => now(page)).toEqual(playing(level, level + 4));
  const { hens } = await state(page);
  const couldWalk = (HEN_SPEED_LIMIT * (Date.now() - since)) / 1000;
  const moved = stood.map((hen, id) => Math.hypot(hens[id]!.x - hen.x, hens[id]!.z - hen.z));
  expect(Math.max(...moved)).toBeGreaterThan(couldWalk);
}

const keep = (page: Page, text: string) =>
  page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [SAVE_KEY, text]);

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(async ({ page }) => {
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
});

test('a win is kept, so after a reload home offers the next level', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  await winLevel1(page);
  await expect(page.getByRole('button', { name: 'Next level' })).toBeVisible();
  await page.reload();
  await atHome(page);
  await expect(playButton(page)).toHaveText('Play level 2');
  await loaded(page);
  await expect.poll(() => now(page)).toEqual(playing(2, 6));
  expect(problems).toEqual([]);
});

test('a loss by touch leads to the same level, with hens in new places', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await keep(page, '{"level":2}');
  await open(page);
  await expect.poll(() => now(page)).toEqual(playing(2, 6));
  await expect(page.getByText('Level 2 · Picked 0/6')).toBeVisible();
  await evidence(page, 'level-2');
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  expect((await state(page)).name).toBe('Lost');
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await expectFreshFlock(page, () => page.keyboard.press('Space'), 2);
  expect(problems).toEqual([]);
});

test('with storage blocked a game starts at level 1 and a win still leads on', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    }),
  );
  await open(page);
  await expect.poll(() => now(page)).toEqual(playing(1, 5));
  await winLevel1(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await nextFrames(page);
  await expectReadable(page);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await expectFreshFlock(page, () => page.touchscreen.tap(284, 200), 2);
  expect(problems).toEqual([]);
});

test('a kept value that cannot be read starts level 1', async ({ page }) => {
  const problems = watchForProblems(page);
  await keep(page, '{"level":');
  await open(page);
  await expect.poll(() => now(page)).toEqual(playing(1, 5));
  expect(problems).toEqual([]);
});

test('level 26 has 30 hens, and one can be picked by touch', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await keep(page, '{"level":26}');
  await open(page);
  await expect.poll(() => now(page)).toEqual(playing(26, 30));
  await walkUpAndTap(page);
  await expect(page.getByText('Level 26 · Picked 1/30')).toBeVisible();
  await evidence(page, 'level-26-375');
  await page.setViewportSize({ width: 568, height: 320 });
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  expect((await state(page)).name).toBe('Lost');
  await nextFrames(page);
  await expectReadable(page);
  expect(problems).toEqual([]);
});
