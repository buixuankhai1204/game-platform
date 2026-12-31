import { expect, test, type Page } from '@playwright/test';
import { turn } from '../../../src/logic/lantern-moth/lantern';
import { watchForProblems } from '../support';
import {
  awaitLantern,
  burnDown,
  fingers,
  frame,
  freeMothByKeys,
  open,
  PAUSE_BUTTON,
  pauseByMark,
  phase,
  PHONE,
  pointOn,
  press,
  setHidden,
  start,
  state,
  tap,
  touchRing,
} from './support';

test.use({ viewport: PHONE, hasTouch: true });

const pauseByKey = (page: Page) => page.keyboard.press('p');
const hideAndComeBack = async (page: Page) => {
  await setHidden(page, true);
  await setHidden(page, false);
};

for (const [name, interrupt] of [
  ['P', pauseByKey],
  ['the pause mark', pauseByMark],
  ['a hidden tab', hideAndComeBack],
] as const) {
  test(`${name} ends a drag and a held key`, async ({ page }) => {
    const problems = watchForProblems(page);
    await open(page);
    const setFingers = await fingers(page);
    await start(page);

    await touchRing(page, setFingers, 1);
    const { lantern } = await state(page);
    if (name === 'the pause mark') {
      const resting = await pointOn(page, 260, 0);
      await setFingers('touchStart', [resting, { ...PAUSE_BUTTON, id: 1 }]);
      await setFingers('touchEnd', [resting]);
    } else await interrupt(page);
    expect(await state(page)).toMatchObject({ phase: 'paused', held: null });
    await frame(page);
    await press(page);
    await setFingers('touchMove', [await pointOn(page, 300, 3)]);
    expect(await state(page)).toMatchObject({ phase: 'playing', held: null, lantern });
    await setFingers('touchEnd', []);
    await frame(page);

    await page.keyboard.down('ArrowRight');
    await interrupt(page);
    await page.clock.runFor(500);
    expect(await phase(page)).toBe('paused');
    await press(page);
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(500);
    expect(await state(page)).toMatchObject({ phase: 'playing', lantern: turn(lantern, 1, 1) });
    expect(problems).toEqual([]);
  });
}

test('a key held while a moth is freed turns nothing of the next lantern', async ({ page }) => {
  await open(page);
  await press(page);
  await frame(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  expect((await state(page)).score).toBe(0);
  await page.clock.runFor(400);
  expect((await state(page)).score).toBe(1);
  await awaitLantern(page);
  const { lantern } = await state(page);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ score: 1, lantern });

  await page.keyboard.up('ArrowLeft');
  await freeMothByKeys(page);
  await page.keyboard.down('ArrowLeft');
  await awaitLantern(page);
  const third = await state(page);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ score: 2, lantern: third.lantern });
});

for (const [name, leave] of [
  [
    'the window loses the keyboard',
    (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('blur'))),
  ],
  ['Command is pressed, which hides the release', (page: Page) => page.keyboard.press('Meta')],
] as const) {
  test(`a held key stops when ${name}`, async ({ page }) => {
    await open(page);
    await press(page);
    const { lantern } = await state(page);
    await page.keyboard.down('ArrowRight');
    await leave(page);
    await page.clock.runFor(1000);
    expect(await state(page)).toMatchObject({ phase: 'playing', lantern: turn(lantern, 1, 1) });
  });
}

test('a mouse turns a ring only while its first button is down', async ({ page }) => {
  await open(page);
  await press(page);
  await frame(page);
  const { lantern } = await state(page);
  const moveTo = async (notch: number) => {
    const { x, y } = await pointOn(page, 260, notch);
    await page.mouse.move(x, y);
  };
  await moveTo(0);
  await page.mouse.down({ button: 'right' });
  expect((await state(page)).held).toBeNull();
  await moveTo(1);
  expect(await state(page)).toMatchObject({ held: null, lantern });
  await page.mouse.up({ button: 'right' });

  await moveTo(0);
  await page.mouse.down();
  await moveTo(1);
  expect(await state(page)).toMatchObject({ held: 1, lantern: turn(lantern, 1, 1) });
  await page.evaluate(() =>
    window.addEventListener('mouseup', (event) => event.stopImmediatePropagation(), {
      capture: true,
      once: true,
    }),
  );
  await page.mouse.up();
  expect((await state(page)).held).toBe(1);
  await moveTo(3);
  expect(await state(page)).toMatchObject({ held: null, lantern: turn(lantern, 1, 1) });
});

