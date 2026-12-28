import { Matrix4, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createSpots } from '../../../src/farm/spots';
import { MOST_HENS } from '../../../src/logic/hens/rules';

const placed = ({ mesh }: ReturnType<typeof createSpots>, i: number) => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(i, matrix);
  const at = new Vector3();
  const size = new Vector3();
  matrix.decompose(at, new Quaternion(), size);
  return { at, size };
};

it('lays one spot under each of 30 hens and the farmer, on the ground below the rings', () => {
  const spots = createSpots();
  const hens = Array.from({ length: MOST_HENS }, (_, i) => ({ x: i / 10, z: -i / 10, heading: i }));
  spots.show(hens, { x: 3, z: 4 });
  expect(spots.mesh.count).toBe(MOST_HENS + 1);
  hens.forEach(({ x, z }, i) => {
    const { at, size } = placed(spots, i);
    expect(at.x).toBeCloseTo(x);
    expect(at.z).toBeCloseTo(z);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(0.02);
    expect(size.distanceTo(placed(spots, 0).size)).toBeCloseTo(0);
  });
  expect(placed(spots, MOST_HENS).at.x).toBeCloseTo(3);
  expect(placed(spots, MOST_HENS).at.z).toBeCloseTo(4);
});

it('draws as many spots as the round has hens after a smaller round', () => {
  const spots = createSpots();
  const hen = { x: 0, z: 0, heading: 0 };
  spots.show([hen, hen, hen], { x: 0, z: 0 });
  spots.show([hen], { x: 0, z: 0 });
  expect(spots.mesh.count).toBe(2);
});
