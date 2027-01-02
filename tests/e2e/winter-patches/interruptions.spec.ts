import { expect, test, type Page } from '@playwright/test';
import { watchForProblems, widthOfLetters, writeInWideLetters } from '../support';
import {
  careful,
  careless,
  createFinger,
  dragTo,
  expectOnScreen,
  fingerFor,
  isClear,
  layAt,
  middleOf,
  nextFrame,
  open,
  PAUSE_BUTTON,
  phase,
  PHONE,
  playToTheEnd,
  playUntil,
  press,
  shownIn,
  state,
  tap,
  tapAt,
  type Point,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const MOVE = { offer: 0, at: { x: 2, y: 2 } } as const;
const isOver = ({ phase }: { phase: string }) => phase === 'over';

async function createHand(page: Page) {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: (Point & { id: number })[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

const PAUSES = [
  { name: 'P', pause: (page: Page) => page.keyboard.press('p') },
  { name: 'hiding the tab', pause: (page: Page) => setHidden(page, true) },
];

for (const { name, pause } of PAUSES) {
  test(`${name} during a drag puts the piece back and changes nothing else`, async ({ page }) => {
    const problems = watchForProblems(page);
    await open(page);
    await tap(page);
    const finger = await createFinger(page);
    const before = await layAt(page, finger, { offer: 1, at: { x: 0, y: 0 } });
    const dragged = await dragTo(page, finger, MOVE);
    expect(dragged.marks).not.toBeNull();
    await pause(page);
    const paused = await state(page);
    expect(paused).toMatchObject({ phase: 'paused', held: null, marks: null });
    expect(paused.offers).toEqual(before.offers);
    await page.clock.runFor(2000);
    await setHidden(page, false);
    await page.clock.runFor(1000);
    expect(await state(page)).toMatchObject({ phase: 'paused', table: before.table });

    await press(page, 'p');
    await finger.move(fingerFor(before, { offer: 0, at: { x: 3, y: 3 } }));
    expect(await state(page)).toMatchObject({ phase: 'playing', held: null });
    await finger.lift();
    await nextFrame(page);
    expect((await state(page)).table).toEqual(before.table);
    expect((await layAt(page, finger, MOVE)).table.laid).toBe(2);
    expect(problems).toEqual([]);
  });
}

test('only the first finger drags, and another one may pause', async ({ page }) => {
  await open(page);
  await tap(page);
  const hand = await createHand(page);
  const now = await state(page);
  const first = { ...middleOf(now.offers[0]!), id: 0 };
  const over = { ...fingerFor(now, MOVE), id: 0 };
  const second = { ...middleOf(now.offers[1]!), id: 1 };
  await hand('touchStart', first);
  await hand('touchMove', over);
  const dragged = await state(page);
  expect(dragged).toMatchObject({ held: 0, table: now.table });
  await hand('touchStart', over, second);
  await hand('touchMove', over, { ...second, y: 300 });
  await nextFrame(page);
  expect(await state(page)).toEqual(dragged);
  await hand('touchEnd', { ...second, y: 300 });
  await nextFrame(page);
  expect(await state(page)).toEqual(dragged);
  await hand('touchStart', over, { ...PAUSE_BUTTON, id: 1 });
  expect(await state(page)).toMatchObject({ phase: 'paused', held: null, table: now.table });
});

test('two fingers in one frame act once', async ({ page }) => {
  await open(page);
  const hand = await createHand(page);
  const { width, height } = PHONE;
  const left = { x: 77, y: 540, id: 0 };
  const right = { x: width - 77, y: 540, id: 1 };
  await hand('touchStart', left, right);
  expect(await state(page)).toMatchObject({ phase: 'playing', held: null });
  await hand('touchEnd');
  await nextFrame(page);
  await hand('touchStart', { ...PAUSE_BUTTON, id: 0 }, { ...right, y: height / 2 });
  expect(await phase(page)).toBe('paused');
  await hand('touchEnd');
  await nextFrame(page);
  await hand('touchStart', left, right);
  expect(await state(page)).toMatchObject({ phase: 'playing', held: null });
});

test('a tap and a key in one frame act once', async ({ page }) => {
  await open(page);
  const tapNow = ({ x, y }: Point) => page.touchscreen.tap(x, y);
  const middle = { x: PHONE.width / 2, y: 320 };
  await tapNow(middle);
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: null });
  await tapNow(PAUSE_BUTTON);
  await press(page, 'p');
  expect(await phase(page)).toBe('paused');
  await press(page, 'Space', 'p');
  expect(await phase(page)).toBe('playing');
  await page.keyboard.press('p');
  await tapAt(page, middle);
  expect(await phase(page)).toBe('paused');
});

test('after three rounds a held key starts nothing and a piece is laid once', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await createFinger(page);
  for (let round = 0; round < 3; round++) {
    await tap(page);
    await playUntil(page, finger, careless, isOver);
    await page.clock.runFor(600);
    await page.keyboard.down('Space');
    await nextFrame(page);
    await page.keyboard.down('Space');
    await nextFrame(page);
    expect(await phase(page)).toBe('ready');
    await page.keyboard.up('Space');
  }
  await tap(page);
  await page.keyboard.down('p');
  await nextFrame(page);
  await page.keyboard.down('p');
  await nextFrame(page);
  expect(await phase(page)).toBe('paused');
  await page.keyboard.up('p');
  await tap(page);
  expect((await layAt(page, finger, MOVE)).table.laid).toBe(1);
  await press(page, '1');
  const { x, y } = (await state(page)).chosen!.at;
  await press(page, 'ArrowLeft');
  expect((await state(page)).chosen!.at).toEqual({ x: x - 1, y });
  expect(problems).toEqual([]);
});

