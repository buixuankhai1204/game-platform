import { expect, test, type Page } from '@playwright/test';
import { ROUND_OVER_WAIT_SECONDS } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  frameTakes,
  loaded,
  nextFrames,
  open,
  ownFrameClock,
  pickByKeys,
  skipDrawing,
  state,
  walkByKeys,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };
const RING_PX = 30;

const startAt = (page: Page, level: number) =>
  page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level })],
  );

const watchLights = (page: Page) =>
  page.addInitScript(() => {
    const lights = new Set<string>();
    const link = WebGL2RenderingContext.prototype.linkProgram;
    const watched = { lights, linked: 0 };
    Object.assign(window, { watched });
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      watched.linked++;
      link.call(this, program);
    };
    new MutationObserver(() => {
      const { level, sky, lantern }: FarmState = JSON.parse(document.body.dataset.state!);
      lights.add(`${level} ${sky} ${lantern ? 'lit' : 'unlit'}`);
    }).observe(document, { subtree: true, attributeFilter: ['data-state'] });
  });

const watched = (page: Page) =>
  page.evaluate(() => {
    const { lights, linked } = (
      window as unknown as { watched: { lights: Set<string>; linked: number } }
    ).watched;
    return { lights: [...lights], linked };
  });

async function winAndGoOn(page: Page) {
  const { level, hens } = await state(page);
  for (const { id } of hens) await pickByKeys(page, id);
  await expect.poll(async () => (await state(page)).name).toBe('Won');
  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000 + 50);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).level).toBe(level + 1);
}

test('wins lead from day to evening to night, with no shader built on the way', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await watchLights(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'full');
  await frameTakes(page, 50);
  const { linked } = await watched(page);
  expect(linked).toBeGreaterThan(0);
  await winAndGoOn(page);
  await winAndGoOn(page);
  await nextFrames(page);
  expect(await watched(page)).toEqual({
    lights: ['1 day unlit', '2 evening unlit', '3 night lit'],
    linked,
  });
  expect(problems).toEqual([]);
});

test('a reload keeps the night and starting from level 1 brings back the day', async ({ page }) => {
  const problems = watchForProblems(page);
  await startAt(page, 3);
  await watchLights(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page);
  await page.reload();
  await loaded(page);
  await nextFrames(page);
  const { lights, linked } = await watched(page);
  expect(lights).toEqual(['3 night lit']);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Start from level 1' }).click();
  await expect.poll(async () => (await state(page)).level).toBe(1);
  await nextFrames(page);
  expect(await watched(page)).toEqual({ lights: ['3 night lit', '1 day unlit'], linked });
  expect(problems).toEqual([]);
});

const pureWhiteNear = async (page: Page, { x, y }: { x: number; y: number }) => {
  const clip = { x: x - RING_PX, y: y - RING_PX, width: 2 * RING_PX, height: 2 * RING_PX };
  const picture = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (base64) => {
    const file = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(file);
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i]! + data[i + 1]! + data[i + 2]! === 3 * 255) count++;
    }
    return count;
  }, picture);
};

test('the night does not dim the ring round a hen', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await startAt(page, 3);
  await page.addInitScript(() => {
    const { drawElementsInstanced, drawElements, drawArrays } = WebGL2RenderingContext.prototype;
    const drawAgain = () =>
      Object.assign(WebGL2RenderingContext.prototype, {
        drawElementsInstanced,
        drawElements,
        drawArrays,
      });
    Object.assign(window, { drawAgain });
  });
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page);
  await expect(async () => {
    await frameTakes(page, 16);
    await walkByKeys(page, 0);
    await frameTakes(page, 0);
    await frames(page, 1);
    expect((await state(page)).rings.white).toBe(0);
  }).toPass();
  await page.evaluate(() => (window as unknown as { drawAgain: () => void }).drawAgain());
  await nextFrames(page);
  const { screen } = (await state(page)).hens[0]!;
  expect(await pureWhiteNear(page, screen)).toBeGreaterThan(20);
  expect(problems).toEqual([]);
});

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [level, size, name] of [
    [2, PHONE, 'evening-plain-375'],
    [3, PHONE, 'night-plain-375'],
    [3, WIDE, 'night-plain-wide'],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await startAt(page, level);
      await page.setViewportSize(size);
      await open(page, 'full');
      await nextFrames(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }
});
