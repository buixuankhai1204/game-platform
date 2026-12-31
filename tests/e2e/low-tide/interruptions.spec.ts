import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  beachOf,
  expectAllOnScreen,
  loseRound,
  middleOf,
  nextFrame,
  open,
  phase,
  PHONE,
  pickFirst,
  press,
  state,
  tap,
  uncovered,
  untilCalm,
  untilFilled,
  unwanted,
  wanted,
  words,
} from './playing';

const PAUSE_MARK = { x: 340, y: 35 };

test.use({ viewport: PHONE, hasTouch: true });

async function start(page: Page) {
  await open(page);
  await tap(page);
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  type Finger = { x: number; y: number; id: number };
  return async (type: 'touchStart' | 'touchEnd', touchPoints: Finger[]) => {
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    await nextFrame(page);
  };
}

async function twoFreeThings(page: Page) {
  const [first, second] = uncovered(await state(page));
  return [middleOf(first!), middleOf(second!)] as const;
}

const PAUSES = [
  {
    name: 'P',
    pause: (page: Page) => page.keyboard.press('p'),
    goOn: (page: Page) => press(page, 'p'),
  },
  {
    name: 'the pause mark',
    pause: (page: Page) => page.touchscreen.tap(PAUSE_MARK.x, PAUSE_MARK.y),
    goOn: tap,
  },
  {
    name: 'a hidden tab',
    pause: async (page: Page) => {
      await setHidden(page, true);
      await page.clock.runFor(1000);
      await setHidden(page, false);
    },
    goOn: (page: Page) => press(page, 'Space'),
  },
];

for (const { name, pause, goOn } of PAUSES) {
  test(`${name} stops a wave until the player goes on`, async ({ page }) => {
    const problems = watchForProblems(page);
    await start(page);
    while ((await state(page)).waveMs === 0) await pickFirst(page, wanted, unwanted);
    const before = await state(page);
    await pause(page);
    await page.clock.runFor(1000);
    const paused = await state(page);
    expect(paused).toMatchObject({ phase: 'paused', waveMs: before.waveMs });
    expect(beachOf(paused)).toEqual(beachOf(before));
    expect(await words(page)).toContain('Paused\n\nTap or press Space to go on');

    await goOn(page);
    const after = await state(page);
    expect(after).toMatchObject({ phase: 'playing', marked: null });
    expect(after.waveMs).toBeGreaterThan(0);
    await untilCalm(page);
    expect(beachOf(await state(page))).toEqual(beachOf(before));
    expect(problems).toEqual([]);
  });
}

test('after three rounds one tap picks once, and a held Space only leads to the ready screen', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await start(page);
  for (let round = 0; round < 3; round++) {
    await loseRound(page);
    await page.clock.runFor(600);
    await page.keyboard.down('Space');
    await nextFrame(page);
    await page.keyboard.down('Space');
    await nextFrame(page);
    expect(await phase(page)).toBe('ready');
    await page.keyboard.up('Space');
    await tap(page);
  }
  await pickFirst(page, wanted, unwanted);
  expect(await state(page)).toMatchObject({ phase: 'playing', picksLeft: 6 });
  expect(problems).toEqual([]);
});

test('a held Space starts, shows the mark or picks once', async ({ page }) => {
  await open(page);
  const hold = async () => {
    for (let repeat = 0; repeat < 3; repeat++) {
      await page.keyboard.down('Space');
      await nextFrame(page);
    }
    await page.keyboard.up('Space');
    return state(page);
  };
  expect(await hold()).toMatchObject({ phase: 'playing', marked: null });
  const shown = await hold();
  expect(shown.marked).not.toBeNull();
  expect(shown.picksLeft).toBe(7);
  expect((await hold()).picksLeft).toBe(6);
});

test('a tap and Space in one frame act once', async ({ page }) => {
  await open(page);
  await page.touchscreen.tap(PHONE.width / 2, 320);
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', marked: null });

  await press(page, 'Space');
  const now = await state(page);
  const other = middleOf(uncovered(now).find(({ id }) => id !== now.marked!.id)!);
  await page.keyboard.press('Space');
  await page.touchscreen.tap(other.x, other.y);
  await nextFrame(page);
  expect((await state(page)).picksLeft).toBe(6);
});

test('two fingers in one frame act once', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await setFingers('touchStart', [
    { x: 80, y: 320, id: 0 },
    { x: 300, y: 320, id: 1 },
  ]);
  expect(await state(page)).toMatchObject({ phase: 'playing', picksLeft: 7 });
  await setFingers('touchEnd', []);
  const [first, second] = await twoFreeThings(page);
  await setFingers('touchStart', [
    { ...first, id: 0 },
    { ...second, id: 1 },
  ]);
  expect((await state(page)).picksLeft).toBe(6);
  await setFingers('touchEnd', []);
  const [free] = await twoFreeThings(page);
  await setFingers('touchStart', [
    { ...PAUSE_MARK, id: 0 },
    { ...free, id: 1 },
  ]);
  expect(await state(page)).toMatchObject({ phase: 'paused', picksLeft: 6 });
});

test('a second finger picks and pauses while the first one rests', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  const resting = { x: 20, y: 640, id: 0 };
  await setFingers('touchStart', [resting]);
  expect(await phase(page)).toBe('playing');
  const [free] = await twoFreeThings(page);
  const second = { ...free, id: 1 };
  await setFingers('touchStart', [resting, second]);
  expect(await state(page)).toMatchObject({ phase: 'playing', picksLeft: 6 });
  await setFingers('touchEnd', [second]);
  await setFingers('touchStart', [resting, { ...PAUSE_MARK, id: 1 }]);
  expect(await state(page)).toMatchObject({ phase: 'paused', picksLeft: 6 });
  expect(problems).toEqual([]);
});

test('the best score survives a reload', async ({ page }) => {
  await start(page);
  await untilFilled(page, 1);
  await loseRound(page);
  const { best } = await state(page);
  expect(best).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
  expect(await state(page)).toMatchObject({ best });
  expect(await words(page)).toContain(`Best ${best}`);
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
  await untilFilled(page, 1);
  await loseRound(page);
  const { best } = await state(page);
  expect(best).toBeGreaterThan(0);
  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best });
  expect(problems).toEqual([]);
});

test('turning the phone in a round keeps the game whole, in the middle and playable', async ({
  page,
}) => {
  await start(page);
  const before = await state(page);
  const sideways = { width: PHONE.height, height: PHONE.width };
  for (const screen of [sideways, PHONE]) {
    await page.setViewportSize(screen);
    await page.clock.runFor(1000);
    await expectAllOnScreen(page);
    const turned = await state(page);
    expect(turned.phase).toBe('playing');
    expect(middleOf(turned.jars[1]!, screen).x).toBeCloseTo(screen.width / 2, 0);
    const picks = turned.picksLeft;
    await pickFirst(page, wanted, unwanted);
    expect((await state(page)).picksLeft).toBe(picks - 1);
  }
  expect((await state(page)).picksLeft).toBe(before.picksLeft - 2);
});
