import { expect, test, type Page } from '@playwright/test';
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3, type Material } from 'three';
import { createGrass } from '../../../src/farm/grass';
import { createSway, type Wind } from '../../../src/farm/sway';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { plantGarden } from '../../../src/logic/hens/planting';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { GUST_SECONDS } from '../../../src/logic/hens/wind';
import { watchForProblems } from '../support';
import {
  drawNow,
  evidence,
  frameTakes,
  holdDrawing,
  nextFrames,
  open,
  ownFrameClock,
  placeByChance,
  placeNextHens,
  runSwayShader,
  state,
  walkByKeys,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };
const WINDOWS = [PHONE, { width: 667, height: 375 }, { width: 768, height: 1024 }, WIDE];
const RING_HEIGHT = 0.02;
const RING_RADIUS = 0.51;
const CORNERS_PER_BLADE = 5;
const DRAWN = { timeout: 60_000 };
const HEN_IN_THE_GRASS = [
  [3.8, -4.7],
  [-3, 0],
  [3, 5],
  [0, 3],
  [-3, -5],
];
const { tuftsOutside, tuftsInside } = plantGarden();

type Clip = { x: number; y: number; width: number; height: number };

const closeUp = (page: Page, name: string, clip: Clip) =>
  page.screenshot({ path: `${process.env.EVIDENCE_DIR}/${name}.jpg`, quality: 90, clip });

function cameraOf({ width, height }: { width: number; height: number }) {
  const framing = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(framing.position);
  camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
  camera.updateMatrixWorld();
  return camera;
}

interface Tip {
  root: Vector3;
  reach: number;
  stands: Vector3;
  drawn: Vector3;
  shaded: Vector3;
}

async function bladeTips(
  page: Page,
  where: 'outside' | 'inside',
  camera: PerspectiveCamera,
  winds: readonly Wind[],
): Promise<Tip[][]> {
  const sway = createSway();
  const grass = createGrass(tuftsOutside, tuftsInside, sway);
  const mesh = grass.object.children[where === 'outside' ? 0 : 1] as InstancedMesh;
  const { position, bend, rooted } = mesh.geometry.attributes;
  const matrix = new Matrix4();
  const tufts: Pick<Tip, 'root' | 'reach'>[] = [];
  const vertices: number[] = [];
  for (let tuft = 0; tuft < mesh.count; tuft++) {
    mesh.getMatrixAt(tuft, matrix);
    const radius = new Vector3().setFromMatrixScale(matrix).x;
    const root = new Vector3().setFromMatrixPosition(matrix);
    for (let i = CORNERS_PER_BLADE - 1; i < position!.count; i += CORNERS_PER_BLADE) {
      tufts.push({ root, reach: radius + rooted!.getZ(tuft) });
      vertices.push(
        ...new Vector3().fromBufferAttribute(position!, i),
        ...[bend!.getX(i), bend!.getY(i)],
        ...new Vector3().fromBufferAttribute(rooted!, tuft),
        ...matrix.elements,
      );
    }
  }
  const shown = await runSwayShader(page, {
    sway,
    material: mesh.material as Material,
    vertexShader: `
      in vec3 position;
      in mat4 instanceMatrix;
      uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
      uniform vec3 cameraPosition;
      out vec3 standing;
      out vec4 drawn;
      out vec3 shaded;
      #define USE_SHADOWMAP
      void main() {
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        standing = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        drawn = gl_Position;
        shaded = worldPosition.xyz;
      }`,
    attributes: { position: 3, bend: 2, rooted: 3, instanceMatrix: 16 },
    uniforms: {
      modelMatrix: new Matrix4().elements,
      viewMatrix: camera.matrixWorldInverse.elements,
      projectionMatrix: camera.projectionMatrix.elements,
      cameraPosition: camera.position.toArray(),
    },
    outputs: { standing: 3, drawn: 4, shaded: 3 },
    vertices,
    winds,
  });
  return shown.map((values) =>
    tufts.map((tuft, i) => ({
      ...tuft,
      stands: new Vector3().fromArray(values, i * 10),
      drawn: new Vector3().fromArray(values, i * 10 + 3).divideScalar(values[i * 10 + 6]!),
      shaded: new Vector3().fromArray(values, i * 10 + 7),
    })),
  );
}

