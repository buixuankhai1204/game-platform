import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  FINGER_REACH,
  loseRound,
  middleOf,
  nextFrame,
  open,
  PHONE,
  pickFirst,
  state,
  tapOn,
  untilCalm,
  untilFilled,
  unwanted,
  wanted,
  words,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const tap = async (page: Page) => {
  await page.touchscreen.tap(PHONE.width / 2, 320);
  await nextFrame(page);
};

async function expectAllOnScreen(page: Page) {
  const { texts, things, jars, pockets } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of [...texts, ...things, ...jars, ...pockets]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

const beachOf = ({ things, jars, pockets, filled, picksLeft }: State) => ({
  ids: things.map(({ id }) => id),
  held: jars.map(({ kind, held }) => [kind, held]),
  pocketed: pockets.map(({ kind }) => kind),
  filled,
  picksLeft,
});

test('a round is played to its end and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await expectAllOnScreen(page);
  expect(await words(page)).toContain('Low Tide Pockets');
  expect(await words(page)).toContain('Tap or press Space to start\nPress P to pause\nBest 0');
  expect((await state(page)).things).toEqual([]);

  await tap(page);
  const fresh = await state(page);
  expect(fresh).toMatchObject({ phase: 'playing', filled: 0, picksLeft: 7 });
  expect(fresh.things).toHaveLength(26);
  await expectAllOnScreen(page);

  await untilFilled(page, 1);
  expect(await words(page)).toContain('Jars 1');
  const last = await loseRound(page);
  const over = await state(page);
  expect(over).toMatchObject({ phase: 'over', lost: last.id, best: over.filled });
  expect(over.things.map(({ id }) => id)).toContain(last.id);
  expect(await words(page)).toContain(`No jar and no free pocket\nBest ${over.filled}`);
  expect(await words(page)).toContain(`Jars ${over.filled}`);
  await expectAllOnScreen(page);

  await tap(page);
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', filled: 0, best: over.filled });
  await tap(page);
  const again = await state(page);
  expect(again).toMatchObject({ phase: 'playing', filled: 0, picksLeft: 7, lost: null });
  expect(again.things).toHaveLength(26);
  await pickFirst(page, wanted);
  expect((await state(page)).picksLeft).toBe(6);
  expect(problems).toEqual([]);
});

test('a tapped thing goes into the jar that asks for it, or into a pocket', async ({ page }) => {
  await open(page);
  await tap(page);
  const before = await state(page);
  const asked = await pickFirst(page, wanted);
  const jar = before.jars.findIndex(({ kind }) => kind === asked.kind);
  const after = await state(page);
  expect(after.jars[jar]).toMatchObject({ kind: asked.kind, held: 1 });
  expect(after.things.map(({ id }) => id)).not.toContain(asked.id);
  expect(await words(page)).toContain('Next wave in 6 picks');

  const other = await pickFirst(page, unwanted);
  expect((await state(page)).pockets[0]!.kind).toBe(other.kind);
  expect(await words(page)).toContain('Next wave in 5 picks');
});

test('a covered thing shakes and stays, and a tap beside the pile does nothing', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  const before = await state(page);
  const heldDown = before.things.find((thing, index) => {
    const { x, y } = middleOf(thing);
    const isClearOf = (other: { x: number; y: number }) =>
      Math.hypot(other.x - x, other.y - y) > FINGER_REACH + 1;
    return (
      thing.covered &&
      before.things
        .slice(index + 1)
        .map(middleOf)
        .every(isClearOf)
    );
  })!;
  await tapOn(page, heldDown);
  const shaken = await state(page);
  expect(beachOf(shaken)).toEqual(beachOf(before));
  const leftOf = (now: State) => now.things.find(({ id }) => id === heldDown.id)!.left;
  expect(leftOf(shaken)).not.toBeCloseTo(heldDown.left, 3);
  await page.clock.runFor(400);
  expect(leftOf(await state(page))).toBeCloseTo(heldDown.left, 5);

  await page.touchscreen.tap(10, 400);
  await nextFrame(page);
  expect(beachOf(await state(page))).toEqual(beachOf(before));
});

test('a wave comes after the announced picks and takes no pick on its way', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await tap(page);
  while ((await state(page)).picksLeft > 1) await pickFirst(page, wanted, unwanted);
  expect(await words(page)).toContain('Next wave in 1 pick');
  const lying = (await state(page)).things.length;
  await pickFirst(page, wanted, unwanted);

  const coming = await state(page);
  expect(coming.waveMs).toBeGreaterThan(0);
  expect(coming.things).toHaveLength(lying - 1 + 7);
  expect(await words(page)).toContain('A wave comes in');
  await tapOn(page, wanted(coming) ?? unwanted(coming)!);
  expect((await state(page)).waveMs).toBeGreaterThan(0);
  expect(beachOf(await state(page))).toEqual(beachOf(coming));

  await untilCalm(page);
  const calm = await state(page);
  expect(calm.things.at(-1)!.top).toBeLessThan(coming.things.at(-1)!.top);
  await expectAllOnScreen(page);
  await pickFirst(page, wanted, unwanted);
  expect((await state(page)).picksLeft).toBe(calm.picksLeft - 1);
  expect(problems).toEqual([]);
});

test('the tap that goes on after a pause picks nothing', async ({ page }) => {
  await open(page);
  await tap(page);
  const before = await state(page);
  await page.keyboard.press('p');
  await nextFrame(page);
  expect((await state(page)).phase).toBe('paused');
  expect(await words(page)).toContain('Paused');
  await expectAllOnScreen(page);
  await tapOn(page, wanted(before)!);
  expect((await state(page)).phase).toBe('playing');
  expect(beachOf(await state(page))).toEqual(beachOf(before));
});
