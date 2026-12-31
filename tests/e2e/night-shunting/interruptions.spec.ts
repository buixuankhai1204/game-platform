import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  coloursIn,
  nextFrame,
  open,
  PAUSE_BUTTON,
  PHONE,
  playUntil,
  press,
  seedRandom,
  state,
  tapSiding,
  yardOf,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const fingerOn = (siding: number, id: number) => ({ x: 57 + siding * 65, y: 460, id });
const SEED_OF_A_SHORT_ROUND = 2;
const isOver = ({ phase }: { phase: string }) => phase === 'over';

async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function twoHolding(page: Page) {
  const holding = coloursIn(await state(page)).flatMap((wagons, siding) =>
    wagons.length > 0 ? [siding] : [],
  );
  return [holding[0]!, holding[1]!] as const;
}

test('hiding the tab pauses, and coming back does not go on', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await tapSiding(page, 0);
  const [holding] = await twoHolding(page);
  await tapSiding(page, holding);
  const before = await state(page);
  await setHidden(page, true);
  await page.clock.runFor(1000);
  await setHidden(page, false);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ phase: 'paused', mark: null });
  expect(yardOf(await state(page))).toEqual(yardOf(before));
  await press(page, 'p');
  expect((await state(page)).phase).toBe('playing');
  expect(yardOf(await state(page))).toEqual(yardOf(before));
  expect(problems).toEqual([]);
});

test('after three rounds a held Space starts nothing, and chooses once', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  for (let round = 0; round < 3; round++) {
    await tapSiding(page, 0);
    await playUntil(page, isOver);
    await page.clock.runFor(600);
    await page.evaluate(seedRandom, SEED_OF_A_SHORT_ROUND);
    await page.keyboard.down('Space');
    await nextFrame(page);
    await page.keyboard.down('Space');
    await nextFrame(page);
    expect((await state(page)).phase).toBe('ready');
    await page.keyboard.up('Space');
  }
  await tapSiding(page, 0);
  const [holding] = await twoHolding(page);
  await tapSiding(page, holding);
  await tapSiding(page, holding);
  await page.keyboard.down('Space');
  await nextFrame(page);
  await page.keyboard.down('Space');
  expect((await state(page)).chosen).toBe(holding);
  expect(problems).toEqual([]);
});

test('a tap and a key in one frame act once', async ({ page }) => {
  await open(page);
  await page.touchscreen.tap(PHONE.width / 2, 460);
  await page.keyboard.press('p');
  expect((await state(page)).phase).toBe('playing');
  await nextFrame(page);
  const [holding] = await twoHolding(page);
  await page.touchscreen.tap(fingerOn(holding, 0).x, 460);
  for (const key of ['Space', 'ArrowRight', 'p']) await page.keyboard.press(key);
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: holding, mark: null });
});

test('a second finger plays and pauses while the first one rests', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  const resting = fingerOn(4, 0);
  await setFingers('touchStart', [resting]);
  expect((await state(page)).phase).toBe('playing');
  await nextFrame(page);
  const [holding] = await twoHolding(page);
  await setFingers('touchStart', [resting, fingerOn(holding, 1)]);
  expect((await state(page)).chosen).toBe(holding);
  await setFingers('touchEnd', [fingerOn(holding, 1)]);
  await nextFrame(page);
  await setFingers('touchStart', [resting, { ...PAUSE_BUTTON, id: 1 }]);
  expect(await state(page)).toMatchObject({ phase: 'paused', chosen: holding });
  expect(problems).toEqual([]);
});

test('two fingers in one frame act once', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await setFingers('touchStart', [fingerOn(0, 0), fingerOn(1, 1)]);
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: null });
  await setFingers('touchEnd', []);
  await nextFrame(page);
  const [first, second] = await twoHolding(page);
  await setFingers('touchStart', [fingerOn(first, 0), fingerOn(second, 1)]);
  expect((await state(page)).chosen).toBe(first);
  await setFingers('touchEnd', []);
  await nextFrame(page);
  await setFingers('touchStart', [{ ...PAUSE_BUTTON, id: 0 }, fingerOn(second, 1)]);
  expect(await state(page)).toMatchObject({ phase: 'paused', chosen: first });
});

test('the best score survives a reload', async ({ page }) => {
  await open(page);
  await tapSiding(page, 0);
  await playUntil(page, isOver);
  const { best } = await state(page);
  expect(best).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  expect((await state(page)).best).toBe(best);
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
  await open(page);
  await tapSiding(page, 0);
  await playUntil(page, isOver);
  const { trains } = await state(page);
  expect(trains).toBeGreaterThan(0);
  await page.clock.runFor(600);
  await tapSiding(page, 0);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: trains });
  expect(problems).toEqual([]);
});
