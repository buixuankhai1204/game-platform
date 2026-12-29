import { expect, test, type Page } from '@playwright/test';
import type { InstancedMesh, Object3D, Scene } from 'three';
import { FRIGHT_SPEED, YARD } from '../../../src/logic/hens/rules';
import type { Spot } from '../../../src/logic/hens/steering';
import { watchForProblems } from '../support';
import {
  evidence,
  frameTakes,
  open,
  ownFrameClock,
  placeNextHens,
  skipDrawing,
  state,
  type FarmState,
} from './support';

interface DrawnFrame {
  milliseconds: number;
  running: number[];
  hens: Spot[];
  headings: number[];
}

type Watched = Window & { scene: Scene; drawnFrames: DrawnFrame[]; frameMs: number };

const DRAWING = !!process.env.EVIDENCE_DIR;
const HENS_BY_THE_FENCE = [
  [3.4, 1],
  [2.6, 1.7],
  [3.5, 2.4],
  [2.4, 2.8],
  [3.4, 3.6],
];
const SEED = 3;
const FRAME_MS = 25;
const FRAME_MS_BEFORE_LANDING = 100;
const FRAMES_BETWEEN = 4;
const PICTURES = 12;
const FIRST_FRAMES = 8;
const FRAMES_TO_A_LANDING = 100;
const LEAST_STRIDE = (FRIGHT_SPEED * FRAME_MS) / 1000 / 2;
const BESIDE_FENCE = YARD.width / 2 - 1;
const TIME_TO_DRAW_MS = 400_000;
const CLIP = { x: 368, y: 330, width: 400, height: 460 };
const SHOWN = { width: 300, height: 345 };

const keepScene = (page: Page) =>
  page.addInitScript(() => {
    const tools = new EventTarget();
    tools.addEventListener('observe', (event) => {
      const seen = (event as CustomEvent<Partial<Scene>>).detail;
      if (seen.isScene) Object.assign(window, { scene: seen });
    });
    Object.assign(window, { __THREE_DEVTOOLS__: tools });
  });

const watchDrawnHens = (page: Page) =>
  page.evaluate(() => {
    const watched = window as unknown as Watched;
    const drawnFrames: DrawnFrame[] = [];
    Object.assign(watched, { drawnFrames });
    const instanced = (each: Object3D) => (each as InstancedMesh).isInstancedMesh;
    let bodies: InstancedMesh | undefined;
    watched.scene.traverse((each) => {
      if (each.children.length === 4 && each.children.every(instanced)) {
        bodies = each.children[0] as InstancedMesh;
      }
    });
    new MutationObserver(() => {
      const { milliseconds, running, hens }: FarmState = JSON.parse(document.body.dataset.state!);
      const at = bodies!.instanceMatrix.array;
      const headings = hens.map((_, i) => Math.atan2(-at[i * 16 + 2]!, at[i * 16]!));
      if (milliseconds === drawnFrames.at(-1)?.milliseconds) return;
      drawnFrames.push({ milliseconds, running, hens, headings });
    }).observe(document.body, { attributeFilter: ['data-state'] });
  });

const alwaysExactFrames = (page: Page) =>
  page.addInitScript((frameMs) => Object.assign(window, { frameMs }), FRAME_MS);

const chanceFrom = (page: Page, seed: number) =>
  page.evaluate((from) => {
    let now = from;
    Math.random = () => {
      now = (now * 1664525 + 1013904223) % 4294967296;
      return now / 4294967296;
    };
  }, seed);

const runFrames = (page: Page, most: number, frameMs = FRAME_MS, untilTheyRun = false) =>
  page.evaluate(
    ({ most, untilTheyRun, frameMs }) =>
      new Promise<void>((done) => {
        let left = most;
        const next = () => {
          const { running }: FarmState = JSON.parse(document.body.dataset.state!);
          const goesOn = left-- > 0 && !(untilTheyRun && running.length > 0);
          Object.assign(window, { frameMs: goesOn ? frameMs : 0 });
          requestAnimationFrame(goesOn ? next : () => requestAnimationFrame(() => done()));
        };
        requestAnimationFrame(next);
      }),
    { most, untilTheyRun, frameMs },
  );

