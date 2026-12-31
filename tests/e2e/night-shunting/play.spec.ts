import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  coloursIn,
  expectAllOnScreen,
  movesIn,
  nextFrame,
  open,
  PAUSE_BUTTON,
  PHONE,
  playUntil,
  state,
  tapAt,
  tapSiding,
  words,
  yardOf,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const SIGNS = ['ring', 'triangle', 'square', 'cross', 'star', 'bar'];

const holdingWagons = async (page: Page) =>
  coloursIn(await state(page)).findIndex((wagons) => wagons.length > 0);

const press = async (page: Page) => {
  await page.keyboard.press('Space');
  await nextFrame(page);
};

test('a round is played to its end and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await expectAllOnScreen(page);
  expect(await words(page)).toContain('Night Shunting');
  expect(await words(page)).toContain('Tap or press Space to start\nPress P or tap II to pause');
  expect(await words(page)).toContain('Best 0');
  expect(await state(page)).toMatchObject({ sidings: [], next: null });

  await tapSiding(page, 0);
  const fresh = await state(page);
  expect(fresh).toMatchObject({ phase: 'playing', trains: 0, chosen: null });
  expect(coloursIn(fresh).flat()).toHaveLength(8);
  await expectAllOnScreen(page);

  await playUntil(page, ({ trains }) => trains > 0);
  expect(await words(page)).toContain('Trains 1');
  await playUntil(page, ({ phase }) => phase === 'over');
  const over = await state(page);
  const full = over.next!.siding;
  expect(over.sidings[full]!.wagons).toHaveLength(5);
  expect(over).toMatchObject({ best: over.trains, signal: null });
  expect(await words(page)).toContain(`Siding ${full + 1} was full\nBest ${over.trains}`);
  await expectAllOnScreen(page);

  await tapSiding(page, 0);
  expect(yardOf(await state(page))).toEqual(yardOf(over));
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(600);
  await tapSiding(page, 0);
  expect(await state(page)).toMatchObject({ phase: 'ready', trains: 0, best: over.trains });
  await tapSiding(page, 0);
  expect(await state(page)).toMatchObject({ phase: 'playing', trains: 0, chosen: null });
  const holding = await holdingWagons(page);
  await tapSiding(page, holding);
  expect((await state(page)).chosen).toBe(holding);
  expect(problems).toEqual([]);
});

test('a group moves as announced, and every wagon shows the sign of its colour', async ({
  page,
}) => {
  await open(page);
  await tapSiding(page, 0);
  const before = await state(page);
  const { from, to } = movesIn(before)[0]!;
  await tapSiding(page, from, 625);
  const lifted = (await state(page)).sidings[from]!.wagons.filter(({ isLifted }) => isLifted);
  expect(lifted.length).toBeGreaterThan(0);
  await tapSiding(page, to, 295);
  const after = await state(page);
  expect(coloursIn(after)[to]).toEqual([
    ...coloursIn(before)[to]!,
    ...lifted.map(({ colour }) => colour),
  ]);
  expect(coloursIn(after)[from]).toHaveLength(coloursIn(before)[from]!.length - lifted.length);
  expect(after.next).toEqual({ ...before.next, movesLeft: 2 });
  expect(await words(page)).toMatch(/^2$/m);

  await playUntil(page, ({ next }) => next!.movesLeft === 1);
  const announced = (await state(page)).next!;
  await playUntil(page, ({ next }) => next!.movesLeft !== 1);
  const arrived = await state(page);
  expect(arrived.next!.movesLeft).toBe(3);
  expect(arrived.sidings[announced.siding]!.wagons.at(-1)!.colour).toBe(announced.colour);
  await expectAllOnScreen(page);
  for (const now of [before, after, arrived]) {
    for (const { colour, sign } of [now.next!, ...now.sidings.flatMap(({ wagons }) => wagons)])
      expect(sign).toBe(SIGNS[colour]);
    const { left, right } = now.sidings[now.next!.siding]!;
    expect(now.next!.left).toBeGreaterThan(left);
    expect(now.next!.right).toBeLessThan(right);
  }
});

test('a refused siding is chosen instead, and the same one twice is set down', async ({ page }) => {
  await open(page);
  await tapSiding(page, 0);
  const before = await state(page);
  const colours = coloursIn(before);
  const from = colours.findIndex((wagons) => wagons.length > 0);
  const refusing = colours.findIndex(
    (wagons) => wagons.length > 0 && wagons.at(-1) !== colours[from]!.at(-1),
  );
  await tapSiding(page, from);
  await tapSiding(page, refusing);
  expect(yardOf(await state(page))).toEqual({ ...yardOf(before), chosen: refusing });
  await tapAt(page, 200, 230);
  expect((await state(page)).chosen).toBe(refusing);
  await tapSiding(page, refusing);
  expect(yardOf(await state(page))).toEqual(yardOf(before));
});

test('the pause mark stops the round, and the tap that goes on chooses nothing', async ({
  page,
}) => {
  await open(page);
  await tapSiding(page, 0);
  const holding = await holdingWagons(page);
  const before = await state(page);
  await tapAt(page, PAUSE_BUTTON.x, PAUSE_BUTTON.y);
  expect((await state(page)).phase).toBe('paused');
  expect(await words(page)).toContain('Paused\nTap or press Space to go on');
  await expectAllOnScreen(page);
  await tapSiding(page, holding);
  expect(await state(page)).toEqual(before);
});

test('Space starts, goes on and restarts, does nothing while playing, and the best score stays', async ({
  page,
}) => {
  await open(page);
  await press(page);
  const before = await state(page);
  expect(before.phase).toBe('playing');
  await press(page);
  expect(await state(page)).toEqual(before);
  await page.keyboard.press('p');
  await nextFrame(page);
  expect((await state(page)).phase).toBe('paused');
  await press(page);
  expect(await state(page)).toEqual(before);
  await playUntil(page, ({ phase }) => phase === 'over');
  await page.clock.runFor(600);
  await press(page);
  const { phase, best } = await state(page);
  expect(phase).toBe('ready');
  expect(best).toBeGreaterThan(0);
  await page.clock.resume();
  await page.reload();
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  expect((await state(page)).best).toBe(best);
});

test('a siding is found under the finger after the phone is turned', async ({ page }) => {
  await open(page);
  await tapSiding(page, 0);
  const holding = await holdingWagons(page);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  const { left, right, bottom } = (await state(page)).sidings[holding]!;
  await tapAt(page, ((left + right) / 2) * PHONE.height, bottom * PHONE.width - 10);
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: holding });
});
