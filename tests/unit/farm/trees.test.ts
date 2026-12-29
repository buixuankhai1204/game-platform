import { type DataTexture, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createSway } from '../../../src/farm/sway';
import { createTrees } from '../../../src/farm/trees';
import { plantGarden, type Plant } from '../../../src/logic/hens/planting';

const { trees, bushes } = plantGarden();
const planted = [...trees, ...bushes];
const planting = createTrees(trees, bushes, createSway());

function drawn(picture: 'full' | 'lighter'): Mesh[] {
  planting.picture(picture);
  const meshes: Mesh[] = [];
  planting.object.traverseVisible((part) => {
    if (part instanceof Mesh) meshes.push(part);
  });
  return meshes;
}

const isLeaves = ({ material }: Mesh) => (material as MeshLambertMaterial).map !== null;
const isPlant = ({ geometry }: Mesh) => geometry.hasAttribute('bend');

interface Vertex {
  at: Vector3;
  lean: number;
  flutter: number;
}

function verticesOf(mesh: Mesh): Map<Plant, Vertex[]> {
  const { position, bend, rooted } = mesh.geometry.attributes;
  const grown = new Map<Plant, Vertex[]>(planted.map((plant) => [plant, []]));
  for (let i = 0; i < position!.count; i++) {
    const plant = planted.find(
      ({ x, z }) => Math.hypot(x - rooted!.getX(i), z - rooted!.getY(i)) < 1e-4,
    )!;
    const at = new Vector3().fromBufferAttribute(position!, i);
    grown.get(plant)!.push({
      at: at.sub(new Vector3(plant.x, 0, plant.z)),
      lean: bend!.getX(i),
      flutter: bend!.getY(i),
    });
  }
  return grown;
}

const most = (numbers: number[]) => numbers.reduce((one, other) => Math.max(one, other));
const least = (numbers: number[]) => numbers.reduce((one, other) => Math.min(one, other));

it('grows every tree and bush to its height and lets it cast a shadow', () => {
  const grown = new Map<string, number>();
  const key = (x: number, z: number) => `${x.toFixed(3)} ${z.toFixed(3)}`;
  createTrees(trees, bushes, createSway()).object.traverse((part) => {
    if (!(part instanceof Mesh) || !part.castShadow) return;
    const position = part.geometry.getAttribute('position');
    const rooted = part.geometry.getAttribute('rooted');
    for (let i = 0; i < position.count; i++) {
      const place = key(rooted.getX(i), rooted.getY(i));
      grown.set(place, Math.max(grown.get(place) ?? 0, position.getY(i)));
    }
  });
  for (const { x, z, height } of planted) {
    expect(grown.get(key(x, z))).toBeCloseTo(height, 1);
  }
});

describe.each([
  ['full', 90_000],
  ['lighter', 25_000],
] as const)('trees and bushes in the %s picture', (picture, triangles) => {
  const meshes = drawn(picture);
  const sizes = meshes.map(({ geometry: { index }, castShadow }) => ({
    triangles: index!.count / 3,
    passes: castShadow && picture === 'full' ? 2 : 1,
  }));
  const plants = meshes.filter(isPlant).map(verticesOf);

  it('stay within their share of the triangles and draw calls', () => {
    const sum = sizes.reduce((all, size) => all + size.triangles * size.passes, 0);
    expect(sum).toBeLessThanOrEqual(triangles);
    expect(sizes.reduce((all, { passes }) => all + passes, 0)).toBeLessThanOrEqual(8);
  });

  it('fill the size they were given and nowhere pass it', () => {
    for (const plant of planted) {
      const all = plants.flatMap((grown) => grown.get(plant)!.map(({ at }) => at));
      expect(most(all.map(({ y }) => y)) / plant.height).toBeCloseTo(1, 4);
      expect(most(all.map(({ x, z }) => Math.hypot(x, z))) / plant.radius).toBeCloseTo(1, 4);
      expect(least(all.map(({ y }) => y))).toBeGreaterThan(-0.05);
    }
  });
});

const [wood, leaves] = [false, true].map((leafy) => {
  const grown = drawn('full')
    .filter((mesh) => isPlant(mesh) && isLeaves(mesh) === leafy)
    .map(verticesOf);
  return new Map(planted.map((plant) => [plant, grown.flatMap((one) => one.get(plant)!)]));
});

