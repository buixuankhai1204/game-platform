import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  begin,
  easiest,
  expectAllOnScreen,
  isWithin,
  nextFrame,
  open,
  PHONE,
  picture,
  playToEnd,
  pressKey,
  sendUntil,
  state,
  tapBoard,
  thirstiest,
  words,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const FRAME_MS = 16;

async function framesOfShowing(page: Page) {
  const frames: State[] = [];
  for (let now = await state(page); now.isShowing; now = await state(page)) {
    frames.push(now);
    await page.clock.runFor(FRAME_MS);
  }
  return frames;
}

async function turnTo(page: Page, screen: typeof PHONE) {
  await page.setViewportSize(screen);
  await expect
    .poll(async () => {
      await nextFrame(page);
      return page.locator('canvas').boundingBox();
    })
    .toMatchObject(screen);
  await nextFrame(page);
}

const look = async (page: Page, name: string) => {
  await picture(page, `meadow-gate-${name}`);
  await expectAllOnScreen(page);
};

test('every screen is drawn whole and without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  expect((await state(page)).still).toHaveLength(1);
  await look(page, 'ready');
  await begin(page);
  expect((await state(page)).still).toEqual([]);
  await look(page, 'playing');
  await sendUntil(page, ({ bees }) => bees.length === 2, thirstiest);
  await look(page, 'waiting');
  await pressKey(page, 'p');
  await look(page, 'paused');
  const { veil } = await state(page);
  for (const text of (await state(page)).texts) expect(isWithin(text, veil!)).toBe(true);
  await pressKey(page, 'p');
  await turnTo(page, { width: PHONE.height, height: PHONE.width });
  await look(page, 'turned');
  await pressKey(page, 'p');
  const turned = (await state(page)).veil!;
  expect(Math.max(turned.left, turned.top)).toBeLessThanOrEqual(0);
  expect(Math.min(turned.right, turned.bottom)).toBeGreaterThanOrEqual(1);
  await pressKey(page, 'p');
  await turnTo(page, PHONE);
  await playToEnd(page);
  await page.clock.runFor(500);
  await look(page, 'over');
  await tapBoard(page, 1);
  await nextFrame(page);
  expect((await state(page)).still).toHaveLength(1);
  await begin(page);
  expect((await state(page)).still).toEqual([]);
  expect(problems).toEqual([]);
});

test('all seven flowers stand in the meadow', async ({ page }) => {
  await open(page);
  await begin(page);
  const kinds = ({ flowers }: State) => new Set(flowers.map(({ kind }) => kind)).size;
  await sendUntil(page, (now) => kinds(now) === 7, easiest);
  await look(page, 'seven-kinds');
});

test('a flying bee hides no flower beside its own and fills a pip for each one', async ({
  page,
}) => {
  await open(page);
  await begin(page);
  const before = await state(page);
  const sent = before.offers[easiest(before)]!;
  await tapBoard(page, easiest(before));
  const [meadow] = before.ground;
  const collected = new Set<number>();
  for (const { bees } of await framesOfShowing(page)) {
    const bee = bees.find(({ id }) => id === sent.id);
    if (!bee) continue;
    expect(bee.pips).toHaveLength(sent.wants);
    collected.add(bee.pips.filter(({ isFilled }) => isFilled).length);
    if (bee.bottom > meadow!.bottom) continue;
    const left = Math.min(bee.left, ...bee.pips.map((pip) => pip.left));
    const right = Math.max(bee.right, ...bee.pips.map((pip) => pip.right));
    expect(right - left).toBeLessThanOrEqual((meadow!.right - meadow!.left) / 8);
    expect(right).toBeLessThanOrEqual(meadow!.right);
  }
  expect([...collected]).toEqual(Array.from({ length: sent.wants + 1 }, (_, nth) => nth));
});

test('the next row slides from its strip into the meadow', async ({ page }) => {
  await open(page);
  await begin(page);
  await sendUntil(page, ({ dots }) => dots.length === 1, easiest);
  expect(await words(page)).toContain('Next row after 1 bee');
  const { next, ground, offers } = await state(page);
  await tapBoard(page, easiest(await state(page)));
  expect(offers).toHaveLength(3);
  const tops = (await framesOfShowing(page))
    .filter(({ dots }) => dots.length === 1)
    .map((now) => now.next[0]!.top);
  const onTheWay = new Set(tops.filter((top) => top > next[0]!.bottom));
  expect(onTheWay.size).toBeGreaterThan(3);
  expect(Math.max(...tops)).toBeGreaterThan(ground[0]!.top);
  expect(await words(page)).toContain('Next row after 2 bees');
});

test('a bee that waited hops on its place while its flower comes to it', async ({ page }) => {
  await open(page);
  await begin(page);
  for (;;) {
    const before = await sendUntil(page, ({ bees }) => bees.length > 0, thirstiest);
    const settled = new Set(before.bees.map(({ id }) => id));
    await tapBoard(page, easiest(before));
    const rest = before.bees[0]!.top;
    const heights: number[] = [];
    for (const { bees, places, taken } of await framesOfShowing(page)) {
      for (const bee of bees.filter(({ id, wants }) => settled.has(id) && wants > 0)) {
        if (taken[0]?.by === bee.id) heights.push(bee.top);
        else expect(bee.top).toBeCloseTo(rest, 5);
        expect(bee.bottom).toBeGreaterThan(places[0]!.top);
      }
    }
    if (heights.length === 0) continue;
    expect(Math.max(...heights)).toBeLessThanOrEqual(rest + 1e-6);
    expect(rest - Math.min(...heights)).toBeGreaterThan(0.005);
    return;
  }
});
