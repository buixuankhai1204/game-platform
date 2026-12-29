import { expect, test, type Page } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { CHILD_HAND, CHILD_HEIGHT, STONE_SECONDS } from '../../../src/logic/hens/surprises';
import { watchForProblems } from '../support';
import {
  evidence,
  frameTakes,
  nextFrames,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const SIDEWAYS = { width: 667, height: 375 };
const WIDE = { width: 1440, height: 900 };
const WINDOWS = [PHONE, SIDEWAYS, { width: 768, height: 1024 }, WIDE];
const HAND_ROOM = 0.1;
const STEP_SECONDS = 0.3;
const DRAWN_WITHIN_MS = 120_000;

interface Picture {
  label: string;
  image: string;
}

const startTimer = async (page: Page) => {
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await state(page)).milliseconds).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
};

const until = (page: Page, seconds: number) =>
  page.waitForFunction(
    (from) => {
      const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
      return surprise !== null && surprise.seconds >= from;
    },
    seconds,
    { polling: 'raf' },
  );

function onScreen({ width, height }: typeof PHONE, x: number, y: number, z: number) {
  const { position, target } = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(position);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const at = new Vector3(x, y, z).project(camera);
  return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
}

for (const size of WINDOWS) {
  test(`the child shows from raised hand to feet at ${size.width} by ${size.height}`, async ({
    page,
  }) => {
    const problems = watchForProblems(page);
    await skipDrawing(page);
    await page.setViewportSize(size);
    await open(page, 'lighter', 'stone');
    await startTimer(page);
    await until(page, STONE_SECONDS.stands);
    await page.keyboard.press('p');
    const { x, z, screen } = (await state(page)).surprise!.child!;
    const feet = onScreen(size, x, 0, z);
    expect(feet.x).toBeCloseTo(screen.x, 1);
    expect(feet.y).toBeCloseTo(screen.y, 1);
    expect(feet.y).toBeLessThan(size.height);
    const top = Math.max(CHILD_HEIGHT, CHILD_HAND.height + HAND_ROOM);
    expect(onScreen(size, x, top, z).y).toBeGreaterThan(keptClear(size.width, size.height));
    expect(problems).toEqual([]);
  });
}

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  const drawWhenAsked = (page: Page) =>
    page.addInitScript(() => {
      const asked = Object.assign(window, { drawing: true });
      const context = WebGL2RenderingContext.prototype;
      const { drawArrays, drawElements, drawElementsInstanced } = context;
      context.drawArrays = function (...of) {
        if (asked.drawing) drawArrays.apply(this, of);
      };
      context.drawElements = function (...of) {
        if (asked.drawing) drawElements.apply(this, of);
      };
      context.drawElementsInstanced = function (...of) {
        if (asked.drawing) drawElementsInstanced.apply(this, of);
      };
    });

  const openDrawn = async (page: Page) => {
    await page.goto('/?quality=full&surprise=stone');
    await expect
      .poll(async () => (await state(page)).name, { timeout: DRAWN_WITHIN_MS })
      .toBe('Playing');
  };

  const drawing = (page: Page, wanted: boolean) =>
    page.evaluate((value) => Object.assign(window, { drawing: value }), wanted);

  const stopAt = (page: Page, seconds: number) =>
    page.waitForFunction(
      (from) => {
        const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
        const reached = surprise !== null && surprise.seconds >= from;
        if (reached) Object.assign(window, { frameMs: 0 });
        return reached;
      },
      seconds,
      { polling: 'raf' },
    );

  const drawnAt = async (page: Page, seconds: number) => {
    await drawing(page, false);
    await frameTakes(page, 25);
    await stopAt(page, seconds);
    await drawing(page, true);
    await nextFrames(page);
  };

  for (const [size, level, throwing, landing] of [
    [PHONE, 1, 'child-throw-375', 'child-dust-375'],
    [PHONE, 2, 'child-throw-evening', 'child-dust-evening'],
    [PHONE, 3, 'child-throw-night', 'child-dust-night'],
    [SIDEWAYS, 1, 'child-throw-sideways', 'child-dust-sideways'],
    [WIDE, 1, 'child-throw-wide', 'child-dust-wide'],
  ] as const) {
    test(`pictures ${throwing}`, async ({ page }) => {
      test.setTimeout(240_000);
      const problems = watchForProblems(page);
      await ownFrameClock(page);
      await drawWhenAsked(page);
      await page.addInitScript(
        ([key, kept]) => localStorage.setItem(key!, kept!),
        [SAVE_KEY, JSON.stringify({ level })],
      );
      await page.setViewportSize(size);
      await openDrawn(page);
      await startTimer(page);
      await drawnAt(page, 2.45);
      await evidence(page, throwing);
      await drawnAt(page, 2.9);
      await evidence(page, landing);
      expect(problems).toEqual([]);
    });
  }

  const image = (data: string, wide: number) =>
    `<img src="data:image/png;base64,${data}" width="${wide}" style="display:block">`;

  const showSheet = (page: Page, pictures: Picture[], columns: number, wide: number) =>
    page.setContent(
      `<body style="margin:0;display:grid;grid-template-columns:repeat(${columns},${wide}px);font:16px sans-serif">${pictures
        .map(({ label, image: data }) => `<div>${image(data, wide)}${label}</div>`)
        .join('')}</body>`,
    );

  for (const [name, size, from] of [
    ['child-comes-wide', WIDE, 0],
    ['child-comes-375', PHONE, 0],
    ['child-goes-wide', WIDE, 3.45],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.setTimeout(400_000);
      const problems = watchForProblems(page);
      await ownFrameClock(page);
      await drawWhenAsked(page);
      await page.setViewportSize(size);
      await openDrawn(page);
      const pictures: Picture[] = [];
      for (const stand of [0.25, 0.75]) {
        await page.evaluate((chance) => void (Math.random = () => chance), stand);
        if (pictures.length === 0) await startTimer(page);
        for (let step = 0; step < 8; step++) {
          await drawnAt(page, from + step * 0.1);
          const { seconds, child } = (await state(page)).surprise!;
          const { x, y } = child!.screen;
          const left = Math.min(Math.max(x - 75, 0), size.width - 150);
          const clip = { x: left, y: Math.max(y - 100, 0), width: 150, height: 150 };
          const label = `${pictures.length + 1}: ${seconds.toFixed(2)} s`;
          const shot = (await page.screenshot({ clip })).toString('base64');
          pictures.push({ label, image: shot });
        }
        await drawing(page, false);
        await frameTakes(page, 25);
        await expect
          .poll(async () => (await state(page)).surprise, { timeout: DRAWN_WITHIN_MS })
          .toBeNull();
      }
      expect(problems).toEqual([]);
      await page.setViewportSize({ width: 1600, height: 445 });
      await showSheet(page, pictures, 8, 200);
      await evidence(page, name);
    });
  }

  test('pictures of the child close by and step by step', async ({ page }) => {
    test.setTimeout(240_000);
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await drawWhenAsked(page);
    await page.setViewportSize({ width: 1920, height: 1200 });
    await openDrawn(page);
    await startTimer(page);
    const shot = async (wide: number, tall: number) => {
      const { x, y } = (await state(page)).surprise!.child!.screen;
      const clip = { x: x - wide / 2, y: Math.max(y - tall * 0.85, 0), width: wide, height: tall };
      return (await page.screenshot({ clip })).toString('base64');
    };
    const pictures: Picture[] = [];
    let close = '';
    for (let step = 0; step * STEP_SECONDS < STONE_SECONDS.gone; step++) {
      const seconds = step * STEP_SECONDS;
      await drawnAt(page, seconds);
      pictures.push({ label: `${step + 1}: ${seconds.toFixed(1)} s`, image: await shot(170, 170) });
      if (step === 6) close = await shot(195, 165);
    }
    expect(problems).toEqual([]);
    await page.setViewportSize({ width: 780, height: 660 });
    await page.setContent(`<body style="margin:0">${image(close, 780)}</body>`);
    await evidence(page, 'child-close');
    await page.setViewportSize({ width: 1250, height: 830 });
    await showSheet(page, pictures, 5, 250);
    await evidence(page, 'child-steps');
  });
});
