import { expect, test, type Page } from '@playwright/test';
import { Material, Matrix4 } from 'three';
import { createSway, type Wind } from '../../../src/farm/sway';
import { plantGarden, type Plant } from '../../../src/logic/hens/planting';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { GUST_SECONDS } from '../../../src/logic/hens/wind';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  frameTakes,
  hideTab,
  LOADED_WITHIN_MS,
  nextFrames,
  open,
  ownFrameClock,
  runSwayShader,
  skipDrawing,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };
const STONE_WITHIN_MS = 20_000;
const STONE_TEST_MS = LOADED_WITHIN_MS + 2 * STONE_WITHIN_MS + 10_000;

const wind = async (page: Page) => (await state(page)).wind;

const throwAStone = async (page: Page) => {
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(
    () => (JSON.parse(document.body.dataset.state!) as FarmState).running.length > 0,
    undefined,
    { polling: 'raf', timeout: STONE_WITHIN_MS },
  );
  await page.keyboard.up('ArrowUp');
};

const watchPrograms = (page: Page) =>
  page.addInitScript(() => {
    const blown = new Map<WebGLUniformLocation, WebGLProgram>();
    const winds = new Map<WebGLProgram, number>();
    const drawn: { on: 'screen' | 'shadow'; wind: number }[] = [];
    const watched = { linked: 0, drawn };
    Object.assign(window, { watched });
    let used: WebGLProgram | null = null;
    let target: WebGLFramebuffer | null = null;
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram, getUniformLocation, uniform1f, useProgram, bindFramebuffer } = gl;
    gl.linkProgram = function (program) {
      watched.linked++;
      linkProgram.call(this, program);
    };
    gl.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (name === 'windSeconds' && location) {
        blown.set(location, program);
        winds.set(program, NaN);
      }
      return location;
    };
    gl.uniform1f = function (location, value) {
      const program = location && blown.get(location);
      if (program) winds.set(program, value);
      uniform1f.call(this, location, value);
    };
    gl.useProgram = function (program) {
      used = program;
      useProgram.call(this, program);
    };
    gl.bindFramebuffer = function (where, buffer) {
      if (where !== this.READ_FRAMEBUFFER) target = buffer;
      bindFramebuffer.call(this, where, buffer);
    };
    for (const draw of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ] as const) {
      const real = gl[draw] as (...given: number[]) => void;
      gl[draw] = function (this: unknown, ...given: number[]) {
        const wind = used ? winds.get(used) : undefined;
        if (wind !== undefined) drawn.push({ on: target ? 'shadow' : 'screen', wind });
        real.apply(this, given);
      };
    }
  });

interface Watched {
  linked: number;
  drawn: { on: 'screen' | 'shadow'; wind: number }[];
}

const linked = (page: Page) =>
  page.evaluate(() => (window as unknown as { watched: Watched }).watched.linked);

async function plantsDrawn(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { watched: Watched }).watched.drawn.length = 0;
  });
  await frames(page, 2);
  return page.evaluate(() => (window as unknown as { watched: Watched }).watched.drawn);
}

async function tipsMoved(page: Page, plants: readonly Plant[], winds: readonly Wind[]) {
  const sway = createSway();
  const moved = await runSwayShader(page, {
    sway,
    material: sway.look(new Material()),
    vertexShader: `
      in vec3 position;
      uniform mat4 modelMatrix;
      out vec3 moved;
      void main() {
        #include <begin_vertex>
        moved = transformed - position;
        gl_Position = vec4(0.0);
      }`,
    attributes: { position: 3, bend: 2, rooted: 3 },
    uniforms: { modelMatrix: new Matrix4().elements },
    outputs: { moved: 3 },
    vertices: plants.flatMap(({ x, z, height, sway }) => [x, height, z, 1, 1, x, z, sway]),
    winds,
  });
  return moved.map((values) =>
    plants.map((_, i) => ({ x: values[i * 3]!, z: values[i * 3 + 2]! })),
  );
}

test('the wind moves no plant further than its sway, however long and hard it blows', async ({
  page,
}) => {
  const plants = Object.values(plantGarden()).flat();
  const moments = Array.from({ length: 80 }, (_, i) => ({
    seconds: i * 7.3,
    gust: i % 4 === 0 ? null : (i % 20) / 5,
  }));
  const shares = (await tipsMoved(page, plants, moments)).flatMap((tips) =>
    tips.map(({ x, z }, i) => Math.hypot(x, z) / plants[i]!.sway),
  );
  const most = shares.reduce((one, other) => Math.max(one, other), 0);
  expect(most).toBeGreaterThan(0.6);
  expect(most).toBeLessThanOrEqual(1);
});

