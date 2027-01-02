import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems } from '../support';
import {
  expectAllOnScreen,
  middleOf,
  nextFrame,
  open,
  PHONE,
  putFingerDown,
  runUntil,
  skipDrawing,
  state,
  tap,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const SIDEWAYS = { width: PHONE.height, height: PHONE.width };
type Finger = Awaited<ReturnType<typeof putFingerDown>>;

async function look(page: Page, name: string) {
  await expectAllOnScreen(page);
  await evidence(page, name);
}

async function dodge(page: Page, finger: Finger) {
  const { waysOut, strikes } = await runUntil(page, ({ leftMs }) => leftMs !== null);
  await finger.dragBallTo(waysOut[0]!);
  return strikes;
}

async function dodgeUntil(page: Page, finger: Finger, share: number) {
  for (;;) {
    const strikes = await dodge(page, finger);
    if ((await state(page)).sun >= share) return;
    await page.clock.runFor((await state(page)).leftMs! - 48);
    await runUntil(page, (now) => now.strikes > strikes);
  }
}

test('every state of a round is reached without a problem and keeps its words on screen', async ({
  page,
}) => {
  test.slow(!!process.env.EVIDENCE_DIR, 'really draws');
  const problems = watchForProblems(page);
  await open(page);
  expect((await state(page)).picture).not.toBeNull();
  await look(page, 'before-noon-ready');
  const finger = await putFingerDown(page);
  await nextFrame(page);
  expect((await state(page)).picture).toBeNull();
  await runUntil(page, ({ leftMs }) => leftMs !== null && leftMs < 800);
  await look(page, 'before-noon-announced');
  await runUntil(page, ({ striking }) => striking.length > 0);
  await nextFrame(page);
  await look(page, 'before-noon-strike');
  await runUntil(page, ({ patch }) => patch !== null && patch.bottom > 0.55);
  const { patch, x } = await state(page);
  await finger.dragBallTo(x);
  await look(page, 'before-noon-patch');
  await finger.dragBallTo(middleOf(patch!) * 750);
  await runUntil(page, ({ clumps }) => clumps > 0);
  await page.clock.runFor(150);
  await evidence(page, 'before-noon-gathering');
  await skipDrawing(page, true);
  await dodgeUntil(page, finger, 1);
  await runUntil(page, ({ announced }) => announced.length > 1);
  await page.clock.runFor(400);
  await skipDrawing(page, false);
  await nextFrame(page);
  await look(page, 'before-noon-noon');
  await page.keyboard.press('p');
  await nextFrame(page);
  await look(page, 'before-noon-paused');
  await page.setViewportSize(SIDEWAYS);
  await page.clock.runFor(1000);
  await page.keyboard.press('Space');
  await nextFrame(page);
  expect((await state(page)).phase).toBe('playing');
  await look(page, 'before-noon-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await skipDrawing(page, true);
  await runUntil(page, ({ phase }) => phase === 'over');
  await skipDrawing(page, false);
  await page.clock.runFor(900);
  await look(page, 'before-noon-over');
  expect(problems).toEqual([]);
});

test('steam, gathered snow and the puddle move with the time and stand still while paused', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await skipDrawing(page, true);
  const finger = await putFingerDown(page);
  const { steam } = await runUntil(page, ({ strikes }) => strikes === 1);
  expect(steam).toBeGreaterThan(5);
  await page.keyboard.press('p');
  await page.clock.runFor(2000);
  expect(await state(page)).toMatchObject({ steam, phase: 'paused' });
  await page.keyboard.press('p');
  await page.clock.runFor(750);
  expect((await state(page)).steam).toBe(0);

  await finger.lift();
  const thumb = await putFingerDown(page);
  const { patch } = await runUntil(page, (now) => now.strikes === 2 && now.patch !== null);
  await thumb.dragBallTo(middleOf(patch!) * 750);
  const { clumps } = await runUntil(page, (now) => now.clumps > 0);
  expect(clumps).toBeGreaterThan(10);
  await page.clock.runFor(600);
  expect((await state(page)).clumps).toBe(0);

  const over = await runUntil(page, ({ phase }) => phase === 'over');
  expect(over.striking).toEqual([]);
  expect(over.puddle).toBeLessThan(0.1);
  await page.clock.runFor(400);
  const { puddle } = await state(page);
  expect(puddle).toBeGreaterThan(over.puddle);
  await page.clock.runFor(600);
  expect((await state(page)).puddle).toBe(1);
  await thumb.lift();
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', puddle: 0, steam: 0, clumps: 0 });
  expect((await state(page)).picture).not.toBeNull();
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', picture: null, snowLeft: 1 });
  expect(problems).toEqual([]);
});
