import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems } from '../support';
import { LANTERN_RADIUS } from '../../../src/logic/lantern-moth/dragging';
import {
  awaitLantern,
  burnDown,
  expectAllOnScreen,
  fingers,
  frame,
  freeMoth,
  freeMothByKeys,
  open,
  pauseByMark,
  PHONE,
  pointOn,
  press,
  start,
  state,
  touchRing,
  widenLetters,
} from './support';

const WIDTH = 750;

test.use({ viewport: PHONE, hasTouch: true });

async function picture(page: Page, name: string) {
  await page.evaluate(() => (document.body.dataset.draws = 'yes'));
  await frame(page);
  await evidence(page, name);
  await page.evaluate(() => delete document.body.dataset.draws);
}

test('every screen is drawn without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const setFingers = await fingers(page);
  await picture(page, 'lantern-moth-ready');
  await start(page);
  await picture(page, 'lantern-moth-playing');
  for (let moth = 0; moth < 8; moth++) {
    await freeMothByKeys(page);
    await awaitLantern(page);
  }
  expect((await state(page)).wheels).toHaveLength(2);
  await touchRing(page, setFingers, 1);
  await picture(page, 'lantern-moth-pairs');
  await setFingers('touchEnd', []);
  await freeMoth(page, setFingers);
  await page.clock.runFor(200);
  await picture(page, 'lantern-moth-flight');
  await awaitLantern(page);
  await pauseByMark(page);
  await picture(page, 'lantern-moth-paused');
  await press(page);

  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await picture(page, 'lantern-moth-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await burnDown(page);
  await picture(page, 'lantern-moth-over');
  expect(problems).toEqual([]);
});

test('a dragged ring and its partner are drawn between the notches, and settle', async ({
  page,
}) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  for (let moth = 0; moth < 3; moth++) {
    await freeMothByKeys(page);
    await awaitLantern(page);
  }
  const { lantern } = await state(page);
  const ring = lantern.rings.findIndex(({ partner }) => partner !== null);
  const drawnBy = async () => {
    await page.clock.runFor(500);
    const { drawnNotches } = await state(page);
    return [ring, ring + 1].map((of) => {
      const away = drawnNotches[of]! - lantern.rings[of]!.gapStart;
      return Math.round((away - 24 * Math.round(away / 24)) * 100) / 100;
    });
  };
  await touchRing(page, setFingers, ring);
  await setFingers('touchMove', [await pointOn(page, 350, 0.5)]);
  expect(await drawnBy()).toEqual([0.5, -0.5]);
  expect((await state(page)).lantern).toEqual(lantern);
  await setFingers('touchEnd', []);
  expect((await drawnBy()).map(Math.abs)).toEqual([0, 0]);
});

test('the wings beat by elapsed time and stand still while paused', async ({ page }) => {
  await open(page);
  await start(page);
  const beatsIn = async (ms: number) => {
    const { wingBeat } = await state(page);
    await page.clock.runFor(ms);
    return (await state(page)).wingBeat - wingBeat;
  };
  const early = await beatsIn(1000);
  expect(early).toBeGreaterThan(0);
  await page.clock.runFor(45_000);
  expect(await beatsIn(1000)).toBeGreaterThan(2 * early);
  await page.keyboard.press('p');
  expect(await beatsIn(1000)).toBe(0);
});

test('light leaves only a lantern that is open', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const turnBy = async (notches: number) => {
    const key = notches > 0 ? 'ArrowRight' : 'ArrowLeft';
    for (let left = Math.abs(notches); left > 0; left--) await page.keyboard.press(key);
    await page.clock.runFor(700);
  };
  const { lantern } = await state(page);
  const [inner, outer] = lantern.rings.map(({ gapStart }) => gapStart);
  const toTouching = (inner! + lantern.gap - outer! + 24) % 24;
  await turnBy(toTouching > 14 ? toTouching - 24 : toTouching);
  for (let back = 1; back <= 14; back++) {
    expect(await state(page)).toMatchObject({ score: 0, litRings: 1 });
    await turnBy(back);
    await turnBy(-back);
  }

  await touchRing(page, setFingers, 1);
  await setFingers('touchMove', [await pointOn(page, 260, -0.55)]);
  await page.clock.runFor(500);
  expect(await state(page)).toMatchObject({ held: 1, score: 0, litRings: 1 });
  await setFingers('touchMove', [await pointOn(page, 260, -0.7)]);
  expect(await state(page)).toMatchObject({ score: 1, litRings: 2 });
});

test('a new lantern starts at its own angles', async ({ page }) => {
  await open(page);
  await press(page);
  await freeMothByKeys(page);
  while ((await state(page)).flightMs > 0) await frame(page);
  const { lantern, drawnNotches } = await state(page);
  drawnNotches.forEach((drawn, ring) => expect(drawn).toBeCloseTo(lantern.rings[ring]!.gapStart));
});

test('a still lantern stands below the words and is gone in every round', async ({ page }) => {
  await open(page);
  const setFingers = await fingers(page);
  for (let round = 0; round < 2; round++) {
    for (const size of [{ width: PHONE.height, height: PHONE.width }, PHONE]) {
      await page.setViewportSize(size);
      await page.clock.runFor(1000);
      await expectAllOnScreen(page);
      const { texts, picture, moth } = await state(page);
      expect(picture).toHaveLength(1);
      expect(picture[0]!.top).toBeGreaterThan(Math.max(...texts.map(({ bottom }) => bottom)));
      expect(moth.top).toBeGreaterThan(picture[0]!.top);
      expect(moth.bottom).toBeLessThan(picture[0]!.bottom);
    }
    const ready = await state(page);
    await page.clock.runFor(1000);
    expect(await state(page)).toEqual(ready);

    const { left, right, top, bottom } = ready.picture[0]!;
    const y = ((top + bottom) / 2) * PHONE.height;
    await setFingers('touchStart', [{ x: (left + 0.02) * PHONE.width, y, id: 0 }]);
    await setFingers('touchMove', [{ x: (right - 0.02) * PHONE.width, y, id: 0 }]);
    await frame(page);
    const { phase, held, lantern, picture, rings, moth } = await state(page);
    expect({ phase, held, picture }).toEqual({ phase: 'playing', held: null, picture: [] });
    expect(lantern).toEqual(ready.lantern);
    const outer = rings.at(-1)!;
    expect((outer.right - outer.left) * WIDTH).toBeCloseTo(2 * LANTERN_RADIUS);
    expect(moth.top + moth.bottom).toBeCloseTo(outer.top + outer.bottom);
    await setFingers('touchEnd', []);
    await burnDown(page);
    expect((await state(page)).picture).toEqual([]);
    await page.clock.runFor(600);
    await press(page);
    await frame(page);
  }
});

for (const letters of ['usual', 'wide']) {
  test(`the start screen keeps its words and its lantern apart in ${letters} letters`, async ({
    page,
  }) => {
    if (letters === 'wide') await widenLetters(page);
    await open(page);
    for (const size of [PHONE, { width: PHONE.height, height: PHONE.width }]) {
      await page.setViewportSize(size);
      await page.clock.runFor(1000);
      await expectAllOnScreen(page);
      const { texts, picture } = await state(page);
      expect(texts).toHaveLength(2);
      const downwards = [...texts, ...picture];
      downwards.slice(1).forEach(({ top }, above) => {
        expect(top - downwards[above]!.bottom).toBeGreaterThan(-1e-6);
      });
    }
  });
}
