import { expect, test, type Page } from '@playwright/test';
import { watchForProblems, widthOfLetters, writeInWideLetters } from '../support';
import {
  canvasOnScreen,
  expectAllOnScreen,
  middleOf,
  nextFrame,
  open,
  PAUSE_MARK,
  PHONE,
  runUntil,
  setHidden,
  state,
  tap,
  words,
  type Place,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const GAP_BETWEEN_WORDS = 0.02;

type Finger = { x: number; y: number; id: number };

async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
}

const phase = async (page: Page) => (await state(page)).phase;
const isOver = (now: State) => now.phase === 'over';
const isAnnounced = ({ leftMs }: State) => leftMs !== null;

async function expectNoneTouches(page: Page) {
  await nextFrame(page);
  await expectAllOnScreen(page);
  const { phase, texts, ball, dial, picture, plate } = await state(page);
  const board = { ready: [ball, picture!], playing: [ball], paused: [], over: [ball, dial!] }[
    phase
  ];
  const parts: Place[] = [...texts, ...board];
  texts.forEach((one, nth) => {
    for (const other of parts.slice(nth + 1)) {
      const beside = one.right < other.left || other.right < one.left;
      const gap = 'text' in other ? GAP_BETWEEN_WORDS : 0;
      const above = one.bottom + gap < other.top || other.bottom + gap < one.top;
      expect(beside || above, `"${one.text}" touches ${JSON.stringify(other)}`).toBe(true);
    }
  });
  expect(plate !== null).toBe(phase === 'paused');
  if (!plate) return;
  const paused = texts.find(({ text }) => text.startsWith('Paused'))!;
  expect(paused.left).toBeGreaterThan(plate.left);
  expect(paused.right).toBeLessThan(plate.right);
  expect(paused.top).toBeGreaterThan(plate.top);
  expect(paused.bottom).toBeLessThan(plate.bottom);
  expect(Math.min(plate.left, plate.top)).toBeGreaterThan(0);
  expect(Math.max(plate.right, plate.bottom)).toBeLessThan(1);
}

const PAUSES = [
  {
    name: 'P',
    pause: (page: Page) => page.keyboard.press('p'),
    goOn: (page: Page) => page.keyboard.press('p'),
  },
  {
    name: 'the pause mark',
    pause: (page: Page) => page.touchscreen.tap(PAUSE_MARK.x, PAUSE_MARK.y),
    goOn: (page: Page) => page.touchscreen.tap(PHONE.width / 2, 560),
  },
  {
    name: 'a hidden tab',
    pause: async (page: Page) => {
      await setHidden(page, true);
      await page.clock.runFor(500);
      await setHidden(page, false);
    },
    goOn: (page: Page) => page.keyboard.press('Space'),
  },
];

for (const { name, pause, goOn } of PAUSES) {
  test(`${name} stops an announcement, which goes on with the time it had left`, async ({
    page,
  }) => {
    const problems = watchForProblems(page);
    await open(page);
    await tap(page);
    await runUntil(page, isAnnounced);
    await page.keyboard.down('ArrowLeft');
    await nextFrame(page);
    await page.keyboard.up('ArrowLeft');
    const before = await state(page);
    await pause(page);
    await page.clock.runFor(2000);
    const paused = await state(page);
    const { texts, plate } = paused;
    expect(plate).not.toBeNull();
    expect(paused).toEqual({ ...before, phase: 'paused', texts, plate });
    expect(await words(page)).toContain('Paused\n\nTap or press Space\nto go on');
    await goOn(page);
    expect(await state(page)).toMatchObject({ phase: 'playing', leftMs: before.leftMs });
    await page.clock.runFor(before.leftMs! - 32);
    expect((await state(page)).strikes).toBe(0);
    await page.clock.runFor(64);
    expect((await state(page)).strikes).toBe(1);
    expect(problems).toEqual([]);
  });
}

test('a second finger steers nothing, but pauses, and only a new touch steers again', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  const first = { x: 100, y: 500, id: 0 };
  const second = { x: 250, y: 600, id: 1 };
  await setFingers('touchStart', [first]);
  await nextFrame(page);
  await setFingers('touchStart', [first, second]);
  await setFingers('touchMove', [first, { ...second, x: 330 }]);
  await page.clock.runFor(192);
  expect(await state(page)).toMatchObject({ phase: 'playing', x: 375 });
  await setFingers('touchMove', [
    { ...first, x: 130 },
    { ...second, x: 330 },
  ]);
  await page.clock.runFor(192);
  expect((await state(page)).x).toBeCloseTo(435);
  await setFingers('touchEnd', [second]);
  await nextFrame(page);

  await setFingers('touchStart', [
    { ...first, x: 130 },
    { ...PAUSE_MARK, id: 1 },
  ]);
  expect(await phase(page)).toBe('paused');
  await setFingers('touchEnd', [second]);
  await nextFrame(page);
  await page.keyboard.press('Space');
  await setFingers('touchMove', [first]);
  await page.clock.runFor(192);
  expect(await state(page)).toMatchObject({ phase: 'playing', x: 435 });
  await setFingers('touchEnd', []);
  await setFingers('touchStart', [first]);
  await setFingers('touchMove', [{ ...first, x: 80 }]);
  await page.clock.runFor(192);
  expect((await state(page)).x).toBeCloseTo(395);
  expect(problems).toEqual([]);
});