test('the best score survives a reload', async ({ page }) => {
  await open(page);
  await tap(page);
  const { best } = await playUntil(page, await createFinger(page), careless, isOver);
  expect(best).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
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
  await tap(page);
  const { best } = await playUntil(page, await createFinger(page), careless, isOver);
  expect(best).toBeGreaterThan(0);
  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best });
  expect(problems).toEqual([]);
});

test('turning the phone keeps the round whole, centred and in play', async ({ page }) => {
  await open(page);
  await tap(page);
  await press(page, '1');
  const before = await state(page);
  const finger = await createFinger(page);
  const turned = { width: PHONE.height, height: PHONE.width };

  for (const screen of [turned, PHONE]) {
    await page.setViewportSize(screen);
    await page.clock.runFor(1000);
    const canvas = (await page.locator('canvas').boundingBox())!;
    expect(Math.min(canvas.x, canvas.y)).toBeGreaterThanOrEqual(0);
    expect(canvas.x + canvas.width).toBeLessThanOrEqual(screen.width);
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(screen.height);
    expect(Math.abs(canvas.x + canvas.width / 2 - screen.width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(canvas.y + canvas.height / 2 - screen.height / 2)).toBeLessThanOrEqual(1);

    const now = await state(page);
    expect(now).toMatchObject({ phase: 'playing', table: before.table });
    expectOnScreen(shownIn(now));
    const row = now.squares[0]!;
    expect((row[0]!.left + row[6]!.right) / 2).toBeCloseTo(0.5);
    const { left, right, top, bottom } = now.offers[2]!;
    await finger.down({
      x: canvas.x + ((left + right) / 2) * canvas.width,
      y: canvas.y + ((top + bottom) / 2) * canvas.height,
    });
    expect((await state(page)).held).toBe(2);
    await finger.lift();
    await nextFrame(page);
  }
  expect((await layAt(page, finger, MOVE)).table.laid).toBe(1);
});

for (const letters of ['usual', 'wide']) {
  test(`no words lie over others, the board or their plate's edge in ${letters} letters`, async ({
    page,
  }) => {
    if (letters === 'wide') await writeInWideLetters(page);
    await open(page);
    if (letters === 'wide')
      expect(await widthOfLetters(page, 'system-ui')).toBeGreaterThan(
        (await widthOfLetters(page, 'Arial')) * 1.05,
      );
    const expectWordsClear = async () => {
      const now = await state(page);
      expectOnScreen(shownIn(now));
      const board = now.phase === 'paused' ? [] : now.squares.flat();
      now.texts.forEach((one, nth) => {
        for (const other of [...now.texts.slice(nth + 1), ...board])
          expect(isClear(one, other), one.text).toBe(true);
      });
      return now;
    };
    await expectWordsClear();
    await tap(page);
    const finger = await createFinger(page);
    await playUntil(page, finger, careful, ({ table }) => table.score > 0);
    await expectWordsClear();
    await press(page, 'p');
    const { texts, plate } = await expectWordsClear();
    const words = texts.find(({ text }) => text.startsWith('Paused'))!;
    expect(words.left).toBeGreaterThan(plate!.left);
    expect(words.right).toBeLessThan(plate!.right);
    expect(words.top).toBeGreaterThan(plate!.top);
    expect(words.bottom).toBeLessThan(plate!.bottom);
    await press(page, 'p');
    await playToTheEnd(page, finger, careless);
    expect((await expectWordsClear()).texts).toHaveLength(1);
  });
}
