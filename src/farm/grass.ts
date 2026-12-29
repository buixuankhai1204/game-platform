import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import type { Plant } from '../logic/hens/planting';
import { YARD } from '../logic/hens/rules';
import type { Planting } from './nature';
import type { Picture } from './scenery';
import { bending, rootedEach, type Sway } from './sway';

const TURN = 2.4;

interface Look {
  color: Color;
  foot: number;
  tip: number;
  blades: Record<Picture, number>;
  lighterShare: number;
  spreadAtFoot: number;
  filled: number;
}

const LONG: Look = {
  color: new Color(0.187, 0.2, 0.034),
  foot: 0.5,
  tip: 2.1,
  blades: { full: 11, lighter: 5 },
  lighterShare: 0.5,
  spreadAtFoot: 0.6,
  filled: 1,
};
const SHORT: Look = {
  color: new Color(0.125, 0.185, 0.03),
  foot: 0.55,
  tip: 1.9,
  blades: { full: 9, lighter: 9 },
  lighterShare: 1,
  spreadAtFoot: 0.1,
  filled: 1.15,
};

const TINTS = [
  new Color(1.05, 1.15, 1.1),
  new Color(0.55, 0.8, 0.8),
  new Color(0.8, 1.05, 0.8),
  new Color(1.35, 1.25, 1.6),
  new Color(0.65, 0.95, 0.9),
  new Color(0.9, 1.1, 0.9),
];
const TUFT_SHADE = { darkest: 0.85, brightest: 1.15 };

const LEVELS = [
  { up: 0, outwards: 0, width: 0.8 },
  { up: 0.6, outwards: 0.3, width: 1 },
  { up: 1, outwards: 1, width: 0 },
];
const BLADE_TRIANGLES = [
  [0, 1, 2],
  [1, 3, 2],
  [2, 3, 4],
].flat();
const OUTER_HEIGHT = 0.75;
const SHORTEST_SHARE = 0.8;
const NORMAL_LEANS = 0.1;

const TALLEST_INSIDE = 0.12;
const BELOW_RINGS_AND_SPOTS = 0.007;

const { lerp, seededRandom } = MathUtils;

function tuftGeometry(blades: number, look: Look): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let blade = 0; blade < blades; blade++) {
    const angle = blade * TURN + seededRandom(blade);
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.sqrt((blade + 0.6) / blades);
    const uneven = blade === 0 ? 1 : lerp(SHORTEST_SHARE, 1, seededRandom(blade + blades));
    const height = blade === 0 ? 1 : lerp(1, OUTER_HEIGHT, reach ** 2) * uneven;
    const first = positions.length / 3;
    for (const { up, outwards, width } of LEVELS) {
      const out = lerp(look.spreadAtFoot, 1, outwards);
      const color = TINTS[blade % TINTS.length]!.clone().multiplyScalar(
        lerp(look.foot, look.tip, up),
      );
      for (const side of width > 0 ? [-1, 1] : [0]) {
        const half = (side * width * look.filled) / Math.sqrt(blades) / 2;
        positions.push(x * out * reach - z * half, up * height, z * out * reach + x * half);
        normals.push(x * NORMAL_LEANS, 1, z * NORMAL_LEANS);
        colors.push(...color.toArray());
      }
    }
    indices.push(...BLADE_TRIANGLES.map((corner) => first + corner));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.normalizeNormals();
  return bending(geometry, 1, (share) => ({ lean: share ** 1.5, flutter: share }));
}

const float = (value: number) => value.toFixed(4);

const BEHIND_RINGS_AND_HENS = `
#include <project_vertex>
if (abs(rooted.x) < ${float(YARD.width / 2)} && abs(rooted.y) < ${float(YARD.length / 2)}) {
  float height = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;
  float low = height * ${float(BELOW_RINGS_AND_SPOTS / TALLEST_INSIDE)};
  float nearer = (cameraPosition.y - height) / (cameraPosition.y - low);
  gl_Position.z += projectionMatrix[3][2] * (nearer - 1.0);
}
`;

const SHADED_LIKE_THE_GROUND = `
#include <worldpos_vertex>
#ifdef USE_SHADOWMAP
  worldPosition.y = 0.0;
#endif
`;

const LIT_LIKE_THE_GROUND = `
#include <normal_fragment_begin>
normal *= faceDirection;
`;

function swayingBlades(sway: Sway): MeshLambertMaterial {
  const material = sway.look(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  const swaying = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    swaying(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <project_vertex>', BEHIND_RINGS_AND_HENS)
      .replace('#include <worldpos_vertex>', SHADED_LIKE_THE_GROUND);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      LIT_LIKE_THE_GROUND,
    );
  };
  material.customProgramCacheKey = () => 'swaying grass';
  return material;
}

function patch(plants: readonly Plant[], color: Color, material: MeshLambertMaterial) {
  const mesh = new InstancedMesh(new BufferGeometry(), material, plants.length);
  const place = new Object3D();
  const shaded = new Color();
  plants.forEach(({ x, z, height, radius }, i) => {
    place.position.set(x, 0, z);
    place.rotation.y = i * TURN;
    place.scale.set(radius, height, radius);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    const shade = lerp(TUFT_SHADE.darkest, TUFT_SHADE.brightest, seededRandom(i));
    mesh.setColorAt(i, shaded.copy(color).multiplyScalar(shade));
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function createGrass(
  outside: readonly Plant[],
  inside: readonly Plant[],
  sway: Sway,
): Planting {
  const material = swayingBlades(sway);
  const patches = [
    { plants: outside, look: LONG },
    { plants: inside, look: SHORT },
  ].map(({ plants, look }) => ({
    mesh: patch(plants, look.color, material),
    full: rootedEach(tuftGeometry(look.blades.full, look), plants),
    lighter: rootedEach(tuftGeometry(look.blades.lighter, look), plants),
    fullCount: plants.length,
    lighterCount: Math.ceil(plants.length * look.lighterShare),
  }));
  const object = new Group();
  object.add(...patches.map(({ mesh }) => mesh));
  const picture: Planting['picture'] = (asked) => {
    for (const { mesh, full, lighter, fullCount, lighterCount } of patches) {
      mesh.geometry = asked === 'full' ? full : lighter;
      mesh.count = asked === 'full' ? fullCount : lighterCount;
    }
  };
  picture('full');
  return { object, picture };
}
