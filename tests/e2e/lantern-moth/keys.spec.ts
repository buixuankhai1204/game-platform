import { expect, test, type Page } from '@playwright/test';
import { turn } from '../../../src/logic/lantern-moth/lantern';
import { watchForProblems } from '../support';
import {
  awaitLantern,
  expectAllOnScreen,
  frame,
  freeMothByKeys,
  open,
  phase,
  PHONE,
  press,
  state,
} from './support';

test.use({ viewport: PHONE });

async function hold(page: Page, key: string) {
  await page.keyboard.down(key);
  await page.keyboard.down(key);
}

test('a round is played, paused, ended and started again by keyboard', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  for (const best of [2, 2]) {
    await press(page);
    await frame(page);
    expect(await state(page)).toMatchObject({ phase: 'playing', score: 0 });
    for (let moth = 1; moth <= 2; moth++) {
      await freeMothByKeys(page);
      await awaitLantern(page);
    }

    await page.keyboard.press('p');
    const paused = await state(page);
    await expectAllOnScreen(page);
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
      await page.keyboard.press(key);
    await page.clock.runFor(1000);
    expect(await state(page)).toEqual({ ...paused, phase: 'paused' });
    await press(page);
    expect(await phase(page)).toBe('playing');

    await page.clock.runFor((await state(page)).candleMs + 100);
    expect(await state(page)).toMatchObject({ phase: 'over', score: 2, best });
    await press(page);
    await frame(page);
    expect(await phase(page)).toBe('over');
    await page.clock.runFor(600);
    await press(page);
    await frame(page);
    expect(await state(page)).toMatchObject({ phase: 'ready', score: 0, best });
  }
  expect(problems).toEqual([]);
});

test('up and down choose a ring, left and right turn it', async ({ page }) => {
  await open(page);
  await press(page);
  const { lantern } = await state(page);
  const chosenAfter = async (key: string) => {
    await page.keyboard.press(key);
    return (await state(page)).chosen;
  };
  expect((await state(page)).chosen).toBe(1);
  expect(await chosenAfter('ArrowUp')).toBe(1);
  expect(await chosenAfter('ArrowDown')).toBe(0);
  expect(await chosenAfter('ArrowDown')).toBe(0);
  expect((await state(page)).lantern).toEqual(lantern);

  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect((await state(page)).lantern).toEqual(turn(lantern, 0, -2));
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).lantern).toEqual(turn(lantern, 0, -1));
  expect(await chosenAfter('ArrowUp')).toBe(1);
});

test('a held key turns on by elapsed time until it is let go', async ({ page }) => {
  await open(page);
  await press(page);
  await frame(page);
  const { lantern } = await state(page);
  await hold(page, 'ArrowRight');
  const turnedBy = async (notches: number) =>
    expect(await state(page)).toMatchObject({ flightMs: 0, lantern: turn(lantern, 1, notches) });
  await turnedBy(1);
  await page.clock.runFor(200);
  await turnedBy(1);
  await page.clock.runFor(100);
  await turnedBy(2);
  await page.clock.runFor(200);
  await turnedBy(4);
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(500);
  await turnedBy(4);
});

test('of two held keys the later one turns, also when the earlier one is let go', async ({
  page,
}) => {
  await open(page);
  await press(page);
  await frame(page);
  const { lantern } = await state(page);
  for (let notch = 0; notch < 3; notch++) await page.keyboard.press('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(300);
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 4));
});

test('the key still held takes over from the later one after a fresh wait', async ({ page }) => {
  await open(page);
  await press(page);
  await frame(page);
  const { lantern } = await state(page);
  const turnedBy = async (notches: number) =>
    expect(await state(page)).toMatchObject({ flightMs: 0, lantern: turn(lantern, 1, notches) });
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('ArrowRight');
  await turnedBy(0);
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(500);
  await turnedBy(0);

  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(200);
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(200);
  await turnedBy(0);
  await page.clock.runFor(100);
  await turnedBy(1);
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(500);
  await turnedBy(1);
});