const angleBetween = (a: number, b: number) => Math.acos(Math.min(Math.cos(a - b), 1));

function runningStrides(frames: readonly DrawnFrame[]) {
  return frames.slice(1).flatMap((frame, at) => {
    const last = frames[at]!;
    return last.running
      .filter((id) => frame.running.includes(id))
      .map((id) => {
        const { x, z } = frame.hens[id]!;
        const [dx, dz] = [x - last.hens[id]!.x, z - last.hens[id]!.z];
        const way = Math.atan2(dx, dz);
        const off = angleBetween(frame.headings[id]!, way);
        return { id, x, way, off, length: Math.hypot(dx, dz) };
      })
      .filter(({ length }) => length > LEAST_STRIDE);
  });
}

const numbered = (pictures: readonly string[]) => `
  <body style="margin:0;display:grid;grid-template-columns:repeat(4,${SHOWN.width}px)">
    ${pictures
      .map(
        (picture, at) => `<div style="position:relative;height:${SHOWN.height}px">
          <img width="${SHOWN.width}" src="data:image/jpeg;base64,${picture}">
          <b style="position:absolute;left:8px;top:4px;font:bold 36px sans-serif;color:white">
            ${at + 1}
          </b>
        </div>`,
      )
      .join('')}
  </body>`;

test('hens scattered by a fence are drawn facing the way they run', async ({ page }) => {
  test.slow();
  if (DRAWING) test.setTimeout(TIME_TO_DRAW_MS);
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await alwaysExactFrames(page);
  await keepScene(page);
  if (!DRAWING) await skipDrawing(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, DRAWING ? 'full' : 'lighter', 'stone');
  await page.keyboard.press('p');
  await frameTakes(page, 0);
  await placeNextHens(page, HENS_BY_THE_FENCE);
  await page.getByRole('button', { name: 'Start from level 1' }).click();
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await chanceFrom(page, SEED);
  await page.keyboard.down('ArrowLeft');
  await runFrames(page, FRAMES_TO_A_LANDING, FRAME_MS_BEFORE_LANDING, true);
  expect((await state(page)).running.length).toBeGreaterThanOrEqual(3);
  await page.keyboard.up('ArrowLeft');
  await watchDrawnHens(page);
  const pictures: string[] = [];
  if (!DRAWING) await runFrames(page, PICTURES * FRAMES_BETWEEN);
  while (DRAWING && pictures.length < PICTURES) {
    await runFrames(page, FRAMES_BETWEEN);
    const picture = await page.screenshot({ clip: CLIP, type: 'jpeg', quality: 85 });
    pictures.push(picture.toString('base64'));
  }
  const frames = await page.evaluate(() => (window as unknown as Watched).drawnFrames);
  expect(frames.length).toBeGreaterThanOrEqual(PICTURES * FRAMES_BETWEEN);
  const strides = runningStrides(frames.slice(FIRST_FRAMES));
  const byTheFence = strides.filter(({ x }) => x > BESIDE_FENCE);
  const turned = byTheFence.some(({ id, way }) =>
    byTheFence.some((other) => other.id === id && angleBetween(way, other.way) > Math.PI / 4),
  );
  expect(turned).toBe(true);
  const sideways = strides.filter(({ off }) => off > Math.PI / 4);
  expect(sideways.length / strides.length).toBeLessThanOrEqual(0.05);
  if (DRAWING) {
    await page.setViewportSize({ width: 4 * SHOWN.width, height: 3 * SHOWN.height });
    await page.setContent(numbered(pictures));
    await evidence(page, 'running-near-fence');
  }
  expect(problems).toEqual([]);
});
