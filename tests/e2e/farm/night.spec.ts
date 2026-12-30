import { expect, test, type Page } from '@playwright/test';
import { HEN_LENGTH, hensIn, ROUND_OVER_WAIT_SECONDS, YARD } from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  evidence,
  frames,
  frameTakes,
  holdDrawing,
  loaded,
  nextFrames,
  open,
  ownFrameClock,
  pickByKeys,
  placeByChance,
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

test('a reload keeps the night and winning it brings back the day', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await ownFrameClock(page);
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
  await frameTakes(page, 50);
  await winAndGoOn(page);
  await nextFrames(page);
  expect(await watched(page)).toEqual({ lights: ['3 night lit', '4 day unlit'], linked });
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

const SHADED = [
  [-3.4, 4.6],
  [-3, 2.8],
  [-3.3, 1],
  [-3.2, -0.6],
  [-3.5, -3],
];
const FAR_LEFT_CORNER = [[-3.7, -6]];
const TOWARDS_THE_CAMERA = 0.25;
const HARDEST_TO_SEE = [0, 0.125];
const FAR_AWAY = [60, 62, 64, 66, 68, 70, 72].map((metres) => [metres, metres]);
const LEAST_CONTRAST = 1.3;

async function standStill(
  page: Page,
  level: number,
  places: number[][],
  heading = TOWARDS_THE_CAMERA,
) {
  await startAt(page, level);
  await ownFrameClock(page);
  await holdDrawing(page);
  await page.addInitScript(() => void Object.assign(window, { frameMs: 0 }));
  await page.goto('/?quality=full&surprise=none');
  await atHome(page);
  const standing = [...places, ...FAR_AWAY].slice(0, hensIn(level));
  await page.evaluate(
    ({ chances, heading }) => {
      Object.assign(window, { realRandom: Math.random });
      Math.random = () => chances.shift() ?? heading;
    },
    {
      chances: standing.flatMap(([x, z]) => [
        0.5 + x! / (YARD.width - HEN_LENGTH),
        0.5 + z! / (YARD.length - HEN_LENGTH),
      ]),
      heading,
    },
  );
  await loaded(page);
  await placeByChance(page);
  for (const [at, hen] of (await state(page)).hens.entries()) {
    expect(hen.x).toBeCloseTo(standing[at]![0]!);
    expect(hen.z).toBeCloseTo(standing[at]![1]!);
    expect(hen).toHaveProperty('heading', expect.closeTo(heading * 2 * Math.PI));
  }
  const draw = (drawing: boolean) =>
    page.evaluate((drawing) => void Object.assign(window, { drawing }), drawing);
  await draw(true);
  await nextFrames(page);
  const picture = (await page.screenshot()).toString('base64');
  await draw(false);
  return { picture, hens: (await state(page)).hens };
}

const contrasts = (page: Page, yard: string, empty: string, hens: { x: number; y: number }[]) =>
  page.evaluate(
    async ({ yard, empty, hens }) => {
      const around = 22;
      const read = async (base64: string) => {
        const file = await (await fetch(`data:image/png;base64,${base64}`)).blob();
        const bitmap = await createImageBitmap(file);
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', {
          willReadFrequently: true,
        })!;
        context.drawImage(bitmap, 0, 0);
        return ({ x, y }: { x: number; y: number }) =>
          context.getImageData(
            Math.round(x) - around,
            Math.round(y) - around,
            2 * around,
            2 * around,
          ).data;
      };
      const linear = (value: number) =>
        value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      const mean = (values: number[]) => values.reduce((sum, one) => sum + one, 0) / values.length;
      const [withHens, without] = [await read(yard), await read(empty)];
      return hens.map((at) => {
        const [now, bare] = [withHens(at), without(at)];
        const hen: number[] = [];
        const ground: number[] = [];
        for (let i = 0; i < now.length; i += 4) {
          const [column, row] = [(i / 4) % (2 * around), Math.floor(i / 8 / around)];
          const away = Math.hypot(column - around, row - around);
          const [red, green, blue] = [0, 1, 2].map((c) => linear(now[i + c]! / 255));
          const bright = 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
          const changed = [0, 1, 2].reduce(
            (sum, c) => sum + Math.abs(now[i + c]! - bare[i + c]!),
            0,
          );
          if (away < 6 && changed > 24) hen.push(bright);
          else if (away > 10 && away < around && changed < 6) ground.push(bright);
        }
        const [one, other] = [mean(hen) + 0.05, mean(ground) + 0.05];
        return Math.max(one, other) / Math.min(one, other);
      });
    },
    { yard, empty, hens },
  );

for (const [level, sky] of ['day', 'evening', 'night'].map((sky, i) => [i + 1, sky] as const)) {
  test(`hens in the shade of trees and fence stand out from the ground, ${sky}`, async ({
    page,
    context,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await page.setViewportSize(PHONE);
    const { picture, hens } = await standStill(page, level, SHADED);
    const other = await context.newPage();
    await other.setViewportSize(PHONE);
    const empty = await standStill(other, level, []);
    const shaded = hens.slice(0, SHADED.length).map(({ screen }) => screen);
    const seen = await contrasts(page, picture, empty.picture, shaded);
    expect(seen).toHaveLength(SHADED.length);
    for (const contrast of seen) expect(contrast).toBeGreaterThanOrEqual(LEAST_CONTRAST);
    expect(problems).toEqual([]);
  });

  test(`a hen in the far left corner stands out whichever way she faces, ${sky}`, async ({
    page,
    context,
  }) => {
    test.slow();
    const problems = watchForProblems(page);
    await page.setViewportSize(PHONE);
    const empty = await standStill(page, level, []);
    for (const heading of HARDEST_TO_SEE) {
      const other = await context.newPage();
      await other.setViewportSize(PHONE);
      const { picture, hens } = await standStill(other, level, FAR_LEFT_CORNER, heading);
      const [seen] = await contrasts(page, picture, empty.picture, [hens[0]!.screen]);
      expect(seen, `heading ${heading}`).toBeGreaterThanOrEqual(LEAST_CONTRAST);
      await other.close();
    }
    expect(problems).toEqual([]);
  });
}

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [level, size, name, quality] of [
    [1, PHONE, 'day-375', 'full'],
    [1, WIDE, 'day-wide', 'full'],
    [2, PHONE, 'evening-375', 'full'],
    [2, WIDE, 'evening-wide', 'full'],
    [3, PHONE, 'night-375', 'full'],
    [3, WIDE, 'night-wide', 'full'],
    [3, PHONE, 'night-lighter-375', 'lighter'],
    [27, PHONE, 'night-30-hens', 'full'],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await startAt(page, level);
      await page.setViewportSize(size);
      await open(page, quality);
      await nextFrames(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  test('pictures lantern-close', async ({ page }) => {
    test.setTimeout(180_000);
    const problems = watchForProblems(page);
    await page.setViewportSize({ width: 2880, height: 1800 });
    const { picture } = await standStill(page, 3, [[1.3, 0.5]]);
    const { x, y } = (await state(page)).farmer.screen;
    expect(problems).toEqual([]);
    await page.setViewportSize({ width: 1020, height: 780 });
    await page.setContent(
      `<body style="margin:0;overflow:hidden"><img src="data:image/png;base64,${picture}"
        style="transform-origin:0 0;transform:scale(3) translate(${130 - x}px,${190 - y}px)"></body>`,
    );
    await evidence(page, 'lantern-close');
  });
});