it('leaves flutter and crowns lean while trunks hardly move', () => {
  for (const tree of trees) {
    const bark = wood!.get(tree)!;
    const trunk = bark.filter(({ at }) => at.y < tree.height * 0.33);
    const crown = leaves!.get(tree)!;
    expect(trunk.length).toBeGreaterThan(0);
    expect(most(trunk.map(({ lean }) => lean))).toBeLessThan(0.12);
    expect(most(bark.map(({ flutter }) => flutter))).toBe(0);
    expect(most(crown.map(({ lean }) => lean))).toBeCloseTo(1, 4);
    expect(least(crown.map(({ flutter }) => flutter))).toBeGreaterThan(0.1);
  }
});

it('leaves lean with the wood they hang on', () => {
  for (const tree of trees) {
    for (const { at, lean } of [...wood!.get(tree)!, ...leaves!.get(tree)!]) {
      expect(Math.abs(lean - (Math.max(at.y, 0) / tree.height) ** 2)).toBeLessThan(1e-3);
    }
  }
});

it('trunks widen into roots that start in the ground', () => {
  for (const tree of trees) {
    const bark = wood!.get(tree)!.map(({ at }) => at);
    const width = (from: number, to: number) =>
      most(bark.filter(({ y }) => y >= from && y < to).map(({ x, z }) => Math.hypot(x, z)));
    expect(least(bark.map(({ y }) => y))).toBeLessThan(0);
    expect(width(-0.05, 0.03)).toBeGreaterThan(1.5 * width(0.2, 0.35));
  }
});

const DIRECTIONS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

const silhouette = (tree: Plant) =>
  DIRECTIONS.map(
    (angle) =>
      most(leaves!.get(tree)!.map(({ at }) => at.x * Math.cos(angle) + at.z * Math.sin(angle))) /
      tree.radius,
  );

it('no two trees have the same crown', () => {
  const crowns = trees.map(silhouette);
  crowns.forEach((crown, i) => {
    for (const other of crowns.slice(i + 1)) {
      const apart = most(crown.map((reach, way) => Math.abs(reach - other[way]!)));
      expect(apart).toBeGreaterThan(0.03);
    }
  });
});

it('a soft spot lies under each plant in the lighter picture only', () => {
  expect(drawn('full').filter((mesh) => !isPlant(mesh))).toEqual([]);
  const [spots, ...others] = drawn('lighter').filter((mesh) => !isPlant(mesh));
  expect(others).toEqual([]);
  expect(spots!.castShadow).toBe(false);
  const { position, color } = spots!.geometry.attributes;
  for (const { x, z, radius } of planted) {
    const under = Array.from({ length: position!.count }, (_, i) => ({
      from: Math.hypot(position!.getX(i) - x, position!.getZ(i) - z),
      dark: color!.getW(i),
    })).filter(({ from }) => from <= radius);
    expect(most(under.filter(({ from }) => from < 1e-4).map(({ dark }) => dark))).toBeGreaterThan(
      0,
    );
    expect(most(under.map(({ from }) => from)) / radius).toBeGreaterThan(0.8);
  }
});

it('most leaves let the light through, so that the shade is broken and hens in it can be read', () => {
  const crowns = drawn('full').filter((mesh) => isPlant(mesh) && isLeaves(mesh));
  for (const { material } of crowns) {
    const { map, alphaTest } = material as MeshLambertMaterial;
    const { data } = (map as DataTexture).image;
    const pixels = Array.from({ length: data!.length / 4 }, (_, i) => data![i * 4 + 3]! / 255);
    const leafy = pixels.filter((alpha) => alpha > alphaTest).length / pixels.length;
    expect(alphaTest).toBeGreaterThan(0);
    expect(leafy).toBeGreaterThan(0.25);
    expect(leafy).toBeLessThan(0.75);
  }
  const size = (meshes: Mesh[]) =>
    meshes.reduce((sum, { geometry }) => sum + geometry.index!.count, 0);
  const share = size(crowns.filter(({ castShadow }) => castShadow)) / size(crowns);
  expect(share).toBeGreaterThan(0.15);
  expect(share).toBeLessThan(0.3);
});

it('frees the shapes of the picture that is left, and nothing while it stays', () => {
  const garden = createTrees(trees, bushes, createSway());
  const worn: Mesh[] = [];
  garden.object.traverseVisible((part) => {
    if (part instanceof Mesh) worn.push(part);
  });
  const freed: string[] = [];
  const watch = (name: string) =>
    worn.forEach(({ geometry }) => geometry.addEventListener('dispose', () => freed.push(name)));
  watch('full');
  garden.picture('full');
  expect(freed).toEqual([]);
  garden.picture('lighter');
  expect(freed).toEqual(worn.map(() => 'full'));
  watch('lighter');
  garden.picture('lighter');
  expect(freed).toHaveLength(worn.length);
  garden.picture('full');
  expect(freed.slice(worn.length)).toEqual(worn.map(() => 'lighter'));
});
