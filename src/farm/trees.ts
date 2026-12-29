import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OneFactor,
  TubeGeometry,
  Vector3,
  ZeroFactor,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Plant } from '../logic/hens/planting';
import type { Planting } from './nature';
import type { Picture } from './scenery';
import { bending, rootedAt, type Sway } from './sway';

type Chance = () => number;

interface Habit {
  boughs: number;
  sprays: number;
  bough: number;
  spray: number;
  fork: number;
  middle: number;
  trunk: number;
  stiffness: number;
}

interface Bough {
  at: Vector3;
  size: number;
}

const TREE: Habit = {
  boughs: 12,
  sprays: 42,
  bough: 0.29,
  spray: 0.26,
  fork: 0.34,
  middle: 0.66,
  trunk: 0.085,
  stiffness: 2,
};
const BUSH: Habit = {
  boughs: 11,
  sprays: 36,
  bough: 0.42,
  spray: 0.17,
  fork: 0.1,
  middle: 0.45,
  trunk: 0.02,
  stiffness: 1.5,
};
const SPRAYS: Record<Picture, { every: number; size: number }> = {
  full: { every: 1, size: 1 },
  lighter: { every: 2, size: 1.4 },
};

const SHADING_EVERY = 4;

const BARK = { foot: new Color(0x5d4a38), twig: new Color(0x8a745c), moss: new Color(0x5e6a2c) };
const ROOTS = { deep: 0.04, height: 3.6, ridge: 0.95, hollow: 0.6 };
const GREENS = [0x7f9a3a, 0x97a844, 0x6f8f3c, 0xa3a84a, 0x64883a].map((hex) => new Color(hex));
const SUNLIT = new Color(0xd0d668);
const SHADED = new Color(0x3d5220);

