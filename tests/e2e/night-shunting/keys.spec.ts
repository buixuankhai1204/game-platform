import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  coloursIn,
  expectAllOnScreen,
  nextFrame,
  open,
  PHONE,
  playUntil,
  press,
  state,
  tapSiding,
  words,
  yardOf,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const marked = async (page: Page) => (await state(page)).mark?.siding;

async function moveMarkTo(page: Page, siding: number) {
  for (let at = await marked(page); at !== siding; at = await marked(page)) {
    if (at === undefined) throw new Error('the mark is out of sight');
    await press(page, at < siding ? 'ArrowRight' : 'ArrowLeft');
  }
}

async function chooseByKeys(page: Page, siding: number) {
  await moveMarkTo(page, siding);
  await press(page);
}

test('a round is played to its end and started again by keyboard', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  expect(await words(page)).toContain('arrow keys and Space');
  await press(page, 'ArrowRight');
  expect(await state(page)).toMatchObject({ phase: 'ready', mark: null });
  await press(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: null, mark: { siding: 2 } });
  await expectAllOnScreen(page);

  await playUntil(page, ({ trains }) => trains > 0, chooseByKeys);
  const before = await state(page);
  await press(page, 'p');
  await press(page, 'ArrowLeft');
  expect(await state(page)).toMatchObject({ phase: 'paused', mark: before.mark });
  await press(page);
  expect(await state(page)).toEqual(before);

  await playUntil(page, ({ phase }) => phase === 'over', chooseByKeys);
  const over = await state(page);
  expect(over.mark).toBeNull();
  await press(page);
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(600);
  await press(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: over.trains });
  await press(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', trains: 0, mark: { siding: 2 } });
  expect(problems).toEqual([]);
});

test('a held arrow moves the mark once, and its frame stands round the siding', async ({
  page,
}) => {
  await open(page);
  await press(page);
  await page.keyboard.down('ArrowRight');
  await nextFrame(page);
  await page.keyboard.down('ArrowRight');
  await nextFrame(page);
  expect(await marked(page)).toBe(3);
  await page.keyboard.up('ArrowRight');
  const { mark, sidings } = await state(page);
  expect((mark!.left + mark!.right) / 2).toBeCloseTo((sidings[3]!.left + sidings[3]!.right) / 2);
  await press(page, 'ArrowLeft');
  expect(await marked(page)).toBe(2);
});

test('a key that changes nothing leaves the frame to the next one', async ({ page }) => {
  await open(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('p');
  await page.keyboard.press('Space');
  expect((await state(page)).phase).toBe('playing');
});

test('a touch hides the mark and takes it along for the next key', async ({ page }) => {
  await open(page);
  await press(page);
  const before = await state(page);
  const holding = coloursIn(before).findIndex((wagons) => wagons.length > 0);
  await tapSiding(page, holding);
  expect(await state(page)).toMatchObject({ mark: null, chosen: holding });
  await press(page);
  expect(await marked(page)).toBe(holding);
  expect(yardOf(await state(page))).toEqual(yardOf(before));
});