test('two fingers, or a touch and a key, in one frame act once', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  const mark = { ...PAUSE_MARK, id: 0 };
  const other = { x: 100, y: 560, id: 1 };
  await setFingers('touchStart', [
    { ...other, id: 0 },
    { ...other, x: 250 },
  ]);
  expect(await phase(page)).toBe('playing');
  await setFingers('touchEnd', []);
  await nextFrame(page);
  await setFingers('touchStart', [mark, other]);
  expect(await phase(page)).toBe('paused');
  await setFingers('touchEnd', []);
  await nextFrame(page);
  await page.touchscreen.tap(other.x, other.y);
  await page.keyboard.press('p');
  expect(await phase(page)).toBe('playing');
  await nextFrame(page);
  await page.keyboard.press('p');
  await page.keyboard.press('Space');
  expect(await phase(page)).toBe('paused');
});

test('three rounds in a row are alike, and a held Space or P acts once', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  let best = 0;
  for (let round = 0; round < 3; round++) {
    await page.keyboard.down('Space');
    await nextFrame(page);
    await page.keyboard.down('p');
    await nextFrame(page);
    await page.keyboard.down('p');
    await nextFrame(page);
    await page.keyboard.down('Space');
    expect(await phase(page)).toBe('paused');
    await page.keyboard.up('p');
    await page.keyboard.up('Space');
    await page.keyboard.press('p');
    const over = await runUntil(page, isOver);
    best = Math.max(best, Math.floor(over.metres));
    await page.clock.runFor(600);
    await page.keyboard.down('Space');
    await nextFrame(page);
    await page.keyboard.down('Space');
    await nextFrame(page);
    expect(await state(page)).toMatchObject({ phase: 'ready', metres: 0, strikes: 0, best });
    await page.keyboard.up('Space');
  }
  expect(problems).toEqual([]);
});

test('the best score survives a reload', async ({ page }) => {
  await open(page);
  await tap(page);
  const { best } = await runUntil(page, isOver);
  expect(best).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
  expect((await state(page)).best).toBe(best);
});

test('the game plays on and keeps the best score when storage refuses', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refused', 'SecurityError');
      },
    }),
  );
  await open(page);
  await tap(page);
  const { best } = await runUntil(page, isOver);
  expect(best).toBeGreaterThan(0);
  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best });
  expect(problems).toEqual([]);
});

test('turning the phone in a round keeps the game whole, in the middle and on its way', async ({
  page,
}) => {
  await open(page);
  const setFingers = await fingers(page);
  const thumb = { x: 180, y: 300, id: 0 };
  await setFingers('touchStart', [thumb]);
  await nextFrame(page);
  const { x } = await state(page);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await setFingers('touchMove', [{ ...thumb, x: 400 }]);
  await page.clock.runFor(192);
  await expectAllOnScreen(page);
  const turned = await state(page);
  expect(turned).toMatchObject({ phase: 'playing', x });
  expect(middleOf(turned.slope)).toBeCloseTo(0.5);
  const canvas = await canvasOnScreen(page);
  expect(Math.abs(middleOf(canvas) - PHONE.height / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs((canvas.top + canvas.bottom - PHONE.width) / 2)).toBeLessThanOrEqual(1);
  for (const wide of [
    { width: 844, height: 390 },
    { width: 1920, height: 800 },
  ]) {
    await page.setViewportSize(wide);
    await page.clock.runFor(1000);
    await expectAllOnScreen(page);
    const { wood } = await state(page);
    expect(wood.left).toBeLessThanOrEqual(0);
    expect(wood.right).toBeGreaterThanOrEqual(1);
  }
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  expect(await phase(page)).toBe('playing');
});

for (const letters of ['usual', 'wide']) {
  test(`no words touch each other or the board in ${letters} letters`, async ({ page }) => {
    if (letters === 'wide') await writeInWideLetters(page);
    await open(page);
    const width = (await widthOfLetters(page, 'system-ui')) / (await widthOfLetters(page, 'Arial'));
    if (letters === 'wide') expect(width).toBeGreaterThan(1.05);
    await expectNoneTouches(page);
    await tap(page);
    await expectNoneTouches(page);
    await page.keyboard.press('p');
    await expectNoneTouches(page);
    await page.keyboard.press('p');
    await runUntil(page, isOver);
    await expectNoneTouches(page);
  });
}
