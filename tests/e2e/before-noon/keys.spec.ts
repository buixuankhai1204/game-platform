import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  expectAllOnScreen,
  nextFrame,
  open,
  PHONE,
  putFingerDown,
  runUntil,
  setHidden,
  state,
  words,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const UNITS_IN_A_MS = 1.1;

async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await nextFrame(page);
}

async function rolledIn(page: Page, ms: number) {
  const { x } = await state(page);
  await page.clock.runFor(ms);
  return (await state(page)).x - x;
}

async function rollTo(page: Page, units: number) {
  const aside = units - (await state(page)).x;
  const key = aside < 0 ? 'ArrowLeft' : 'ArrowRight';
  await page.keyboard.down(key);
  await page.clock.runFor(Math.round(Math.abs(aside) / UNITS_IN_A_MS));
  await page.keyboard.up(key);
}

test('beams are dodged, a round is played to its end and started again by keyboard', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  expect(await words(page)).toMatch(/arrow key(.|\n)*Space to start\nPress P to pause/);
  await press(page, 'Space');
  for (let strikes = 0; strikes < 3; strikes++) {
    const { waysOut } = await runUntil(page, ({ announced }) => announced.length > 0);
    await rollTo(page, waysOut[0]!);
    await runUntil(page, (now) => now.strikes > strikes);
    expect(await state(page)).toMatchObject({ phase: 'playing', snowLeft: 1 });
  }

  await press(page, 'p');
  await expectAllOnScreen(page);
  expect((await state(page)).phase).toBe('paused');
  await press(page, 'Space');
  const over = await runUntil(page, ({ phase }) => phase === 'over');
  await press(page, 'Space');
  await press(page, 'ArrowLeft');
  expect(await state(page)).toMatchObject({ phase: 'over', x: over.x });
  await page.clock.runFor(600);
  await press(page, 'Space');
  const fresh = { metres: 0, snowLeft: 1, x: 375, best: Math.floor(over.metres) };
  expect(await state(page)).toMatchObject({ phase: 'ready', ...fresh });
  await press(page, 'Space');
  expect((await state(page)).phase).toBe('playing');
  expect(problems).toEqual([]);
});

test('a held arrow key rolls the ball, and of two the one pressed last counts', async ({
  page,
}) => {
  await open(page);
  await press(page, 'Space');
  const hold = (key: string) => page.keyboard.down(key);
  const letGo = (key: string) => page.keyboard.up(key);

  await hold('ArrowLeft');
  const rolled = await rolledIn(page, 96);
  expect(rolled).toBeLessThan(-80);
  expect(rolled).toBeGreaterThan(-125);
  await hold('ArrowRight');
  await hold('ArrowLeft');
  expect(await rolledIn(page, 96)).toBeGreaterThan(80);
  await letGo('ArrowRight');
  expect(await rolledIn(page, 96)).toBeLessThan(-80);
  await letGo('ArrowLeft');
  expect(await rolledIn(page, 96)).toBe(0);
  await press(page, 'Space');
  expect(await rolledIn(page, 96)).toBe(0);

  await hold('ArrowRight');
  await page.clock.runFor(600);
  const { slope, ball, x } = await state(page);
  expect(x).toBe(645);
  expect(ball.right).toBeCloseTo(slope.right);
});

test('an arrow key held since before counts when the round starts and when it goes on', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.down('ArrowLeft');
  expect(await rolledIn(page, 96)).toBe(0);
  await page.keyboard.press('Space');
  expect(await rolledIn(page, 96)).toBeLessThan(-80);
  await page.keyboard.press('p');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowRight');
  expect(await rolledIn(page, 96)).toBe(0);
  await page.keyboard.press('p');
  expect(await rolledIn(page, 96)).toBeGreaterThan(80);
});

test('arrow keys do nothing while a finger steers, and count again when it is lifted', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.down('ArrowLeft');
  const finger = await putFingerDown(page);
  expect(await rolledIn(page, 96)).toBe(0);
  await finger.drag(50);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowLeft');
  expect(await rolledIn(page, 192)).toBeCloseTo(100);
  await finger.lift();
  expect(await rolledIn(page, 96)).toBeLessThan(-80);
});

test('a key let go while the window is out of sight does not stay held', async ({ page }) => {
  await open(page);
  await press(page, 'Space');
  await page.keyboard.down('ArrowLeft');
  expect(await rolledIn(page, 48)).toBeLessThan(0);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await rolledIn(page, 96)).toBe(0);
  await page.keyboard.up('ArrowLeft');

  await page.keyboard.down('ArrowRight');
  await setHidden(page, true);
  await setHidden(page, false);
  await page.keyboard.press('Space');
  expect(await rolledIn(page, 96)).toBe(0);
});

test('an arrow key pressed or let go together with Cmd does not stay held', async ({ page }) => {
  await open(page);
  await press(page, 'Space');
  await page.evaluate(() => {
    const loseKeyUpsLikeMacOs = (event: KeyboardEvent) => {
      if (event.metaKey && event.key !== 'Meta') event.stopImmediatePropagation();
    };
    window.addEventListener('keyup', loseKeyUpsLikeMacOs, true);
  });
  await page.keyboard.down('Meta');
  await page.keyboard.down('ArrowLeft');
  expect(await rolledIn(page, 96)).toBe(0);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Meta');
  expect(await rolledIn(page, 96)).toBe(0);

  await page.keyboard.down('ArrowLeft');
  expect(await rolledIn(page, 48)).toBeLessThan(0);
  await page.keyboard.down('Meta');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Meta');
  expect(await rolledIn(page, 96)).toBe(0);
  await page.keyboard.down('ArrowRight');
  expect(await rolledIn(page, 96)).toBeGreaterThan(80);
});
