import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  drag,
  holdOver,
  letDewDry,
  mendWeb,
  nextFrame,
  open,
  PHONE,
  putFingerDown,
  state,
  tap,
  waitForNextWeb,
  words,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('webs are mended by drags until the dew is dry, and a tap starts again', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  expect(await words(page)).toMatch(
    /Webs Before Breakfast[^]*Drag knots[^]*Tap or press Space to start\nPress P[^]*Best 0/,
  );
  await tap(page);
  const first = await state(page);
  expect(first).toMatchObject({ phase: 'playing', mended: 0, hold: null });
  expect(await words(page)).toContain(`${first.tangles.length} tangles`);

  await mendWeb(page);
  const done = await state(page);
  expect(done).toMatchObject({ mended: 1, tangles: [], hold: null });
  expect(done.dewMs).toBeGreaterThan(first.dewMs);
  expect(await words(page)).toMatch(/Webs 1\n\d+\n\+\d+ s\nMended/);
  await waitForNextWeb(page);
  await mendWeb(page);
  await waitForNextWeb(page);

  const { dewMs } = await state(page);
  await page.clock.runFor(1000);
  expect(await words(page)).toContain(`\n${Math.ceil((await state(page)).dewMs / 1000)}\n`);
  expect((await state(page)).dewMs).toBeLessThan(dewMs - 900);
  await letDewDry(page);
  expect(await state(page)).toMatchObject({ phase: 'over', mended: 2, best: 2, dewMs: 0 });
  expect(await words(page)).toMatch(/Webs 2\nThe dew has dried\nBest 2/);
  await tap(page);
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(500);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', mended: 0, best: 2, dewMs: 45_000 });
  await tap(page);
  await mendWeb(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', mended: 1, best: 2 });
  expect(problems).toEqual([]);
});

test('three rounds in a row end and start again', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  for (let round = 0; round < 3; round++) {
    await tap(page);
    expect(await state(page)).toMatchObject({ phase: 'playing', mended: 0 });
    await letDewDry(page);
    expect(await state(page)).toMatchObject({ phase: 'over', mended: 0 });
    await page.clock.runFor(600);
    await tap(page);
    expect((await state(page)).phase).toBe('ready');
  }
  expect(problems).toEqual([]);
});

test('a tap moves no knot, and a drag from beside one holds it above the finger', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  const { web, wayBack, tangles } = await state(page);
  const { knot, to } = wayBack[0]!;
  await (await putFingerDown(page, web.knots[knot]!)).lift();
  expect((await state(page)).web).toEqual(web);

  const finger = await holdOver(page, knot, to, { x: 20, y: 20 });
  const held = await state(page);
  expect(held.hold?.knot).toBe(knot);
  expect(held.web.knots[knot]!.x).toBeCloseTo(to.x, 0);
  expect(held.web.knots[knot]!.y).toBeCloseTo(to.y, 0);
  expect(held.tangles.length).not.toBe(tangles.length);
  expect(await words(page)).toContain(`${held.tangles.length} tangle`);
  await finger.lift();
  expect((await state(page)).hold).toBeNull();
});

test('a knot on a twig stays and answers, and a thread stops a knot at its limit', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  const { web } = await state(page);
  const tied = web.knots.findIndex(({ onTwig }) => onTwig);
  const finger = await holdOver(page, tied, { x: 375, y: 700 });
  expect(await state(page)).toMatchObject({ web, hold: null, twig: { knot: tied } });
  await finger.lift();
  await page.clock.runFor(300);
  expect((await state(page)).twig).toBeNull();

  const loose = web.knots.findIndex(({ onTwig }) => !onTwig);
  const { y } = web.knots[loose]!;
  const far = await holdOver(page, loose, { x: 375, y: y < 700 ? 1200 : 200 });
  expect((await state(page)).atLimit.length).toBeGreaterThan(0);
  await far.lift();
  expect((await state(page)).atLimit).toEqual([]);
});

test('no finger takes a knot of a mended web, nor of the next one while still down', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  await mendWeb(page);
  const done = await state(page);
  const finger = await putFingerDown(
    page,
    done.web.knots.find(({ onTwig }) => !onTwig)!,
  );
  await finger.move({ x: 375, y: 700 });
  expect(await state(page)).toMatchObject({ web: done.web, hold: null, twig: null });
  await waitForNextWeb(page);
  const next = await state(page);
  const { knot, to } = next.wayBack[0]!;
  await finger.move(next.web.knots[knot]!);
  await finger.move(to);
  expect(await state(page)).toMatchObject({ web: next.web, hold: null });
  await finger.lift();
  await drag(page, knot, to);
  await nextFrame(page);
  expect((await state(page)).web.knots[knot]!.x).toBeCloseTo(to.x, 0);
});

test('a mouse drags a knot without lifting it', async ({ page }) => {
  await open(page);
  await tap(page);
  const { web, wayBack } = await state(page);
  const { knot, to } = wayBack[0]!;
  const { x, y } = web.knots[knot]!;
  await page.mouse.move(x / 2, y / 2 + 10);
  await page.mouse.down();
  await page.mouse.move(to.x / 2, to.y / 2 + 10, { steps: 3 });
  await nextFrame(page);
  const held = (await state(page)).web.knots[knot]!;
  const wholePixels = 3;
  expect(Math.abs(held.x - to.x)).toBeLessThan(wholePixels);
  expect(Math.abs(held.y - to.y)).toBeLessThan(wholePixels);
  await page.mouse.up();
  expect((await state(page)).hold).toBeNull();
});