test('grass inside the fence is seen where it stands but lies under every ring', async ({
  page,
}) => {
  for (const size of WINDOWS) {
    const camera = cameraOf(size);
    const winds = [
      { seconds: 5, gust: null },
      { seconds: 7, gust: 2 },
    ];
    for (const tips of await bladeTips(page, 'inside', camera, winds)) {
      const highest = Math.max(...tips.map(({ stands }) => stands.y));
      expect(highest).toBeGreaterThan(RING_HEIGHT);
      expect(highest).toBeLessThan(0.12);
      const depths = tips.map(({ drawn }) => drawn.clone().unproject(camera).y);
      expect(Math.max(...depths)).toBeLessThan(RING_HEIGHT);
      expect(Math.min(...depths)).toBeGreaterThan(0);
      const aside = tips.map(({ stands, drawn }) => {
        const seen = stands.clone().project(camera);
        return Math.hypot(seen.x - drawn.x, seen.y - drawn.y);
      });
      expect(Math.max(...aside)).toBeLessThan(1e-4);
    }
  }
});

test('a gust travels over the grass and bends no tuft out of its place', async ({ page }) => {
  const every = 0.25;
  const gusts = Array.from({ length: GUST_SECONDS.over / every + 1 }, (_, i) => i * every);
  const [calm, ...blown] = await bladeTips(page, 'outside', cameraOf(PHONE), [
    { seconds: 5, gust: null },
    ...gusts.map((gust) => ({ seconds: 5, gust })),
  ]);
  const bentBy = (side: -1 | 1) =>
    blown.map((tips) => {
      const moved = tips.flatMap(({ stands }, i) => {
        const before = calm![i]!.stands;
        return Math.sign(before.x) === side && Math.abs(before.x) > 5
          ? [stands.distanceTo(before)]
          : [];
      });
      return moved.reduce((sum, each) => sum + each, 0) / moved.length;
    });
  const upwind = bentBy(-1);
  const downwind = bentBy(1);
  const most = Math.max(...upwind);
  expect(most).toBeGreaterThan(0.03);
  const feltAt = (bent: number[]) => bent.findIndex((metres) => metres > most / 4) * every;
  expect(feltAt(upwind)).toBeGreaterThan(0);
  expect(feltAt(downwind)).toBeGreaterThan(feltAt(upwind) + 0.5);
  expect(Math.max(upwind.at(-1)!, downwind.at(-1)!)).toBeLessThan(most / 10);

  const outOfPlace = blown.flat().filter(({ root, reach, stands }) => {
    return Math.hypot(stands.x - root.x, stands.z - root.z) > reach + 1e-5;
  });
  expect(outOfPlace.length).toBe(0);
});

test('blades lie in the shade that falls on the ground under them', async ({ page }) => {
  for (const where of ['outside', 'inside'] as const) {
    const [tips] = await bladeTips(page, where, cameraOf(PHONE), [{ seconds: 5, gust: null }]);
    const apart = tips!.map(({ stands, shaded }) =>
      shaded.distanceTo(new Vector3(stands.x, 0, stands.z)),
    );
    expect(Math.max(...apart)).toBeLessThan(1e-5);
  }
});

type Patch = 'outside' | 'inside';

const grassCanBeHidden = (page: Page) =>
  page.addInitScript(
    ([outside, inside]) => {
      const gl = WebGL2RenderingContext.prototype;
      const draw = gl.drawElementsInstanced;
      gl.drawElementsInstanced = function (mode, corners, type, from, count) {
        const { hidden } = window as unknown as { hidden?: string };
        const patch = { [outside]: 'outside', [inside]: 'inside' }[count];
        if (!patch || patch !== hidden) draw.call(this, mode, corners, type, from, count);
      };
    },
    [tuftsOutside.length, tuftsInside.length] as const,
  );

async function pictureWithout(page: Page, hidden: Patch | 'nothing') {
  await page.evaluate((patch) => Object.assign(window, { hidden: patch }), hidden);
  await drawNow(page, 20);
  return (await page.screenshot()).toString('base64');
}