const UP = new Vector3(0, 1, 0);
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SPRAY = {
  pixels: 128,
  darkest: 0.6,
  leaves: [
    { foot: 0.02, turn: -1.25, long: 0.42, wide: 0.085, tone: 0.62 },
    { foot: 0.08, turn: 1.15, long: 0.46, wide: 0.09, tone: 0.7 },
    { foot: 0.22, turn: -0.95, long: 0.5, wide: 0.095, tone: 0.74 },
    { foot: 0.32, turn: 0.9, long: 0.5, wide: 0.095, tone: 0.66 },
    { foot: 0.46, turn: -0.7, long: 0.46, wide: 0.085, tone: 0.7 },
    { foot: 0.54, turn: 0.62, long: 0.44, wide: 0.08, tone: 0.8 },
    { foot: 0.62, turn: -0.05, long: 0.37, wide: 0.075, tone: 0.76 },
  ],
};
const KEEPS_CANVAS_SOLID = {
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: ZeroFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;
const SPOT = { height: 0.006, darkest: 0.6, corners: 24 };

function chancesOf(seed: number): Chance {
  let turn = seed * 7919;
  return () => MathUtils.seededRandom(++turn);
}

const between = (low: number, high: number, chance: number) => low + (high - low) * chance;

function anyWay(chance: Chance): Vector3 {
  const y = between(-1, 1, chance());
  const angle = 2 * Math.PI * chance();
  const flat = Math.sqrt(1 - y * y);
  return new Vector3(flat * Math.cos(angle), y, flat * Math.sin(angle));
}

function joined(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return whole;
}

function sprayPicture(): DataTexture {
  const { pixels, leaves, darkest } = SPRAY;
  const data = new Uint8Array(pixels * pixels * 4);
  for (let y = 0; y < pixels; y++) {
    for (let x = 0; x < pixels; x++) {
      const [across, up] = [(x + 0.5) / pixels - 0.5, (y + 0.5) / pixels];
      let cover = MathUtils.clamp((0.012 - Math.abs(across)) * pixels, 0, 1) * (up < 0.8 ? 1 : 0);
      let shade = darkest;
      for (const { foot, turn, long, wide, tone } of leaves) {
        const along = (across * Math.sin(turn) + (up - foot) * Math.cos(turn)) / long;
        const aside = across * Math.cos(turn) - (up - foot) * Math.sin(turn);
        if (along <= 0 || along >= 1) continue;
        const edge = wide * Math.sin(Math.PI * along ** 0.75);
        const inside = MathUtils.clamp((edge - Math.abs(aside)) * pixels + 0.5, 0, 1);
        if (inside < 0.5 && cover > inside) continue;
        cover = inside;
        const rib = Math.abs(aside) < 0.006 ? 0.12 : 0;
        shade = tone + rib + (aside > 0 ? 0.07 : 0) + 0.1 * along;
      }
      const at = (y * pixels + x) * 4;
      data.fill(255 * Math.min(shade, 1), at, at + 3);
      data[at + 3] = 255 * cover;
    }
  }
  const texture = new DataTexture(data, pixels, pixels);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function limb(
  points: Vector3[],
  [from, to]: [number, number],
  parts: number,
  sides: number,
  flare = 0,
) {
  const path = new CatmullRomCurve3(points);
  const shape = new TubeGeometry(path, parts, 1, sides);
  shape.deleteAttribute('uv');
  const position = shape.getAttribute('position');
  const vertex = new Vector3();
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const along = Math.floor(i / (sides + 1)) / parts;
    const middle = path.getPointAt(along);
    const side = (i % (sides + 1)) % sides;
    const rooting = Math.max(0, 1 - middle.y / (from * ROOTS.height)) ** 2 * flare;
    const spread = 1 + rooting * (side % 2 === 0 ? ROOTS.ridge : ROOTS.hollow);
    const thick = (from + (to - from) * along ** 0.7) * spread;
    vertex.fromBufferAttribute(position, i).sub(middle).multiplyScalar(thick).add(middle);
    position.setXYZ(i, vertex.x, Math.max(vertex.y, -ROOTS.deep), vertex.z);
    const streak = 1 + 0.22 * Math.sin(side * 2.4 + 9 * along);
    const bark = BARK.foot.clone().lerp(BARK.twig, along).multiplyScalar(streak);
    bark.lerp(BARK.moss, Math.min(rooting, 1) * 0.85);
    colors.push(...bark.toArray());
  }
  return shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

function spreadBoughs({ height, radius }: Plant, habit: Habit, chance: Chance): Bough[] {
  const turn = 2 * Math.PI * chance();
  const tall = height * (1 - habit.middle);
  return Array.from({ length: habit.boughs }, (_, i) => {
    const up = 1 - (1.35 * (i + 0.4)) / habit.boughs;
    const out = Math.sqrt(1 - up * up) * between(0.64, 0.86, chance()) * radius;
    const angle = turn + i * GOLDEN_ANGLE + between(-0.4, 0.4, chance());
    return {
      at: new Vector3(
        Math.cos(angle) * out,
        height * habit.middle + up * tall * between(0.6, 0.8, chance()),
        Math.sin(angle) * out,
      ),
      size: radius * habit.bough * between(0.75, 1.25, chance()),
    };
  });
}

function limbs(plant: Plant, habit: Habit, boughs: readonly Bough[], chance: Chance) {
  const { height, radius } = plant;
  const angle = 2 * Math.PI * chance();
  const bent = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(radius * 0.16);
  const fork = bent.clone().setY(height * habit.fork);
  const top = bent.clone().multiplyScalar(-0.3);
  top.y = height * (habit.middle + 0.08);
  const knee = bent.clone().multiplyScalar(-0.45);
  knee.y = fork.y * 0.6;
  const path = [new Vector3(0, -ROOTS.deep, 0), new Vector3(0, fork.y * 0.22, 0), knee, fork, top];
  const trunk = limb(path, [habit.trunk, habit.trunk * 0.3], 20, 10, 1);
  const branches = boughs.map(({ at }) => {
    const from = fork.clone().lerp(top, between(0, 0.45, chance()));
    const elbow = from.clone().lerp(at, 0.5);
    elbow.y -= Math.abs(at.y - from.y) * 0.12;
    elbow.addScaledVector(anyWay(chance), radius * 0.07);
    return limb([from, elbow, at], [habit.trunk * 0.5, habit.trunk * 0.13], 5, 5);
  });
  return [trunk, ...branches];
}

function foliage(
  plant: Plant,
  habit: Habit,
  boughs: readonly Bough[],
  chance: Chance,
  larger: number,
  drawn: (spray: number) => boolean,
): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const middle = new Vector3(0, plant.height * habit.middle, 0);
  const green = GREENS[Math.floor(chance() * GREENS.length)]!;
  const other = GREENS[Math.floor(chance() * GREENS.length)]!;
  boughs.forEach(({ at, size }, bough) => {
    const hue = green.clone().lerp(other, chance());
    for (let i = 0; i < habit.sprays; i++) {
      const way = anyWay(chance);
      const foot = at.clone().addScaledVector(way, size * between(0.35, 0.9, chance()));
      const outwards = foot.clone().sub(middle).normalize().add(way);
      outwards.addScaledVector(UP, 0.35).normalize();
      const along = outwards.clone().multiplyScalar(0.7).add(anyWay(chance)).normalize();
      const face = outwards.clone().add(UP).addScaledVector(anyWay(chance), 0.8);
      const long = habit.spray * larger * between(0.75, 1.2, chance());
      const tone = between(-0.3, 0.3, chance());
      if (!drawn(bough * habit.sprays + i)) continue;
      const across = new Vector3().crossVectors(along, face).normalize();
      const front = new Vector3().crossVectors(across, along).normalize();
      const rim = foot.distanceTo(middle) / plant.radius;
      const light = MathUtils.clamp(0.75 * rim + 0.45 * outwards.y, 0, 1);
      const color = hue.clone().lerp(SHADED, 0.8 * (1 - light));
      color.lerp(tone > 0 ? SUNLIT : SHADED, Math.abs(tone));
      const first = positions.length / 3;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        const corner = foot
          .clone()
          .addScaledVector(across, (u - 0.5) * long)
          .addScaledVector(along, v * long);
        const normal = front.clone().addScaledVector(across, u - 0.5);
        normal.addScaledVector(outwards, 0.8).addScaledVector(UP, 1.1).normalize();
        positions.push(corner.x, Math.max(corner.y, 0.01), corner.z);
        normals.push(...normal.toArray());
        colors.push(...color.toArray());
        uvs.push(u, v);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  return shape.setIndex(indices);
}

function fit(shapes: readonly BufferGeometry[], { height, radius }: Plant) {
  let widest = 0;
  let tallest = 0;
  for (const shape of shapes) {
    const position = shape.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      widest = Math.max(widest, Math.hypot(position.getX(i), position.getZ(i)));
      tallest = Math.max(tallest, position.getY(i));
    }
  }
  const wide = radius / widest;
  for (const shape of shapes) shape.scale(wide, height / tallest, wide);
}

function grown(plant: Plant, habit: Habit, seed: number, picture: Picture) {
  const chance = chancesOf(seed);
  const boughs = spreadBoughs(plant, habit, chance);
  const wood = joined(limbs(plant, habit, boughs, chance));
  const { every, size } = SPRAYS[picture];
  const sprays = (shading: boolean) =>
    foliage(
      plant,
      habit,
      boughs,
      chancesOf(-seed),
      size,
      (spray) => spray % every === 0 && (spray % SHADING_EVERY === 0) === shading,
    );
  const [shading, airy] = [sprays(true), sprays(false)];
  fit([wood, shading], plant);
  fit([airy], plant);
  const standing = (shape: BufferGeometry, flutter: number) => {
    bending(shape, plant.height, (share) => ({
      lean: share ** habit.stiffness,
      flutter: flutter * share,
    }));
    return rootedAt(shape.translate(plant.x, 0, plant.z), plant);
  };
  return { wood: standing(wood, 0), shading: standing(shading, 1), airy: standing(airy, 1) };
}

function softSpots(plants: readonly Plant[]): Mesh {
  const circles = plants.map(({ x, z, radius }) => {
    const circle = new CircleGeometry(radius, SPOT.corners).rotateX(-Math.PI / 2);
    const { count } = circle.getAttribute('position');
    const dark = Array.from({ length: count }, (_, i) => [0, 0, 0, i === 0 ? SPOT.darkest : 0]);
    circle.setAttribute('color', new Float32BufferAttribute(dark.flat(), 4));
    return circle.translate(x, SPOT.height, z);
  });
  const mesh = new Mesh(
    joined(circles),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

export function createTrees(
  trees: readonly Plant[],
  bushes: readonly Plant[],
  sway: Sway,
): Planting {
  const planted = [
    ...trees.map((plant) => ({ plant, habit: TREE })),
    ...bushes.map((plant) => ({ plant, habit: BUSH })),
  ];
  const garden = (picture: Picture) => {
    const parts = planted.map(({ plant, habit }, i) => grown(plant, habit, i + 1, picture));
    return {
      wood: joined(parts.map(({ wood }) => wood)),
      shading: joined(parts.map(({ shading }) => shading)),
      airy: joined(parts.map(({ airy }) => airy)),
    };
  };
  const shapes = { full: garden('full'), lighter: garden('lighter') };
  let worn: Picture = 'full';
  const swaying = (shape: BufferGeometry, look: MeshLambertMaterial) => {
    const mesh = new Mesh(shape, look);
    mesh.customDepthMaterial = sway.shadow();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };
  const bark = sway.look(new MeshLambertMaterial({ vertexColors: true }));
  const leafy = sway.look(
    new MeshLambertMaterial({
      vertexColors: true,
      map: sprayPicture(),
      alphaTest: 0.4,
      alphaToCoverage: true,
      side: DoubleSide,
      ...KEEPS_CANVAS_SOLID,
    }),
  );
  const wood = swaying(shapes.full.wood, bark);
  const shading = swaying(shapes.full.shading, leafy);
  const airy = swaying(shapes.full.airy, leafy);
  airy.castShadow = false;
  shading.renderOrder = airy.renderOrder = 1;
  const soft = softSpots([...trees, ...bushes]);
  soft.visible = false;
  const object = new Group();
  object.add(wood, shading, airy, soft);
  return {
    object,
    picture(picture) {
      wood.geometry = shapes[picture].wood;
      shading.geometry = shapes[picture].shading;
      airy.geometry = shapes[picture].airy;
      soft.visible = picture === 'lighter';
      if (worn !== picture) Object.values(shapes[worn]).forEach((shape) => shape.dispose());
      worn = picture;
    },
  };
}
