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
  evidence,
  frameTakes,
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
const CORNERS_PER_BLADE = 5;
const DRAWN = { timeout: 60_000 };
const HEN_IN_THE_GRASS = [
  [-3.9, -5],
  [3, 0],
  [3, 5],
  [0, 5],
  [3, -5],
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
      void main() {
        #include <begin_vertex>
        #include <project_vertex>
        standing = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        drawn = gl_Position;
      }`,
    attributes: { position: 3, bend: 2, rooted: 3, instanceMatrix: 16 },
    uniforms: {
      modelMatrix: new Matrix4().elements,
      viewMatrix: camera.matrixWorldInverse.elements,
      projectionMatrix: camera.projectionMatrix.elements,
      cameraPosition: camera.position.toArray(),
    },
    outputs: { standing: 3, drawn: 4 },
    vertices,
    winds,
  });
  return shown.map((values) =>
    tufts.map((tuft, i) => ({
      ...tuft,
      stands: new Vector3().fromArray(values, i * 7),
      drawn: new Vector3().fromArray(values, i * 7 + 3).divideScalar(values[i * 7 + 6]!),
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

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [name, size, level] of [
    ['grass-375', PHONE, 1],
    ['grass-wide', WIDE, 1],
    ['grass-evening', WIDE, 2],
    ['grass-night', WIDE, 3],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await page.addInitScript(
        ([key, kept]) => localStorage.setItem(key!, kept!),
        [SAVE_KEY, JSON.stringify({ level })],
      );
      await page.setViewportSize(size);
      await open(page, 'full');
      await nextFrames(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  test('pictures grass-close and grass-ring', async ({ page }) => {
    test.setTimeout(180_000);
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await page.setViewportSize({ width: 480, height: 300 });
    await open(page, 'full');
    await page.keyboard.press('p');
    await placeNextHens(page, HEN_IN_THE_GRASS);
    await page.getByRole('button', { name: 'Start from level 1' }).click();
    await placeByChance(page);
    await walkByKeys(page, 0);
    await frameTakes(page, 0);
    await page.setViewportSize({ width: 2880, height: 1800 });
    await expect.poll(async () => (await state(page)).width, DRAWN).toBe(2880);
    await nextFrames(page);
    const { rings, hens } = await state(page);
    expect(rings.white).toBe(0);
    const { x, y } = hens[0]!.screen;
    await closeUp(page, 'grass-ring', { x: x - 250, y: y - 150, width: 500, height: 300 });
    await closeUp(page, 'grass-close', { x: 1500, y: 1350, width: 1100, height: 450 });
    expect(problems).toEqual([]);
  });
});
