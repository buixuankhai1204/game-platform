import { expect, test, type Page } from '@playwright/test';
import {
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Vector3,
  type Material,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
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
  const shader = {
    uniforms: {} as Record<string, { value: number }>,
    fragmentShader: '',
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
  };
  (mesh.material as Material).onBeforeCompile(
    shader as unknown as WebGLProgramParametersWithUniforms,
    null as unknown as WebGLRenderer,
  );
  const blown = winds.map((wind) => {
    sway.blow(wind);
    return Object.entries(shader.uniforms).map(([name, { value }]) => [name, value] as const);
  });
  const matrix = new Matrix4();
  const tufts: Pick<Tip, 'root' | 'reach'>[] = [];
  const vertices: number[] = [];
  for (let tuft = 0; tuft < mesh.count; tuft++) {
    mesh.getMatrixAt(tuft, matrix);
    const radius = new Vector3().setFromMatrixScale(matrix).x;
    const planted = {
      root: new Vector3().setFromMatrixPosition(matrix),
      reach: radius + rooted!.getZ(tuft),
    };
    for (let i = CORNERS_PER_BLADE - 1; i < position!.count; i += CORNERS_PER_BLADE) {
      tufts.push(planted);
      vertices.push(
        ...[position!.getX(i), position!.getY(i), position!.getZ(i)],
        ...[bend!.getX(i), bend!.getY(i)],
        ...[rooted!.getX(tuft), rooted!.getY(tuft), rooted!.getZ(tuft)],
        ...matrix.elements,
      );
    }
  }
  const shown = await page.evaluate(
    ({ source, blown, vertices, count, matrices, eye }) => {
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
      gl.transformFeedbackVaryings(program, ['standing', 'drawn'], gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const logs = gl.getAttachedShaders(program)!.map((part) => gl.getShaderInfoLog(part));
        throw new Error([gl.getProgramInfoLog(program), ...logs].join('\n'));
      }
      gl.useProgram(program);
      gl.enable(gl.RASTERIZER_DISCARD);
      for (const [name, elements] of Object.entries(matrices)) {
        gl.uniformMatrix4fv(gl.getUniformLocation(program, name), false, elements);
      }
      gl.uniform3fv(gl.getUniformLocation(program, 'cameraPosition'), eye);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      const instance = gl.getAttribLocation(program, 'instanceMatrix');
      for (const [at, size, from] of [
        [gl.getAttribLocation(program, 'position'), 3, 0],
        [gl.getAttribLocation(program, 'bend'), 2, 3],
        [gl.getAttribLocation(program, 'rooted'), 3, 5],
        [instance, 4, 8],
        [instance + 1, 4, 12],
        [instance + 2, 4, 16],
        [instance + 3, 4, 20],
      ] as const) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, 24 * 4, from * 4);
      }
      const back = new Float32Array(count * 7);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, back.byteLength, gl.STREAM_READ);
      return blown.map((wind) => {
        for (const [name, value] of wind) {
          gl.uniform1f(gl.getUniformLocation(program, name), value);
        }
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, back);
        return [...back];
      });
    },
    {
      source:
        `#version 300 es\n#define attribute in\n#define USE_INSTANCING\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', 'vec3 transformed = position;')
          .replace(
            '#include <project_vertex>',
            `gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix *
            vec4(transformed, 1.0);`,
          ),
      blown,
      vertices,
      count: tufts.length,
      matrices: {
        modelMatrix: new Matrix4().elements,
        viewMatrix: camera.matrixWorldInverse.elements,
        projectionMatrix: camera.projectionMatrix.elements,
      },
      eye: camera.position.toArray(),
    },
  );
  return shown.map((values) =>
    tufts.map((planted, i) => {
      const [x, y, z, clipX, clipY, clipZ, clipW] = values.slice(i * 7, i * 7 + 7) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const drawn = new Vector3(clipX / clipW, clipY / clipW, clipZ / clipW);
      return { ...planted, stands: new Vector3(x, y, z), drawn };
    }),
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
