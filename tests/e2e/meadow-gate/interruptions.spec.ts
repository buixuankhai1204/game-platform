import { expect, test, type Page } from '@playwright/test';
import { watchForProblems, widthOfLetters, writeInWideLetters } from '../support';
import {
  begin,
  BOARDS,
  BOARDS_Y,
  easiest,
  expectAllOnScreen,
  expectWordsApart,
  isWithin,
  open,
  PAUSE_BUTTON,
  PHONE,
  playToEnd,
  pressKey,
  sendUntil,
  state,
  tapAt,
  tapBoard,
  thirstiest,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const ids = async (page: Page) => (await state(page)).offers.map(({ id }) => id);

async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  type Finger = { x: number; y: number; id: number };
  return (type: 'touchStart' | 'touchEnd', touchPoints: Finger[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

const WAYS = [
  {
    name: 'P',
    pause: (page: Page) => page.keyboard.press('p'),
    goOn: (page: Page) => page.keyboard.press('p'),
  },
  {
    name: 'the pause mark',
    pause: (page: Page) => page.touchscreen.tap(PAUSE_BUTTON.x, PAUSE_BUTTON.y),
    goOn: (page: Page) => page.touchscreen.tap(BOARDS[1], BOARDS_Y),
  },
  {
    name: 'hiding the tab',
    pause: async (page: Page) => {
      await setHidden(page, true);
      await page.clock.runFor(1000);
      await setHidden(page, false);
    },
    goOn: (page: Page) => page.keyboard.press('Space'),
  },
];

for (const { name, pause, goOn } of WAYS) {
  test(`${name} stops a flight, which goes on from there`, async ({ page }) => {
    const problems = watchForProblems(page);
    await open(page);
    await begin(page);
    await tapBoard(page, easiest(await state(page)));
    await page.clock.runFor(50);
    const { bees, flowers, offers, home, beatMs } = await state(page);
    expect(bees).toHaveLength(1);
    await pause(page);
    const stopped = { bees, flowers, offers, home, beatMs, isShowing: true };
    expect(await state(page)).toMatchObject({ phase: 'paused', ...stopped });
    await page.clock.runFor(1000);
    expect(await state(page)).toMatchObject({ phase: 'paused', ...stopped });

    await goOn(page);
    expect(await state(page)).toMatchObject({ phase: 'playing', ...stopped });
    await page.clock.runFor(32);
    const moving = await state(page);
    expect(moving).toMatchObject({ isShowing: true, offers });
    expect(moving.bees).not.toEqual(bees);
    expect(moving.flowers.length).toBeGreaterThanOrEqual(flowers.length - 1);
    await page.clock.runFor(700);
    expect(await state(page)).toMatchObject({ phase: 'playing', isShowing: false, offers });
    expect(problems).toEqual([]);
  });
}

test('a second finger sends a bee and pauses while the first one rests', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  const resting = { x: 80, y: 300, id: 0 };
  const second = { x: BOARDS[0], y: BOARDS_Y, id: 1 };
  await setFingers('touchStart', [resting]);
  await page.clock.runFor(300);
  expect((await state(page)).phase).toBe('playing');
  await setFingers('touchStart', [resting, second]);
  expect(await ids(page)).toEqual([3, 1, 2]);
  await setFingers('touchEnd', [second]);
  await page.clock.runFor(48);
  await setFingers('touchStart', [resting, { ...PAUSE_BUTTON, id: 1 }]);
  expect((await state(page)).phase).toBe('paused');
  expect(problems).toEqual([]);
});

test('two fingers in one frame act once', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  const left = { x: BOARDS[0], y: BOARDS_Y, id: 0 };
  const right = { x: BOARDS[2], y: BOARDS_Y, id: 1 };
  await setFingers('touchStart', [left, right]);
  expect((await state(page)).phase).toBe('playing');
  await setFingers('touchEnd', []);
  await page.clock.runFor(300);
  expect(await ids(page)).toEqual([0, 1, 2]);
  await setFingers('touchStart', [left, right]);
  const sent = await ids(page);
  expect(sent.filter((id) => id === 3)).toHaveLength(1);
  expect(sent).not.toContain(4);
  await setFingers('touchEnd', []);
  await page.clock.runFor(300);
  await setFingers('touchStart', [{ ...PAUSE_BUTTON, id: 0 }, right]);
  expect((await state(page)).phase).toBe('paused');
  expect(await ids(page)).toEqual(sent);
});

test('three rounds in a row, and a held key starts none', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  for (let round = 0; round < 3; round++) {
    await begin(page);
    expect(await ids(page)).toEqual([0, 1, 2]);
    await playToEnd(page);
    await page.clock.runFor(500);
    await page.keyboard.down('Space');
    await page.clock.runFor(48);
    await page.keyboard.down('Space');
    await page.clock.runFor(48);
    expect((await state(page)).phase).toBe('ready');
    await page.keyboard.up('Space');
  }
  await begin(page);
  await tapBoard(page, 0);
  expect(await ids(page)).toEqual([3, 1, 2]);
  expect(problems).toEqual([]);
});