test('a second finger and the arrow keys leave a drag alone', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  await touchRing(page, setFingers, 1);
  await page.clock.runFor(500);
  const first = await pointOn(page, 260, 0);
  const second = { ...(await pointOn(page, 100, 6)), id: 1 };
  const secondLater = { ...(await pointOn(page, 100, 9)), id: 1 };
  await setFingers('touchStart', [first, second]);
  await setFingers('touchMove', [first, secondLater]);
  await page.keyboard.up('ArrowRight');
  for (const key of ['ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
  expect(await state(page)).toMatchObject({ held: 1, chosen: 1, lantern });

  const firstLater = await pointOn(page, 300, 1);
  await setFingers('touchMove', [firstLater, secondLater]);
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 1));
  await setFingers('touchEnd', [second]);
  expect((await state(page)).held).toBe(1);
  await setFingers('touchStart', [firstLater, second]);
  await setFingers('touchEnd', [firstLater]);
  await setFingers('touchMove', [secondLater]);
  expect(await state(page)).toMatchObject({ held: null, lantern: turn(lantern, 1, 1) });
  expect(problems).toEqual([]);
});

test('a finger that rests beside the lantern does not keep another from turning', async ({
  page,
}) => {
  await open(page);
  const setFingers = await fingers(page);
  const resting = { x: 40, y: 620, id: 0 };
  await setFingers('touchStart', [resting]);
  expect(await phase(page)).toBe('playing');
  await frame(page);
  const { lantern } = await state(page);
  const at = async (notch: number) => ({ ...(await pointOn(page, 100, notch)), id: 1 });
  await setFingers('touchStart', [resting, await at(0)]);
  await setFingers('touchMove', [resting, await at(-1)]);
  expect(await state(page)).toMatchObject({ held: 0, lantern: turn(lantern, 0, -1) });
});

test('a tap and a key, or two fingers, in one frame act once', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  const left = { x: 40, y: 620, id: 0 };
  const right = { x: 330, y: 620, id: 1 };
  await tap(page);
  await pauseByKey(page);
  expect(await phase(page)).toBe('playing');
  await frame(page);

  await setFingers('touchStart', [{ ...PAUSE_BUTTON, id: 0 }, right]);
  await press(page);
  expect(await phase(page)).toBe('paused');
  await setFingers('touchEnd', []);
  await frame(page);

  await setFingers('touchStart', [left, { ...PAUSE_BUTTON, id: 1 }]);
  await pauseByKey(page);
  expect(await phase(page)).toBe('playing');
  await setFingers('touchEnd', []);

  await burnDown(page);
  await page.clock.runFor(600);
  await setFingers('touchStart', [left, right]);
  await press(page);
  await frame(page);
  expect(await phase(page)).toBe('ready');
});

test('a held Space acts once, also after three restarts', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const holdSpace = async (wanted: string) => {
    for (let repeat = 0; repeat < 3; repeat++) {
      await page.keyboard.down('Space');
      await frame(page);
      expect(await phase(page)).toBe(wanted);
    }
    await page.keyboard.up('Space');
  };
  for (let round = 0; round < 3; round++) {
    await holdSpace('playing');
    await pauseByKey(page);
    await frame(page);
    await holdSpace('playing');
    await burnDown(page);
    await page.clock.runFor(600);
    await holdSpace('ready');
  }
  await press(page);
  const { lantern } = await state(page);
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 1));
  expect(problems).toEqual([]);
});
