import { Color, InstancedMesh, Matrix3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createGrass } from '../../../src/farm/grass';
import type { Picture } from '../../../src/farm/scenery';
import { createSway } from '../../../src/farm/sway';
import { plantGarden } from '../../../src/logic/hens/planting';

const { bushes, tuftsOutside, tuftsInside } = plantGarden();
const GROUND = { outside: [0.187, 0.192, 0.034], inside: [0.275, 0.282, 0.05] };

function patches(picture: Picture) {
  const grass = createGrass(tuftsOutside, tuftsInside, createSway());
  grass.picture(picture);
  const meshes: InstancedMesh[] = [];
  grass.object.traverseVisible((part) => {
    if (part instanceof InstancedMesh) meshes.push(part);
  });
  return meshes;
}

function tufts(mesh: InstancedMesh) {
  const matrix = new Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    const { x, z } = new Vector3().setFromMatrixPosition(matrix);
    return { x, z, height: new Vector3().setFromMatrixScale(matrix).y };
  });
}

describe.each([
  ['full', 60_000, 5],
  ['lighter', 15_000, 3],
] as const)('grass in the %s picture', (picture, mostTriangles, fewestBlades) => {
  const meshes = patches(picture);

  it('stays within its triangles and two draw calls, and casts no shadow', () => {
    const triangles = meshes.map(({ geometry, count }) => (geometry.index!.count / 3) * count);
    expect(triangles.reduce((sum, each) => sum + each, 0)).toBeLessThanOrEqual(mostTriangles);
    expect(meshes).toHaveLength(2);
    expect(meshes.some(({ castShadow }) => castShadow)).toBe(false);
  });

  it('gives a tuft several blades of different green', () => {
    for (const { geometry } of meshes) {
      const position = geometry.getAttribute('position');
      const color = geometry.getAttribute('color');
      const feet = new Set<string>();
      let blades = 0;
      for (let i = 0; i < position.count; i += 5) {
        blades++;
        feet.add([color.getX(i), color.getY(i), color.getZ(i)].join());
      }
      expect(blades).toBeGreaterThanOrEqual(fewestBlades);
      expect(feet.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('shows no tuft inside a bush', () => {
    const seen = meshes.flatMap(tufts).filter(({ height }) => height > 0.01);
    expect(seen.length).toBeGreaterThan(500);
    const inBush = seen.filter(({ x, z }) =>
      bushes.some((bush) => Math.hypot(x - bush.x, z - bush.z) < bush.radius),
    );
    expect(inBush).toEqual([]);
  });

  it('takes the colour of the ground it stands on and faces the light like it', () => {
    meshes.forEach((mesh, i) => {
      const ground = i === 0 ? GROUND.outside : GROUND.inside;
      const color = mesh.geometry.getAttribute('color');
      const normal = mesh.geometry.getAttribute('normal');
      const tuft = new Color();
      const sum = [0, 0, 0];
      for (let one = 0; one < mesh.count; one++) {
        mesh.getColorAt(one, tuft);
        tuft.toArray().forEach((channel, c) => (sum[c]! += channel / mesh.count));
      }
      for (const c of [0, 1, 2]) {
        const blades = Array.from({ length: color.count }, (_, v) => color.getComponent(v, c));
        const seen = (sum[c]! * blades.reduce((all, one) => all + one, 0)) / color.count;
        expect(seen / ground[c]!).toBeGreaterThan(0.75);
        expect(seen / ground[c]!).toBeLessThan(1.3);
      }
      const matrix = new Matrix4();
      mesh.getMatrixAt(0, matrix);
      const drawn = new Matrix3().getNormalMatrix(matrix);
      for (let v = 0; v < normal.count; v++) {
        const faces = new Vector3().fromBufferAttribute(normal, v).applyNormalMatrix(drawn);
        expect(faces.y).toBeGreaterThan(0.9);
      }
    });
  });
});

it('draws all tufts again after the lighter picture', () => {
  const grass = createGrass(tuftsOutside, tuftsInside, createSway());
  const drawn = () =>
    grass.object.children.map((mesh) => {
      const { count, geometry } = mesh as InstancedMesh;
      return [count, geometry.index!.count];
    });
  grass.picture('full');
  const full = drawn();
  expect(full.map(([count]) => count)).toEqual([tuftsOutside.length, tuftsInside.length]);
  grass.picture('lighter');
  drawn().forEach(([count, corners], i) => {
    expect(count).toBe(Math.ceil(full[i]![0]! / 2));
    expect(corners).toBeLessThan(full[i]![1]!);
  });
  grass.picture('full');
  expect(drawn()).toEqual(full);
});
