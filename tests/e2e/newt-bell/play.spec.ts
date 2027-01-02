import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  levelling,
  middleOf,
  nextFrame,
  open,
  PHONE,
  putFingerDown,
  runUntil,
  state,
  tap,
  words,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('a round is pressed, tipped, let go, lost and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await putFingerDown(page, 120);
  await page.clock.runFor(500);
  const held = await state(page);
  expect(held).toMatchObject({ phase: 'playing', isPressed: true, press: 0, gulping: false });
  expect(held.depth).toBeGreaterThan(0.5);
  for (const side of [1, -1]) {
    await finger.pressAt(side / 2);
    await page.clock.runFor(200);
    expect((await state(page)).press).toBeCloseTo(side / 2);
  }

  const leaning = await runUntil(page, ({ lean }) => lean < -12);
  await page.clock.runFor(300);
  const glided = await state(page);
  expect(glided.x).toBeLessThan(leaning.x);
  expect(middleOf(glided.newt)).toBeLessThan(middleOf(leaning.newt));
  expect(glided.air).toBeLessThan(leaning.air);
  expect(glided.leaking).toBeGreaterThan(0);
  expect(glided.texts.map(({ text }) => text)).toContain(`${Math.floor(glided.depth)} m`);

  await runUntil(page, ({ depth }) => depth > 5);
  const deepest = await state(page);
  await finger.lift();
  const released = await state(page);
  expect(released).toMatchObject({ isPressed: false, gulping: true });
  expect(released.air).toBeCloseTo(deepest.air - 0.08);
  await page.clock.runFor(900);
  const risen = await state(page);
  expect(risen.gulping).toBe(false);
  expect(risen.depth).toBeLessThan(deepest.depth);
  expect(Math.abs(risen.lean)).toBeLessThan(Math.abs(deepest.lean) / 2);

  const last = await putFingerDown(page);
  await last.pressAt(1);
  const over = await runUntil(page, ({ phase }) => phase === 'over');
  expect(over).toMatchObject({ air: 0, isPressed: false, best: over.score });
  expect(over.score).toBeGreaterThanOrEqual(Math.floor(deepest.depth));
  await last.lift();
  await tap(page);
  expect((await state(page)).phase).toBe('over');
  expect(await words(page)).toContain(`${over.score} m\nNo air left\nBest ${over.score} m`);
  await page.clock.runFor(600);
  expect((await state(page)).bell).toBeNull();

  await tap(page);
  const fresh = { depth: 0, air: 1, x: 375, score: 0, best: over.score, gulping: false };
  expect(await state(page)).toMatchObject({ phase: 'ready', isPressed: false, ...fresh });
  await putFingerDown(page);
  await page.clock.runFor(300);
  const again = await state(page);
  expect(again).toMatchObject({ phase: 'playing', isPressed: true });
  expect(again.depth).toBeGreaterThan(0);
  expect(problems).toEqual([]);
});

test('a level bell catches a bubble, and a current shows its side before it pushes', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await putFingerDown(page);
  const level = levelling(finger);
  const rising = await runUntil(page, ({ bubbles }) => bubbles.length > 0, level);
  expect(rising.depth).toBeCloseTo(12, 0);
  let before = rising;
  const caught = await runUntil(
    page,
    ({ bubbles }) => bubbles.length === 0,
    async (now) => {
      before = now;
      await level(now);
    },
  );
  expect(before.air).toBeLessThan(0.97);
  expect(caught.air).toBeGreaterThan(before.air);

  const signed = await runUntil(page, ({ current }) => current !== null, level);
  expect(signed.depth).toBeCloseTo(24, 0);
  expect(signed.current).toMatchObject({ pushes: false });
  const isLeft = signed.current!.from === 'left';
  for (const arrow of signed.current!.arrows) expect(middleOf(arrow) < 0.5).toBe(isLeft);
  await page.clock.runFor(1200);
  expect((await state(page)).current).toMatchObject({ pushes: false });
  const pushing = await runUntil(page, ({ current }) => current?.pushes === true, level);
  await finger.pressAt(0);
  await page.clock.runFor(900);
  const pushed = (await state(page)).lean - pushing.lean;
  expect(Math.sign(pushed)).toBe(isLeft ? 1 : -1);
  expect(problems).toEqual([]);
});

test('the ready screen says how to play, and a long hold opens no menu', async ({ page }) => {
  await open(page);
  const ready = await state(page);
  expect(await words(page)).toMatch(
    /Bell for the Newt\n(.|\n)*Hold to press(.|\n)*hold Space(.|\n)*Press P(.|\n)*Best 0 m/,
  );
  for (const { left, right, top, bottom } of [...ready.texts, ready.bell!, ready.newt]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
  const opensMenu = await page
    .locator('canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    );
  expect(opensMenu).toBe(false);
  const selecting = await page.evaluate(() => getComputedStyle(document.body).userSelect);
  expect(selecting).toBe('none');
});

test('the thumb keeps its place on the rail when the phone is turned', async ({ page }) => {
  await open(page);
  const finger = await putFingerDown(page, PHONE.width / 2, 300);
  await finger.pressAt(0.5);
  await page.clock.runFor(200);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await nextFrame(page);
  await finger.pressAt(0.6);
  await page.clock.runFor(200);
  const turned = await state(page);
  expect(turned).toMatchObject({ phase: 'playing', isPressed: true });
  expect(turned.press).toBeCloseTo(0.5);
  expect(middleOf(turned.pond)).toBeCloseTo(0.5);
  expect(turned.pond.left).toBeGreaterThan(0.2);
  expect(turned.garden.left).toBeLessThan(0);
  expect(turned.garden.right).toBeGreaterThan(1);
});