test('a gust reaches a downwind plant later than an upwind one and leaves both in the end', async ({
  page,
}) => {
  const { trees } = plantGarden();
  const byWind = [...trees].sort((one, other) => one.x - other.x);
  const plants = [byWind[0]!, byWind.at(-1)!];
  const every = 0.05;
  const gusts = Array.from({ length: GUST_SECONDS.over / every + 1 }, (_, i) => i * every);
  const [calm, ...blown] = await tipsMoved(page, plants, [
    { seconds: 5, gust: null },
    ...gusts.map((gust) => ({ seconds: 5, gust })),
  ]);
  const reached = plants.map(({ sway }, i) =>
    blown.map((tips) => Math.hypot(tips[i]!.x - calm![i]!.x, tips[i]!.z - calm![i]!.z) > sway / 10),
  );
  const [upwind, downwind] = reached.map((felt) => felt.indexOf(true) * every);
  expect(upwind).toBeGreaterThan(0);
  expect(downwind).toBeGreaterThan(upwind! + 0.5);
  expect(reached.map((felt) => felt.at(-1))).toEqual([false, false]);
});

test('the wind blows on every plant and its shadow, waits while paused and goes on', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await skipDrawing(page);
  await watchPrograms(page);
  await page.setViewportSize(PHONE);
  await open(page, 'full');
  const before = await wind(page);
  await frameTakes(page, 100);
  await expect.poll(async () => (await wind(page)).seconds).toBeGreaterThan(before.seconds + 1);
  expect((await wind(page)).strength).not.toBe(before.strength);

  for (const stop of [() => page.keyboard.press('p'), () => hideTab(page, true)]) {
    await stop();
    await expect.poll(async () => (await state(page)).name).toBe('Paused');
    await hideTab(page, false);
    const paused = await wind(page);
    await frames(page, 5);
    const drawn = await plantsDrawn(page);
    expect(await wind(page)).toEqual(paused);
    expect(new Set(drawn.map(({ on }) => on))).toEqual(new Set(['shadow', 'screen']));
    for (const plant of drawn) expect(plant.wind).toBeCloseTo(paused.seconds, 3);
    await frameTakes(page, 10);
    await page.keyboard.press('p');
    await expect.poll(async () => (await wind(page)).seconds).toBeGreaterThan(paused.seconds);
    expect((await wind(page)).seconds).toBeLessThan(paused.seconds + 1);
  }
  expect(problems).toEqual([]);
});

test('a stone at night is heard and needs no shader that was not built while loading', async ({
  page,
}) => {
  test.setTimeout(STONE_TEST_MS);
  const problems = watchForProblems(page);
  await page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level: 3 })],
  );
  await ownFrameClock(page);
  await skipDrawing(page);
  await watchPrograms(page);
  await page.setViewportSize(PHONE);
  await open(page, 'full', 'stone');
  const whileLoading = await linked(page);
  expect(whileLoading).toBeGreaterThan(0);
  expect(await state(page)).toMatchObject({ sky: 'night', lastSound: 'press' });
  await frameTakes(page, 50);
  await throwAStone(page);
  expect((await state(page)).lastSound).toBe('stone');
  await page.waitForFunction(
    () => (JSON.parse(document.body.dataset.state!) as FarmState).surprise === null,
    undefined,
    { polling: 'raf', timeout: STONE_WITHIN_MS },
  );
  expect(await linked(page)).toBe(whileLoading);
  expect(problems).toEqual([]);
});

test('a stone still scatters the hens when no sound could be loaded', async ({ page }) => {
  test.setTimeout(STONE_TEST_MS);
  const thrown: Error[] = [];
  page.on('pageerror', (error) => thrown.push(error));
  await page.route('**/*.wav', (route) => route.abort());
  await ownFrameClock(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'lighter', 'stone');
  await frameTakes(page, 50);
  await throwAStone(page);
  expect(thrown).toEqual([]);
});

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [name, size] of [
    ['garden-375', PHONE],
    ['garden-wide', WIDE],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await page.setViewportSize(size);
      await open(page, 'full');
      await nextFrames(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }
});
