import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  expectAllOnScreen,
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

test('beams are dodged by dragging, and a ball that stands still melts until the end', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await putFingerDown(page);
  for (let strikes = 0; strikes < 3; strikes++) {
    const { waysOut } = await runUntil(page, ({ announced }) => announced.length > 0);
    await finger.dragBallTo(waysOut[0]!);
    await runUntil(page, (now) => now.strikes > strikes);
    expect(await state(page)).toMatchObject({ phase: 'playing', snowLeft: 1 });
  }
  await finger.lift();

  const melted = await runUntil(page, ({ snowLeft }) => snowLeft < 1);
  expect(melted.striking.length).toBeGreaterThan(0);
  const over = await runUntil(page, ({ phase }) => phase === 'over');
  expect(over.snowLeft).toBeLessThan(0.2);
  expect(over.best).toBe(Math.floor(over.metres));
  expect(over.best).toBeGreaterThan(20);
  await tap(page);
  expect((await state(page)).phase).toBe('over');
  await expectAllOnScreen(page);
  expect(await words(page)).toContain(`${over.best} m\nToo little snow left\nBest ${over.best} m`);

  await page.clock.runFor(600);
  await tap(page);
  const fresh = { metres: 0, snowLeft: 1, x: 375, best: over.best };
  expect(await state(page)).toMatchObject({ phase: 'ready', ...fresh });
  await tap(page);
  const again = await runUntil(page, ({ strikes }) => strikes === 1);
  expect(again.phase).toBe('playing');
  expect(again.snowLeft).toBeLessThan(1);
  expect(problems).toEqual([]);
});

test('the finger that starts moves the ball as far as itself, and lifting it stops the ball', async ({
  page,
}) => {
  await open(page);
  const finger = await putFingerDown(page, 100);
  await finger.drag(50);
  await page.clock.runFor(300);
  expect((await state(page)).x).toBeCloseTo(475);
  await finger.drag(-120);
  await nextFrame(page);
  await finger.lift();
  const { x } = await state(page);
  expect(x).toBeLessThan(475);
  expect(x).toBeGreaterThan(235);
  await page.clock.runFor(300);
  expect((await state(page)).x).toBe(x);
});

test('a patch that is rolled over gives lost snow back', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await putFingerDown(page);
  const before = await runUntil(page, ({ patch, strikes }) => patch !== null && strikes === 2);
  expect(before.snowLeft).toBeLessThan(1);
  const unitsAside = (middleOf(before.patch!) - middleOf(before.ball)) * 750;
  await finger.dragBallTo(before.x + unitsAside);
  const after = await runUntil(page, ({ patch }) => patch === null);
  expect(after.snowLeft).toBeGreaterThan(before.snowLeft);
  expect(after.strikes).toBe(2);
  expect(problems).toEqual([]);
});

test('announced beams lie where they strike, while metres and sun climb', async ({ page }) => {
  await open(page);
  await expectAllOnScreen(page);
  expect(await words(page)).toMatch(
    /Snowball\nBefore Noon\n(.|\n)*Drag(.|\n)*Space(.|\n)*Best 0 m/,
  );
  await tap(page);
  const first = await runUntil(page, ({ announced }) => announced.length > 0);
  expect(first.striking).toEqual([]);
  await expectAllOnScreen(page);
  const struck = await runUntil(page, ({ striking }) => striking.length > 0);
  expect(struck.striking).toEqual(first.announced);
  expect(struck.metres).toBeGreaterThan(first.metres);
  expect(struck.sun).toBeGreaterThan(first.sun);
  expect(struck.texts.map(({ text }) => text)).toContain(`${Math.floor(struck.metres)} m`);
});
