import { expect, test, type Page } from '@playwright/test';
import { SOUND_NAMES } from '../../../src/farm/sound';
import {
  PICK_GAP_SECONDS,
  REACH,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
} from '../../../src/logic/hens/rules';
import { DOUBLE_PRESS_SECONDS } from '../../../src/logic/hens/presses';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  evidence,
  frames,
  frameTakes,
  hideTab,
  loaded,
  open,
  ownFrameClock,
  pickByKeys,
  pressApart,
  skipDrawing,
  state,
  walkByKeys,
  walkUpAndTap,
  startAgain,
} from './support';

const LONGEST_KNOCK_SECONDS = 0.15;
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

interface Heard {
  decoded: number;
  started: number;
  stopped: number;
  knocks: number;
  cutKnocks: number;
}

const countEndlessSounds = (page: Page) =>
  page.addInitScript((longestKnock) => {
    const heard: Heard = { decoded: 0, started: 0, stopped: 0, knocks: 0, cutKnocks: 0 };
    const shorts = new WeakSet<AudioBufferSourceNode>();
    const isKnock = ({ buffer }: AudioBufferSourceNode) => buffer!.duration < longestKnock;
    Object.assign(window, { heard });
    const { start, stop } = AudioBufferSourceNode.prototype;
    const { decodeAudioData } = BaseAudioContext.prototype;
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await decodeAudioData.apply(this, args);
      heard.decoded++;
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && this.context instanceof AudioContext) {
        shorts.add(this);
        if (isKnock(this)) heard.knocks++;
        else {
          heard.started++;
          this.loop = true;
        }
      }
      start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (shorts.has(this)) {
        if (isKnock(this)) heard.cutKnocks++;
        else heard.stopped++;
      }
      stop.apply(this, args);
    };
  }, LONGEST_KNOCK_SECONDS);

const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard);

const drawForEvidenceOnly = async (page: Page) => {
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
};

async function openWithSounds(page: Page, quality: 'full' | 'lighter' = 'lighter') {
  await drawForEvidenceOnly(page);
  await countEndlessSounds(page);
  await open(page, quality);
  await expect.poll(async () => (await heard(page)).decoded).toBe(SOUND_NAMES.length);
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
  expect(await state(page)).toMatchObject({ lastSound: 'press', feathers: 0 });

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

  await page.waitForTimeout(PICK_GAP_SECONDS * 1000);
  await walkUpTo(page, 1);
  await frameTakes(page, STILL_MS);
  await pickRinged(page);
  await page.keyboard.press('p');
  await expect.poll(() => named(page)).toBe('Paused');
  expect(await heard(page)).toMatchObject({ started: 2, stopped: 2 });
  expect((await state(page)).feathers).toBeGreaterThan(0);
  await startAgain(page);
  await expect.poll(() => named(page)).toBe('Playing');
  expect((await state(page)).feathers).toBe(0);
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
  expect(await kept(page)).toMatchObject({ level: 2, bests: { 1: 58300 }, sound: false });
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
  const { stopped } = await heard(page);
  await hideTab(page, true);
  await hideTab(page, false);
  expect((await heard(page)).stopped).toBe(stopped + 1);

  const lost = await state(page);
  await soundButton(page).tap();
  await expect.poll(() => soundOn(page)).toBe(false);
  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(true);
  await frames(page, 3);
  expect(await state(page)).toMatchObject({ name: 'Lost', picked: lost.picked });
  expect(await kept(page)).toMatchObject({ level: 2, bests: { 1: 58300 }, sound: true });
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

test('an older tab changes only what it must in the saved game', async ({ page }) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page);
  const keepElsewhere = (value: object) =>
    page.evaluate(
      ([key, text]) => localStorage.setItem(key!, text!),
      [SAVE_KEY, JSON.stringify(value)],
    );

  await keepElsewhere({ level: 3, bests: {}, sound: true });
  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(false);
  expect(await kept(page)).toMatchObject({ level: 3, sound: false });
  expect((await kept(page)).bests).toEqual({});

  await keepElsewhere({ level: 3, bests: {}, sound: true });
  await page.keyboard.press('p');
  await startAgain(page);
  await expect.poll(() => soundOn(page)).toBe(true);
  expect(await kept(page)).toMatchObject({ level: 3, sound: true });
  expect((await kept(page)).bests).toEqual({});
  expect((await state(page)).level).toBe(1);
  expect(problems).toEqual([]);
});

test('a win in an older tab does not lower the level kept', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page);
  await page.evaluate(
    (key) => localStorage.setItem(key, '{"level":9,"bests":{},"sound":true}'),
    SAVE_KEY,
  );
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect.poll(() => named(page)).toBe('Won');
  expect((await kept(page)).level).toBe(9);
  expect(problems).toEqual([]);
});

