import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  expectAllOnScreen,
  joinSteadily,
  nextFrame,
  open,
  PHONE,
  runUntil,
  state,
  tap,
  thumbs,
  words,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('two flocks are joined, the cloud ends the round, and a tap starts afresh', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await expectAllOnScreen(page);
  expect(await words(page)).toMatch(
    /Room for One Goose\nHold a finger or Space(.|\n)*Tap or press Space to start\nPress P to pause\nBest 0/,
  );
  const thumb = await thumbs(page);
  await thumb.put();
  const press = (held: boolean) => (held ? thumb.put() : thumb.lift());
  const first = await joinSteadily(page, press);
  expect(first).toMatchObject({ phase: 'playing', joined: 1 });
  const second = await joinSteadily(page, press);
  expect(second).toMatchObject({ phase: 'playing', joined: 2 });
  if (second.held) await thumb.lift();

  const tiring = await runUntil(page, ({ seen }) => !!seen?.line.some(({ tired }) => tired));
  expect(tiring.seen!.line.filter(({ tired }) => tired)).toHaveLength(1);
  const over = await runUntil(page, ({ phase }) => phase === 'over', 240);
  expect(over).toMatchObject({ joined: 2, best: 2, held: false, flight: { end: 'sky ended' } });
  await expectAllOnScreen(page);
  expect(await words(page)).toMatch(/^2\nflocks joined\nThe open sky ended\nBest 2\n/);
  await tap(page);
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', joined: 0, best: 2, held: false });
  await tap(page);
  expect(await state(page)).toMatchObject({
    phase: 'playing',
    joined: 0,
    seen: { gaps: [{}, {}] },
  });
  expect(problems).toEqual([]);
});

test('the finger that starts is a hold, and of two fingers one may be lifted', async ({ page }) => {
  await open(page);
  const thumb = await thumbs(page);
  await thumb.put();
  const started = await state(page);
  expect(started).toMatchObject({ phase: 'playing', held: true });
  await page.clock.runFor(200);
  const held = await state(page);
  expect(held.flight.faster).toBeGreaterThan(started.flight.faster);

  await thumb.put(1);
  await nextFrame(page);
  await thumb.lift(0);
  await page.clock.runFor(200);
  const byTheOther = await state(page);
  expect(byTheOther.held).toBe(true);
  expect(byTheOther.flight.faster).toBeGreaterThan(held.flight.faster);

  await thumb.lift(1);
  await page.clock.runFor(200);
  const free = await state(page);
  expect(free.held).toBe(false);
  expect(free.flight.faster).toBeLessThan(byTheOther.flight.faster);
});

test('flock, gaps, goose, cloud, wind and count are on the screen from the first moment', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  const { seen, flight } = await state(page);
  await expectAllOnScreen(page);
  expect(await words(page)).toMatch(/^0\nCalm\nII$/);
  expect(seen!.gaps).toHaveLength(2);
  expect(seen!.cloudEdge).toBeGreaterThan(0);
  expect(seen!.cloudEdge).toBeLessThan(seen!.goose.top);
  const beside = seen!.line.find(({ bottom }) => bottom > seen!.goose.top);
  expect(seen!.goose.right).toBeLessThan(beside!.left);
  expect((seen!.goose.top + seen!.goose.bottom) / 2).toBeCloseTo(flight.y / 1334, 1);
  const fits = await runUntil(page, (now) => now.seen!.speedFits !== seen!.speedFits);
  expect(Math.abs(fits.flight.faster) <= 60).toBe(fits.seen!.speedFits);
});