const againstTheGround = (page: Page, pictures: [string, string]) =>
  page.evaluate(async (pictures) => {
    const [grass, ground] = await Promise.all(
      pictures.map(async (picture) => {
        const bytes = await (await fetch(`data:image/png;base64,${picture}`)).blob();
        const image = await createImageBitmap(bytes);
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      }),
    );
    const linear = (value: number) => (value / 255) ** 2.2;
    const light = (data: Uint8ClampedArray, i: number) =>
      0.2126 * linear(data[i]!) + 0.7152 * linear(data[i + 1]!) + 0.0722 * linear(data[i + 2]!);
    const covered = Array.from({ length: grass!.length / 4 }, (_, i) => i * 4).filter((i) =>
      [0, 1, 2].some((channel) => Math.abs(grass![i + channel]! - ground![i + channel]!) > 4),
    );
    const sum = (data: Uint8ClampedArray) => covered.reduce((all, i) => all + light(data, i), 0);
    return { pixels: covered.length, brightness: sum(grass!) / sum(ground!) };
  }, pictures);

for (const [light, level] of [
  ['by day', 1],
  ['in the evening', 2],
  ['at night', 3],
] as const) {
  test(`grass can be seen and is about as bright as its ground ${light}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.addInitScript(
      ([key, kept]) => localStorage.setItem(key!, kept!),
      [SAVE_KEY, JSON.stringify({ level })],
    );
    await page.setViewportSize(PHONE);
    await page.clock.install();
    await grassCanBeHidden(page);
    await holdDrawing(page);
    await open(page, 'full');
    await page.clock.pauseAt(Date.now() + 60_000);
    await page.keyboard.press('p');
    await page.clock.runFor(50);
    const all = await pictureWithout(page, 'nothing');
    for (const [patch, fewestPixels, darkest, brightest] of [
      ['outside', 9000, 0.9, 1.6],
      ['inside', 1200, 0.75, 1.3],
    ] as const) {
      const seen = await againstTheGround(page, [all, await pictureWithout(page, patch)]);
      expect(seen.pixels).toBeGreaterThan(fewestPixels);
      expect(seen.brightness).toBeGreaterThan(darkest);
      expect(seen.brightness).toBeLessThan(brightest);
    }
    expect(problems).toEqual([]);
  });
}

async function drawFromNowOn(page: Page) {
  await page.evaluate(() => Object.assign(window, { drawing: true }));
  await nextFrames(page);
}

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [name, size, level, quality] of [
    ['grass-375', PHONE, 1, 'full'],
    ['grass-wide', WIDE, 1, 'full'],
    ['grass-evening', WIDE, 2, 'full'],
    ['grass-night', WIDE, 3, 'full'],
    ['grass-lighter-375', PHONE, 1, 'lighter'],
    ['grass-lighter-wide', WIDE, 1, 'lighter'],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await page.addInitScript(
        ([key, kept]) => localStorage.setItem(key!, kept!),
        [SAVE_KEY, JSON.stringify({ level })],
      );
      await page.setViewportSize(size);
      await holdDrawing(page);
      await open(page, quality);
      await drawFromNowOn(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  test('pictures grass-close and grass-ring', async ({ page }) => {
    test.setTimeout(180_000);
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await holdDrawing(page);
    await page.setViewportSize({ width: 480, height: 300 });
    await open(page, 'full');
    await page.keyboard.press('p');
    await placeNextHens(page, HEN_IN_THE_GRASS);
    await page.getByRole('button', { name: 'Start from level 1' }).click();
    await placeByChance(page);
    await expect(async () => {
      await walkByKeys(page, 0);
      await frameTakes(page, 0);
      const [hen] = (await state(page)).hens;
      const underRing = tuftsInside.filter(
        ({ x, z }) =>
          x > hen!.x - 0.2 && Math.abs(Math.hypot(x - hen!.x, z - hen!.z) - RING_RADIUS) < 0.1,
      );
      if (underRing.length < 3) await frameTakes(page, 1000 / 60);
      expect(underRing.length).toBeGreaterThanOrEqual(3);
    }).toPass({ timeout: 90_000 });
    await page.setViewportSize({ width: 2880, height: 1800 });
    await expect.poll(async () => (await state(page)).width, DRAWN).toBe(2880);
    await drawFromNowOn(page);
    const { rings, hens } = await state(page);
    expect(rings.white).toBe(0);
    const { x, y } = hens[0]!.screen;
    await closeUp(page, 'grass-ring', { x: x - 250, y: y - 150, width: 500, height: 300 });
    await closeUp(page, 'grass-close', { x: x - 450, y: y - 250, width: 1100, height: 500 });
    expect(problems).toEqual([]);
  });
});
