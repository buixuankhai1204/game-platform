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
import { plantGarden, type Plant } from '../logic/hens/planting';
import { YARD } from '../logic/hens/rules';
import type { Planting } from './nature';
import { bending, rootedEach, type Sway } from './sway';

const MOST_TRIANGLES = { full: 58_000, lighter: 14_500 };
const LIGHTER_SHARE = 0.5;
const TURN = 2.4;

const GROUND = { inside: new Color(0.275, 0.282, 0.05), outside: new Color(0.187, 0.192, 0.034) };
const TINTS = [
  new Color(1.05, 1.15, 1.1),
  new Color(0.55, 0.8, 0.8),
  new Color(0.8, 1.05, 0.8),
  new Color(1.35, 1.25, 1.6),
  new Color(0.65, 0.95, 0.9),
  new Color(0.9, 1.1, 0.9),
];
const SHADE = { foot: 0.35, tip: 2 };
const TUFT_SHADE = { darkest: 0.85, brightest: 1.15 };

const LEVELS = [
  { up: 0, out: 0.6, width: 0.8 },
  { up: 0.6, out: 0.7, width: 1 },
  { up: 1, out: 1, width: 0 },
];
const BLADE_TRIANGLES = [
  [0, 1, 2],
  [1, 3, 2],
  [2, 3, 4],
].flat();
const TUFT_FILLED = 1;
const OUTER_HEIGHT = 0.75;
const SHORTEST_SHARE = 0.8;
const NORMAL_LEANS = 0.1;

const TALLEST_INSIDE = 0.12;
const BELOW_RINGS = 0.012;

const UNSEEN = 0.001;

const { lerp, seededRandom } = MathUtils;

function tuftGeometry(blades: number): BufferGeometry {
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
    for (const { up, out, width } of LEVELS) {
      const color = TINTS[blade % TINTS.length]!.clone().multiplyScalar(
        lerp(SHADE.foot, SHADE.tip, up),
      );
      for (const side of width > 0 ? [-1, 1] : [0]) {
        const half = (side * width * TUFT_FILLED) / Math.sqrt(blades) / 2;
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
  float low = height * ${float(BELOW_RINGS / TALLEST_INSIDE)};
  float nearer = (cameraPosition.y - height) / (cameraPosition.y - low);
  gl_Position.z += projectionMatrix[3][2] * (nearer - 1.0);
}
`;

const LIT_LIKE_THE_GROUND = `
#include <normal_fragment_begin>
normal *= faceDirection;
`;

function blades(sway: Sway): MeshLambertMaterial {
  const material = sway.look(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  const swaying = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    swaying(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      BEHIND_RINGS_AND_HENS,
    );
    shader.fragmentShader = `${shader.fragmentShader}`.replace(
      '#include <normal_fragment_begin>',
      LIT_LIKE_THE_GROUND,
    );
  };
  material.customProgramCacheKey = () => 'swaying grass';
  return material;
}

function shrunkInBushes(plants: readonly Plant[]): Plant[] {
  const { bushes } = plantGarden();
  return plants.map((plant) => {
    const inBush = bushes.some(
      (bush) => Math.hypot(plant.x - bush.x, plant.z - bush.z) < bush.radius,
    );
    return inBush ? { ...plant, height: UNSEEN, radius: UNSEEN, sway: 0 } : plant;
  });
}

function patch(plants: readonly Plant[], ground: Color, material: MeshLambertMaterial) {
  const mesh = new InstancedMesh(new BufferGeometry(), material, plants.length);
  const place = new Object3D();
  const color = new Color();
  plants.forEach(({ x, z, height, radius }, i) => {
    place.position.set(x, 0, z);
    place.rotation.y = i * TURN;
    place.scale.set(radius, height, radius);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    const shade = lerp(TUFT_SHADE.darkest, TUFT_SHADE.brightest, seededRandom(i));
    mesh.setColorAt(i, color.copy(ground).multiplyScalar(shade));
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
  const material = blades(sway);
  const tufts = outside.length + inside.length;
  const bladesEach = (triangles: number, share: number) =>
    Math.floor(triangles / (tufts * share) / (BLADE_TRIANGLES.length / 3));
  const full = tuftGeometry(bladesEach(MOST_TRIANGLES.full, 1));
  const lighter = tuftGeometry(bladesEach(MOST_TRIANGLES.lighter, LIGHTER_SHARE));
  const patches = [
    { plants: shrunkInBushes(outside), ground: GROUND.outside },
    { plants: shrunkInBushes(inside), ground: GROUND.inside },
  ].map(({ plants, ground }) => ({
    count: plants.length,
    mesh: patch(plants, ground, material),
    full: rootedEach(full.clone(), plants),
    lighter: rootedEach(lighter.clone(), plants),
  }));
  const object = new Group();
  object.add(...patches.map(({ mesh }) => mesh));
  const picture: Planting['picture'] = (asked) => {
    for (const { mesh, count, ...geometries } of patches) {
      mesh.geometry = geometries[asked];
      mesh.count = asked === 'full' ? count : Math.ceil(count * LIGHTER_SHARE);
    }
  };
  picture('full');
  return { object, picture };
}