for (const elsewhere of [false, true]) {
  const choice = elsewhere ? 'on' : 'off';
  test(`a win here is heard as sound turned ${choice} in another tab says`, async ({ page }) => {
    test.slow();
    const problems = watchForProblems(page);
    await openWithSounds(page);
    if (elsewhere) await page.keyboard.press('m');
    await expect.poll(() => soundOn(page)).toBe(!elsewhere);
    await page.evaluate(
      ([key, sound]) => localStorage.setItem(key!, `{"level":1,"bests":{},"sound":${sound}}`),
      [SAVE_KEY, String(elsewhere)],
    );
    const ids = (await state(page)).hens.map(({ id }) => id);
    const lastHen = ids.pop()!;
    for (const id of ids) await pickByKeys(page, id);
    const overlapping = elsewhere ? 0 : ids.length;
    expect(await heard(page)).toMatchObject({ started: overlapping, stopped: 0 });
    await pickByKeys(page, lastHen);
    await expect.poll(() => named(page)).toBe('Won');
    await expect.poll(() => soundOn(page)).toBe(elsewhere);
    const { started } = await heard(page);
    await expect(async () => {
      await page.keyboard.press('Space');
      expect((await state(page)).level).toBe(2);
    }).toPass();
    await walkUpAndTap(page);
    expect((await heard(page)).started > started).toBe(elsewhere);
    expect(problems).toEqual([]);
  });
}

test('sound turned off stays off when storage refuses to save', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript((key) => {
    localStorage.setItem(key, '{"level":2,"bests":{},"sound":true}');
    Storage.prototype.setItem = () => {
      throw new Error('QuotaExceededError');
    };
  }, SAVE_KEY);
  await skipDrawing(page);
  await open(page);
  await page.keyboard.press('m');
  await expect.poll(() => soundOn(page)).toBe(false);
  await page.keyboard.press('p');
  await startAgain(page);
  await expect.poll(() => named(page)).toBe('Playing');
  await frames(page, 3);
  expect(await soundOn(page)).toBe(false);
  expect(problems).toEqual([]);
});

test('a plain key or finger wakes the sound before any pick', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    const opened: AudioContext[] = [];
    Object.assign(window, { opened });
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        opened.push(this);
      }
    };
  });
  const speakers = () =>
    page.evaluate(() =>
      (window as unknown as { opened: AudioContext[] }).opened.map(({ state }) => state),
    );
  await skipDrawing(page);
  for (const press of [
    () => page.keyboard.press('ArrowLeft'),
    () => page.touchscreen.tap(20, 90),
  ]) {
    await page.goto('/?quality=lighter');
    await atHome(page);
    expect(await speakers()).toEqual([]);
    await press();
    await expect.poll(speakers).toEqual(['running']);
  }
  expect((await state(page)).lastSound).toBeNull();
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
  expect(blocked).toBe(SOUND_NAMES.length);
  expect(errors).toEqual([]);
});

test('each button pressed in a menu knocks, and nothing cuts the knock', async ({ page }) => {
  const problems = watchForProblems(page);
  await openWithSounds(page);
  expect((await heard(page)).knocks).toBe(1);
  await pauseButton(page).tap();
  let before = await heard(page);
  expect(before.knocks).toBe(1);
  for (const name of ['Settings', 'Back', 'Go on']) {
    const button = page.getByRole('button', { name, exact: true });
    await pressApart(page, button);
    await expect(button).toBeHidden();
    expect(await heard(page)).toEqual({ ...before, knocks: before.knocks + 1 });
    before = await heard(page);
  }
  await page.keyboard.press('p');
  await pressApart(page, page.getByRole('button', { name: 'Settings', exact: true }));
  const allSound = page.getByRole('switch', { name: 'All sound' });
  await pressApart(page, allSound);
  await expect(allSound).not.toBeChecked();
  before = await heard(page);
  await pressApart(page, allSound);
  await expect(allSound).toBeChecked();
  expect(await heard(page)).toEqual({ ...before, knocks: before.knocks + 1 });
  expect((await state(page)).lastSound).toBe('press');
  expect(problems).toEqual([]);
});

test('a result card knocks only for a press it takes', async ({ page }) => {
  const problems = watchForProblems(page);
  await openWithSounds(page);
  await walkUpTo(page, 0);
  await pickRinged(page);
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
  await walkUpTo(page, 0);
  const { knocks } = await heard(page);
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    const buttons = document.querySelectorAll<HTMLButtonElement>('#result-card button');
    for (const button of buttons) button.click();
  });
  await expect.poll(() => named(page)).toBe('Lost');
  expect((await state(page)).lastSound).toBe('lose');
  expect((await heard(page)).knocks).toBe(knocks);
  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000);
  await pressApart(page, page.getByRole('button', { name: 'Try again' }));
  await expect.poll(() => named(page)).toBe('Playing');
  expect((await heard(page)).knocks).toBe(knocks + 1);
  expect(problems).toEqual([]);
});

test('a switched-off page arrow neither knocks, brightens nor sinks', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript((key) => localStorage.setItem(key, '{"level":13}'), SAVE_KEY);
  await skipDrawing(page);
  await countEndlessSounds(page);
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
  await pressApart(page, page.getByRole('button', { name: 'Levels' }));
  const looks = (name: string) =>
    page.getByRole('button', { name }).evaluate((one) => {
      const { filter, borderTopWidth } = getComputedStyle(one);
      return { filter, borderTopWidth };
    });
  const holdOn = async (name: string) => {
    await page.waitForTimeout(DOUBLE_PRESS_SECONDS * 1000 + 50);
    await page.getByRole('button', { name }).hover();
    await page.mouse.down();
    const held = await looks(name);
    await page.mouse.up();
    return held;
  };
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  const { knocks } = await heard(page);
  expect(await holdOn('Next page')).toEqual({ filter: 'none', borderTopWidth: '2px' });
  expect((await heard(page)).knocks).toBe(knocks);
  expect(await holdOn('Previous page')).toMatchObject({ borderTopWidth: '4px' });
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  expect((await heard(page)).knocks).toBe(knocks + 1);
  expect(problems).toEqual([]);
});
