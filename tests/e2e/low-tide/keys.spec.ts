import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  beachOf,
  isWanted,
  middleOf,
  nextFrame,
  open,
  PHONE,
  pickFirst,
  press,
  state,
  untilCalm,
  unwanted,
  wanted,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const ARROWS = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];

async function expectMarkOnUncoveredThing(page: Page) {
  const { marked, things } = await state(page);
  const thing = things.find(({ id }) => id === marked!.id)!;
  expect(thing.covered).toBe(false);
  expect(middleOf(marked!).x).toBeCloseTo(middleOf(thing).x, 1);
  expect(middleOf(marked!).y).toBeCloseTo(middleOf(thing).y, 1);
  return thing;
}

async function pickCarelessly(page: Page, arrow: string) {
  await untilCalm(page);
  const now = await state(page);
  if (isWanted(now, await expectMarkOnUncoveredThing(page))) await press(page, arrow);
  await press(page, 'Space');
}

test('a round is played to its end and started again by keyboard', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await press(page, 'ArrowLeft');
  expect(await state(page)).toMatchObject({ phase: 'ready', marked: null });
  await press(page, 'Space');
  const fresh = await state(page);
  expect(fresh).toMatchObject({ phase: 'playing', marked: null, picksLeft: 7 });
  await press(page, 'Space');
  expect(beachOf(await state(page))).toEqual(beachOf(fresh));
  await expectMarkOnUncoveredThing(page);

  const walk = async (arrow: string, side: 'x' | 'y') => {
    const from = middleOf(await expectMarkOnUncoveredThing(page));
    await press(page, arrow);
    return Math.sign(middleOf(await expectMarkOnUncoveredThing(page))[side] - from[side]);
  };
  expect(await walk('ArrowRight', 'x')).toBe(1);
  expect(await walk('ArrowLeft', 'x')).toBe(-1);
  expect(await walk('ArrowDown', 'y')).toBe(1);
  expect(await walk('ArrowUp', 'y')).toBe(-1);
  expect(beachOf(await state(page))).toEqual(beachOf(fresh));

  const { id } = await expectMarkOnUncoveredThing(page);
  await press(page, 'Space');
  const picked = await state(page);
  expect(picked.picksLeft).toBe(6);
  expect(picked.things.map((thing) => thing.id)).not.toContain(id);

  for (let turn = 0; (await state(page)).phase === 'playing'; turn++) {
    await pickCarelessly(page, ARROWS[turn % ARROWS.length]!);
  }
  const over = await state(page);
  expect(over).toMatchObject({ phase: 'over', best: over.filled, marked: null });
  await press(page, 'Space');
  await press(page, 'ArrowLeft');
  expect(await state(page)).toMatchObject({ phase: 'over', marked: null });
  await page.clock.runFor(600);
  await press(page, 'Space');
  expect((await state(page)).phase).toBe('ready');
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', marked: null, picksLeft: 7 });
  expect(problems).toEqual([]);
});

test('a touch hides the mark, and the next key only shows it', async ({ page }) => {
  await open(page);
  await press(page, 'Space');
  for (const key of ['Space', 'ArrowRight']) {
    await press(page, key);
    await expectMarkOnUncoveredThing(page);
    await pickFirst(page, wanted, unwanted);
    const touched = await state(page);
    expect(touched.marked).toBeNull();
    await press(page, key);
    expect(beachOf(await state(page))).toEqual(beachOf(touched));
    await expectMarkOnUncoveredThing(page);
  }
});

test('keys do nothing in a wave, and the mark is on a free thing after it', async ({ page }) => {
  await open(page);
  await press(page, 'Space');
  while ((await state(page)).picksLeft > 1) await pickFirst(page, wanted, unwanted);
  await press(page, 'Space');
  await press(page, 'Space');
  const coming = await state(page);
  expect(coming.waveMs).toBeGreaterThan(200);
  for (const arrow of ARROWS) {
    await press(page, arrow);
    expect((await state(page)).marked!.id).toBe(coming.marked!.id);
  }
  await press(page, 'Space');
  expect((await state(page)).waveMs).toBeGreaterThan(0);
  expect(beachOf(await state(page))).toEqual(beachOf(coming));
  await untilCalm(page);
  await expectMarkOnUncoveredThing(page);
});

test('a held arrow keeps moving the mark', async ({ page }) => {
  await open(page);
  await press(page, 'Space');
  await press(page, 'Space');
  const visited = [(await state(page)).marked!.id];
  for (let repeat = 0; repeat < 3; repeat++) {
    await page.keyboard.down('ArrowRight');
    await nextFrame(page);
    visited.push((await state(page)).marked!.id);
  }
  await page.keyboard.up('ArrowRight');
  expect(new Set(visited.slice(0, 3)).size).toBe(3);
});

test('an arrow that changes nothing leaves the frame to a tap or Space', async ({ page }) => {
  await open(page);
  await page.keyboard.press('ArrowLeft');
  await press(page, 'Space');
  expect((await state(page)).phase).toBe('playing');
  await press(page, 'Space');
  const markedNow = async () => (await state(page)).marked!.id;
  for (let last = -1; last !== (await markedNow());) {
    last = await markedNow();
    await press(page, 'ArrowLeft');
  }
  await page.keyboard.press('ArrowLeft');
  await press(page, 'Space');
  expect((await state(page)).picksLeft).toBe(6);
});