test('the best score survives a reload', async ({ page }) => {
  await open(page);
  await begin(page);
  const { home } = await playToEnd(page);
  expect(home).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  expect((await state(page)).best).toBe(home);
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
  await begin(page);
  const { home } = await playToEnd(page);
  expect(home).toBeGreaterThan(0);
  await page.clock.runFor(500);
  await tapBoard(page, 1);
  await page.clock.runFor(48);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: home });
  expect(problems).toEqual([]);
});

test('turning the phone in a flight keeps the game whole, centred and playable', async ({
  page,
}) => {
  await open(page);
  await begin(page);
  await tapBoard(page, 1);
  const turned = { width: PHONE.height, height: PHONE.width };
  for (const screen of [turned, PHONE]) {
    await page.setViewportSize(screen);
    await page.clock.runFor(50);
    expect((await state(page)).isShowing).toBe(true);
    await expectAllOnScreen(page);
    await page.clock.runFor(1000);
    await expectAllOnScreen(page);
    const canvas = (await page.locator('canvas').boundingBox())!;
    expect(isWithin(boxOf(canvas), boxOf({ x: 0, y: 0, ...screen }))).toBe(true);
    const { ground, phase, offers } = await state(page);
    expect((ground[0]!.left + ground[0]!.right) / 2).toBeCloseTo(0.5);
    expect(phase).toBe('playing');
    const { left, right, top, bottom } = offers[0]!;
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    await tapAt(page, middle.x * screen.width, middle.y * screen.height);
    expect((await state(page)).offers[0]!.id).toBeGreaterThan(offers[0]!.id);
  }
});

const boxOf = ({
  x,
  y,
  width,
  height,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
}) => ({
  left: x,
  right: x + width,
  top: y,
  bottom: y + height,
});

for (const letters of ['usual', 'wide']) {
  test(`words keep clear of each other and of the board in ${letters} letters`, async ({
    page,
  }) => {
    if (letters === 'wide') await writeInWideLetters(page);
    await open(page);
    if (letters === 'wide') {
      expect(await widthOfLetters(page, 'system-ui')).toBeGreaterThan(
        (await widthOfLetters(page, 'Arial')) * 1.05,
      );
    }
    await expectWordsApart(page);
    await begin(page);
    await expectWordsApart(page);
    await pressKey(page, 'p');
    await expectWordsApart(page);
    const { texts, plate } = await state(page);
    const paused = texts.find(({ text }) => text.startsWith('Paused'))!;
    expect(isWithin(paused, plate!)).toBe(true);
    await pressKey(page, 'p');
    const isTight = ({ next }: State) => next.some(({ hasRoom }) => !hasRoom);
    const tight = await sendUntil(page, isTight, thirstiest);
    await expectWordsApart(page);
    const aboutRow = tight.texts.find(({ text }) => text.includes('hollow'))!;
    expect(aboutRow.bottom).toBeLessThanOrEqual(tight.offering[0]!.top);
    await playToEnd(page);
    await expectWordsApart(page);
  });
}
