import { expect, test, type Page } from '@playwright/test';
import { PICK_GAP_SECONDS, REACH, SMALLEST_BUTTON_PX } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  frameTakes,
  loaded,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  walkByKeys,
  walkUpAndTap,
} from './support';

const STILL_MS = 0;
const FRAME_MS = 1000 / 60;

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
test.beforeEach(({ page }) => ownFrameClock(page));

const soundButton = (page: Page) => page.getByRole('button', { name: 'Sound' });
const pauseButton = (page: Page) => page.getByRole('button', { name: 'Pause' });
const named = async (page: Page) => (await state(page)).name;
const soundOn = async (page: Page) => (await state(page)).soundOn;
const kept = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);

const countSounds = (page: Page) =>
  page.addInitScript(() => {
    const heard = { decoded: 0, started: 0, stopped: 0 };
    Object.assign(window, { heard });
    const { start, stop } = AudioBufferSourceNode.prototype;
    const { decodeAudioData } = BaseAudioContext.prototype;
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await decodeAudioData.apply(this, args);
      heard.decoded++;
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      heard.started++;
      start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      heard.stopped++;
      stop.apply(this, args);
    };
  });

const heard = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { heard: { decoded: number; started: number; stopped: number } }).heard,
  );

const drawForEvidenceOnly = async (page: Page) => {
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
};

async function openWithSounds(page: Page, quality: 'full' | 'lighter' = 'lighter') {
  await drawForEvidenceOnly(page);
  await countSounds(page);
  await open(page, quality);
  await expect.poll(async () => (await heard(page)).decoded).toBe(3);
}

const playFrames = (page: Page, count: number, frameMs: number) =>
  page.evaluate(
    ([count, frameMs, stillMs]) =>
      new Promise<void>((done) => {
        let left = count!;
        Object.assign(window, { frameMs });
        const next = () => {
          if (left-- > 0) return requestAnimationFrame(next);
          Object.assign(window, { frameMs: stillMs });
          done();
        };
        requestAnimationFrame(next);
      }),
    [count, frameMs, STILL_MS],
  );

async function walkUpTo(page: Page, id: number) {
  await walkByKeys(page, id, -REACH);
}

async function pickRinged(page: Page) {
  const { picked, rings } = await state(page);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).picked.length).toBe(picked.length + 1);
  return rings.white!;
}

test('a first pick is heard and throws feathers that are soon gone', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await openWithSounds(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter');
  await walkUpTo(page, 0);
  expect(await state(page)).toMatchObject({ lastSound: null, feathers: 0 });

  await frameTakes(page, STILL_MS);
  await pickRinged(page);
  expect((await state(page)).lastSound).toBe('pick');
  expect((await heard(page)).started).toBe(1);
  expect((await state(page)).feathers).toBeGreaterThan(0);

  await playFrames(page, 12, FRAME_MS);
  expect((await state(page)).feathers).toBeGreaterThan(0);
  await evidence(page, 'feathers');
  await page.keyboard.press('p');
  await expect.poll(() => named(page)).toBe('Paused');
  expect((await heard(page)).stopped).toBe(1);
  await frameTakes(page, FRAME_MS);
  await frames(page, 30);
  expect((await state(page)).feathers).toBeGreaterThan(0);

  await page.keyboard.press('p');
  await frames(page, 20);
  expect((await state(page)).feathers).toBe(0);
  expect(await heard(page)).toMatchObject({ started: 1, stopped: 1 });
  expect(problems).toEqual([]);
});

test('M and the button turn sound off and on, and the choice is kept', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key, '{"level":2,"bests":{"1":58300}}');
    }
    sessionStorage.setItem('seeded', 'yes');
  }, SAVE_KEY);
  await openWithSounds(page);
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'true');
  const size = (await soundButton(page).boundingBox())!;
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);

  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(false);
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await kept(page)).toEqual({ level: 2, bests: { 1: 58300 }, sound: false });
  await evidence(page, 'sound-off-375');

  await page.reload();
  await loaded(page);
  expect(await soundOn(page)).toBe(false);
  await walkUpAndTap(page);
  expect((await heard(page)).started).toBe(0);
  await soundButton(page).tap();
  await expect.poll(() => soundOn(page)).toBe(true);
  await expect(soundButton(page)).not.toBeFocused();

  await page.waitForTimeout(PICK_GAP_SECONDS * 1000);
  await soundButton(page).click();
  await soundButton(page).click();
  await walkUpTo(page, (await state(page)).picked[0]!);
  await page.keyboard.press('Space');
  await expect.poll(() => named(page)).toBe('Lost');
  expect(await state(page)).toMatchObject({ lastSound: 'lose', soundOn: true });

  const lost = await state(page);
  await soundButton(page).tap();
  await expect.poll(() => soundOn(page)).toBe(false);
  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(true);
  await frames(page, 3);
  expect(await state(page)).toMatchObject({ name: 'Lost', picked: lost.picked });
  expect(await kept(page)).toEqual({ level: 2, bests: { 1: 58300 }, sound: true });
  expect(problems).toEqual([]);
});

test('while paused the button and M change the sound and nothing else', async ({ page }) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page);
  await page.keyboard.press('p');
  await expect.poll(() => named(page)).toBe('Paused');
  const { farmer, hens } = await state(page);
  await soundButton(page).tap();
  await expect.poll(() => soundOn(page)).toBe(false);
  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(true);
  await soundButton(page).click();
  await frames(page, 3);
  expect(await state(page)).toMatchObject({ name: 'Paused', soundOn: false, farmer, hens });
  expect(problems).toEqual([]);
});

test('a finger just below either button works that one only', async ({ page }) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page);
  const touch = await page.context().newCDPSession(page);
  const tapBelow = async (button: ReturnType<typeof soundButton>) => {
    const { x, y, width, height } = (await button.boundingBox())!;
    const finger = { x: x + width / 2, y: y + height + 12, radiusX: 20, radiusY: 20 };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await tapBelow(soundButton(page));
  await expect.poll(() => soundOn(page)).toBe(false);
  await frames(page, 3);
  expect(await named(page)).toBe('Playing');
  await tapBelow(pauseButton(page));
  await expect.poll(() => named(page)).toBe('Paused');
  expect(await soundOn(page)).toBe(false);
  expect(problems).toEqual([]);
});

test('with the sound files blocked a round is still played', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let blocked = 0;
  await page.route('**/assets/audio/*.wav', (route) => {
    blocked++;
    return route.abort();
  });
  await skipDrawing(page);
  await open(page);
  await walkUpAndTap(page);
  expect((await state(page)).lastSound).toBe('pick');
  expect(blocked).toBe(3);
  expect(errors).toEqual([]);
});
