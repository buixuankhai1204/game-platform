import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  begin,
  BOARDS,
  BOARDS_Y,
  chosenBoard,
  easiest,
  isWithin,
  open,
  PHONE,
  playToEnd,
  pressKey,
  sendByKeys,
  sendUntil,
  state,
  tapBoard,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('a round is played to its end and started again by keys alone', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await pressKey(page, 'Space');
  await page.clock.runFor(300);
  const begun = await state(page);
  expect(begun).toMatchObject({ phase: 'playing', home: 0, bees: [] });
  expect(begun.offers.map(({ id }) => id)).toEqual([0, 1, 2]);
  expect(chosenBoard(begun)).toBe(1);

  for (const [key, board] of [
    ['ArrowLeft', 0],
    ['ArrowLeft', 0],
    ['ArrowRight', 1],
    ['ArrowRight', 2],
    ['ArrowRight', 2],
  ] as const) {
    await pressKey(page, key);
    const now = await state(page);
    expect(chosenBoard(now)).toBe(board);
    expect(isWithin(now.offers[board]!, now.chosen[0]!)).toBe(true);
  }
  await pressKey(page, 'Space');
  const sent = await state(page);
  expect(sent.offers.map(({ id }) => id)).toEqual([0, 1, 3]);
  expect(sent.bees.map(({ id }) => id)).toEqual([2]);
  expect(chosenBoard(sent)).toBe(2);
  await page.clock.runFor(750);

  const played = await sendUntil(page, ({ home }) => home >= 2, easiest, 750, sendByKeys);
  await pressKey(page, 'p');
  await pressKey(page, chosenBoard(played) === 0 ? 'ArrowRight' : 'ArrowLeft');
  await pressKey(page, 'Space');
  await page.clock.runFor(300);
  const { offers, chosen, bees } = played;
  expect(await state(page)).toMatchObject({ phase: 'playing', offers, chosen, bees });

  const { home } = await playToEnd(page, sendByKeys);
  await pressKey(page, 'Space');
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(500);
  await pressKey(page, 'Space');
  await page.clock.runFor(48);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: home });
  await pressKey(page, 'Space');
  const again = await state(page);
  expect(again).toMatchObject({ phase: 'playing', home: 0, bees: [], isShowing: false });
  expect(chosenBoard(again)).toBe(1);
  expect(problems).toEqual([]);
});

test('a tap moves the choice to the bee it sends', async ({ page }) => {
  await open(page);
  await begin(page);
  await tapBoard(page, 2);
  expect(chosenBoard(await state(page))).toBe(2);
  await tapBoard(page, 0);
  expect(chosenBoard(await state(page))).toBe(2);
});

test('a held key acts once', async ({ page }) => {
  await open(page);
  const hold = async (key: string) => {
    await page.keyboard.down(key);
    for (let repeat = 0; repeat < 3; repeat++) {
      await page.clock.runFor(300);
      await page.keyboard.down(key);
    }
    await page.keyboard.up(key);
    return state(page);
  };
  expect((await hold('Space')).offers.map(({ id }) => id)).toEqual([0, 1, 2]);
  await pressKey(page, 'ArrowRight');
  expect(chosenBoard(await hold('ArrowLeft'))).toBe(1);
  expect((await hold('Space')).offers.map(({ id }) => id)).toEqual([0, 3, 2]);
  expect((await hold('p')).phase).toBe('paused');
  expect((await hold('p')).phase).toBe('playing');
});

test('a tap and a key in one frame act once', async ({ page }) => {
  await open(page);
  await begin(page);
  const tapNow = () => page.touchscreen.tap(BOARDS[0], BOARDS_Y);
  await page.keyboard.press('p');
  await tapNow();
  expect((await state(page)).phase).toBe('paused');
  await page.clock.runFor(48);

  await page.keyboard.press('Space');
  await tapNow();
  const resumed = await state(page);
  expect(resumed).toMatchObject({ phase: 'playing', bees: [] });
  expect(resumed.offers.map(({ id }) => id)).toEqual([0, 1, 2]);
  await page.clock.runFor(48);

  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  const sent = await state(page);
  expect(sent.phase).toBe('playing');
  expect(sent.offers.map(({ id }) => id)).toEqual([3, 1, 2]);
});
