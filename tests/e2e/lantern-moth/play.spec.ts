import { expect, test, type Page } from '@playwright/test';
import { NOTCHES, turn } from '../../../src/logic/lantern-moth/lantern';
import { watchForProblems } from '../support';
import {
  awaitLantern,
  burnDown,
  dragRing,
  fingers,
  frame,
  freeMoth,
  open,
  PAUSE_BUTTON,
  phase,
  PHONE,
  pointOn,
  press,
  setHidden,
  start,
  state,
  tap,
  touchRing,
  words,
  type Box,
} from './support';

test.use({ viewport: PHONE, hasTouch: true });

const pauseByMark = (page: Page) => page.touchscreen.tap(PAUSE_BUTTON.x, PAUSE_BUTTON.y);
const middleOf = ({ left, right }: Box) => (left + right) / 2;

async function expectAllOnScreen(page: Page) {
  const { texts, rings, wheels, candle } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of [...texts, ...rings, ...wheels, ...candle]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

test('a round is played, paused, ended and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  await expectAllOnScreen(page);
  const ready = await words(page);
  for (const part of ['Lantern Moth', 'Drag', 'arrow keys', 'Space to start', 'P', 'Best 0'])
    expect(ready).toContain(part);

  for (const best of [1, 2, 2]) {
    await start(page);
    await expectAllOnScreen(page);
    expect(await state(page)).toMatchObject({ phase: 'playing', score: 0 });
    for (let moth = 1; moth <= best; moth++) {
      await freeMoth(page, setFingers);
      await awaitLantern(page);
    }

    await pauseByMark(page);
    const paused = await state(page);
    await expectAllOnScreen(page);
    await page.clock.runFor(1000);
    expect(await state(page)).toEqual({ ...paused, phase: 'paused' });
    await start(page);
    expect(await phase(page)).toBe('playing');

    await burnDown(page);
    await expectAllOnScreen(page);
    expect(await state(page)).toMatchObject({ score: best, best, candle: [] });
    expect(await words(page)).toContain('The candle is burnt down');
    await page.clock.runFor(600);
    await tap(page);
    await frame(page);
    expect(await state(page)).toMatchObject({ phase: 'ready', score: 0, best, rings: [] });
  }
  expect(problems).toEqual([]);
});

test('a tap right after the end does not leave it', async ({ page }) => {
  await open(page);
  await press(page);
  const { candleMs } = await state(page);
  await page.clock.runFor(candleMs + 100);
  expect(await phase(page)).toBe('over');
  await tap(page);
  await frame(page);
  expect(await phase(page)).toBe('over');
});

test('a drag keeps its ring when the finger leaves it', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  await touchRing(page, setFingers, 0);
  expect(await state(page)).toMatchObject({ held: 0, chosen: 0, lantern });
  await setFingers('touchEnd', []);
  await dragRing(page, setFingers, 0, -1);
  expect(await state(page)).toMatchObject({ held: null, lantern: turn(lantern, 0, -1) });
});

test('a finger that starts, goes on, or touches the moth turns nothing', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  const beside = [await pointOn(page, 300, 6), await pointOn(page, 300, 9)] as const;
  await pauseByMark(page);
  await frame(page);
  for (const from of [beside[0], await pointOn(page, 20, 0), await pointOn(page, 420, 0)]) {
    await setFingers('touchStart', [from]);
    await setFingers('touchMove', [beside[0]]);
    await setFingers('touchMove', [beside[1]]);
    expect(await state(page)).toMatchObject({ phase: 'playing', held: null, lantern });
    await setFingers('touchEnd', []);
  }
});

test('a drag across the moth turns only once the finger is past it', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  await touchRing(page, setFingers, 0);
  await setFingers('touchMove', [await pointOn(page, 40, 6)]);
  await setFingers('touchMove', [await pointOn(page, 40, 4)]);
  expect(await state(page)).toMatchObject({ held: 0, lantern });
  await setFingers('touchMove', [await pointOn(page, 300, 1.1)]);
  expect((await state(page)).lantern).toEqual(turn(lantern, 0, 1));
});

test('while a moth flies no ring turns and no candle burns', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  await freeMoth(page, setFingers, false);
  await awaitLantern(page);
  const second = (await state(page)).lantern;
  await setFingers('touchMove', [await pointOn(page, 300, 15)]);
  await setFingers('touchMove', [await pointOn(page, 300, 18)]);
  expect(await state(page)).toMatchObject({ lantern: second, held: null });
  await setFingers('touchEnd', []);

  await freeMoth(page, setFingers);
  const { lantern, candleMs } = await state(page);
  await page.clock.runFor(300);
  await touchRing(page, setFingers, 0);
  await setFingers('touchMove', [await pointOn(page, 300, 3)]);
  expect(await state(page)).toMatchObject({ lantern, candleMs, held: null });
  await awaitLantern(page);
  const third = (await state(page)).lantern;
  await setFingers('touchMove', [await pointOn(page, 300, 9)]);
  expect((await state(page)).lantern).toEqual(third);
});

test('linked rings are shown and turn against each other', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  for (let moth = 0; moth < 3; moth++) {
    expect((await state(page)).wheels).toEqual([]);
    await freeMoth(page, setFingers);
    await awaitLantern(page);
  }
  const { lantern, wheels } = await state(page);
  expect(wheels).toHaveLength(1);
  const ring = lantern.rings.findIndex(({ partner }) => partner !== null);
  const partner = lantern.rings[ring]!.partner!;
  await dragRing(page, setFingers, ring, 1);
  const turned = (await state(page)).lantern;
  const moved = (of: number, by: number) => (lantern.rings[of]!.gapStart + by + NOTCHES) % NOTCHES;
  expect(turned.rings[ring]!.gapStart).toBe(moved(ring, 1));
  expect(turned.rings[partner]!.gapStart).toBe(moved(partner, -1));
  await freeMoth(page, setFingers);
  expect(problems).toEqual([]);
});

test('hiding the tab pauses, and coming back does not resume', async ({ page }) => {
  await open(page);
  await press(page);
  await setHidden(page, true);
  const { candleMs } = await state(page);
  await setHidden(page, false);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ phase: 'paused', candleMs });
  await page.keyboard.press('p');
  expect(await phase(page)).toBe('playing');
});

test('the best score survives a reload', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  await freeMoth(page, setFingers);
  await awaitLantern(page);
  await burnDown(page);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
  expect((await state(page)).best).toBe(1);
});

test('the game plays on when storage refuses', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refused', 'SecurityError');
      },
    }),
  );
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  await freeMoth(page, setFingers);
  await awaitLantern(page);
  await burnDown(page);
  await page.clock.runFor(600);
  await tap(page);
  await frame(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: 1 });
  expect(problems).toEqual([]);
});

test('turning the phone in a drag keeps the lantern whole, centred and still', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  await touchRing(page, setFingers, 1);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  const turned = await state(page);
  expect(turned.rings[1]!.right - turned.rings[1]!.left).toBeLessThan(0.5);
  for (const box of [turned.texts[0]!, turned.rings[1]!, turned.candle[0]!])
    expect(middleOf(box)).toBeCloseTo(0.5);
  await setFingers('touchMove', [await pointOn(page, 300, 8.9)]);
  expect(await state(page)).toMatchObject({ phase: 'playing', held: 1, lantern });
  await setFingers('touchMove', [await pointOn(page, 300, 10)]);
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 1));
});
