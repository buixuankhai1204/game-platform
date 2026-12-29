import { InstancedMesh, Matrix3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createGrass } from '../../../src/farm/grass';
import type { Picture } from '../../../src/farm/scenery';
import { createSway } from '../../../src/farm/sway';
import { plantGarden } from '../../../src/logic/hens/planting';

const { tuftsOutside, tuftsInside } = plantGarden();

function patches(picture: Picture) {
  const grass = createGrass(tuftsOutside, tuftsInside, createSway());
  grass.picture(picture);
  const meshes: InstancedMesh[] = [];
  grass.object.traverseVisible((part) => {
    if (part instanceof InstancedMesh) meshes.push(part);
  });
  return meshes;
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

  it('turns every blade to the light like the ground, whatever the size of its tuft', () => {
    for (const mesh of meshes) {
      const normal = mesh.geometry.getAttribute('normal');
      const matrix = new Matrix4();
      mesh.getMatrixAt(0, matrix);
      const drawn = new Matrix3().getNormalMatrix(matrix);
      for (let v = 0; v < normal.count; v++) {
        const faces = new Vector3().fromBufferAttribute(normal, v).applyNormalMatrix(drawn);
        expect(faces.y).toBeGreaterThan(0.9);
      }
    }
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
    expect(count).toBe(i === 0 ? tuftsOutside.length / 2 : tuftsInside.length);
    expect(corners).toBeLessThanOrEqual(full[i]![1]!);
  });
  grass.picture('full');
  expect(drawn()).toEqual(full);
});
