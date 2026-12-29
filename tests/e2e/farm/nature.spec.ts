import { expect, test, type Page } from '@playwright/test';
import { Material, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { createSway } from '../../../src/farm/sway';
import { plantGarden, type Plant } from '../../../src/logic/hens/planting';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { GUST_SECONDS } from '../../../src/logic/hens/wind';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  frameTakes,
  hideTab,
  nextFrames,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };
const STONE_TAKES = { timeout: 20_000 };

type Windy = FarmState & { wind: { seconds: number; strength: number } };

const wind = async (page: Page) => ((await state(page)) as Windy).wind;

const throwAStone = async (page: Page) => {
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await state(page)).running.length, STONE_TAKES).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
};

const watchPrograms = (page: Page) =>
  page.addInitScript(() => {
    const swaying = new Map<WebGLUniformLocation, number>();
    const watched = { linked: 0, swaying };
    Object.assign(window, { watched });
    const { linkProgram, getUniformLocation, uniform1f } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      watched.linked++;
      linkProgram.call(this, program);
    };
    WebGL2RenderingContext.prototype.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (name === 'windSeconds' && location) swaying.set(location, NaN);
      return location;
    };
    WebGL2RenderingContext.prototype.uniform1f = function (location, value) {
      if (location && swaying.has(location)) swaying.set(location, value);
      uniform1f.call(this, location, value);
    };
  });

const watched = (page: Page) =>
  page.evaluate(() => {
    const { linked, swaying } = (
      window as unknown as { watched: { linked: number; swaying: Map<unknown, number> } }
    ).watched;
    return { linked, blown: [...swaying.values()] };
  });

interface Moment {
  seconds: number;
  gust: number | null;
}

async function tipsMoved(page: Page, plants: readonly Plant[], moments: readonly Moment[]) {
  const sway = createSway();
  const shader = {
    uniforms: {} as Record<string, { value: number }>,
    vertexShader: `
      in vec3 position;
      uniform mat4 modelMatrix;
      out vec3 moved;
      void main() {
        #include <begin_vertex>
        moved = transformed - position;
        gl_Position = vec4(0.0);
      }`,
  };
  sway
    .look(new Material())
    .onBeforeCompile(
      shader as unknown as WebGLProgramParametersWithUniforms,
      null as unknown as WebGLRenderer,
    );
  const winds = moments.map((moment) => {
    sway.blow(moment);
    return Object.entries(shader.uniforms).map(([name, { value }]) => [name, value] as const);
  });
  const vertices = plants.flatMap(({ x, z, height, sway }) => [x, height, z, 1, 1, x, z, sway]);
  return page.evaluate(
    ({ source, winds, vertices, count }) => {
      const gl = document.createElement('canvas').getContext('webgl2')!;
      const program = gl.createProgram();
      for (const [type, text] of [
        [gl.VERTEX_SHADER, source],
        [gl.FRAGMENT_SHADER, '#version 300 es\nvoid main() {}'],
      ] as const) {
        const part = gl.createShader(type)!;
        gl.shaderSource(part, text);
        gl.compileShader(part);
        gl.attachShader(program, part);
      }
      gl.transformFeedbackVaryings(program, ['moved'], gl.SEPARATE_ATTRIBS);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'not linked');
      }
      gl.useProgram(program);
      gl.enable(gl.RASTERIZER_DISCARD);
      const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'modelMatrix'), false, identity);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      for (const [name, size, from] of [
        ['position', 3, 0],
        ['bend', 2, 3],
        ['rooted', 3, 5],
      ] as const) {
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, 32, from * 4);
      }
      const moved = new Float32Array(count * 3);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, moved.byteLength, gl.STREAM_READ);
      return winds.map((wind) => {
        for (const [name, value] of wind) {
          gl.uniform1f(gl.getUniformLocation(program, name), value);
        }
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, moved);
        return Array.from({ length: count }, (_, i) => ({
          x: moved[i * 3]!,
          z: moved[i * 3 + 2]!,
        }));
      });
    },
    {
      source: `#version 300 es\n#define attribute in\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        'vec3 transformed = position;',
      ),
      winds,
      vertices,
      count: plants.length,
    },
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
  await watchPrograms(page);
  await skipDrawing(page);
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
    expect(await wind(page)).toEqual(paused);
    const { blown } = await watched(page);
    const shown = blown.filter((seconds) => Math.abs(seconds - paused.seconds) < 0.001);
    expect(shown.length).toBeGreaterThan(1);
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
  const problems = watchForProblems(page);
  await page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level: 3 })],
  );
  await ownFrameClock(page);
  await watchPrograms(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'full', 'stone');
  const { linked } = await watched(page);
  expect(linked).toBeGreaterThan(0);
  expect(await state(page)).toMatchObject({ sky: 'night', lastSound: null });
  await frameTakes(page, 50);
  await throwAStone(page);
  expect((await state(page)).lastSound).toBe('stone');
  await expect.poll(async () => (await state(page)).surprise, STONE_TAKES).toBeNull();
  expect((await watched(page)).linked).toBe(linked);
  expect(problems).toEqual([]);
});

test('a stone still scatters the hens when no sound could be loaded', async ({ page }) => {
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
