import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createGust } from '../../../src/farm/gust';
import type { Picture } from '../../../src/farm/scenery';
import { begunGust, crossingSeconds } from '../../../src/logic/hens/crossings';
import { HEN_LENGTH, YARD } from '../../../src/logic/hens/rules';
import { WIND_WAY } from '../../../src/logic/hens/wind';

const HEN_HEADS = 0.75;
const SEEN_COMING = 15;
const GUST = begunGust();
const LASTS = crossingSeconds(GUST);

const part = createGust();
const mesh = part.object as InstancedMesh;

function leavesAt(seconds: number, picture: Picture = 'full') {
  part.show({ ...GUST, seconds }, picture);
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(i, matrix);
    const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()];
    matrix.decompose(at, turned, size);
    return { at, turned, size: size.x };
  });
}

it('blows about 40 leaves with the wind, tumbling, above the heads of the hens', () => {
  for (let seconds = 0.5; seconds < LASTS - 0.6; seconds += 0.25) {
    const [before, after] = [leavesAt(seconds), leavesAt(seconds + 0.1)];
    expect(before.length).toBeGreaterThanOrEqual(35);
    before.forEach(({ at, turned }, i) => {
      const moved = after[i]!.at.clone().sub(at);
      expect(moved.x * WIND_WAY.x + moved.z * WIND_WAY.z).toBeGreaterThan(0.2);
      expect(turned.angleTo(after[i]!.turned)).toBeGreaterThan(0.1);
      expect(at.y).toBeGreaterThan(HEN_HEADS);
    });
  }
});

it('lets the leaves come down from the height of the trees', () => {
  const mean = (seconds: number) => {
    const leaves = leavesAt(seconds);
    return leaves.reduce((sum, { at }) => sum + at.y, 0) / leaves.length;
  };
  expect(mean(0.4)).toBeGreaterThan(mean(LASTS / 2) + 0.7);
});

it('grows the leaves from nothing and has none left when the gust ends', () => {
  const largest = (seconds: number) => Math.max(...leavesAt(seconds).map(({ size }) => size));
  expect(largest(0.001)).toBeLessThan(0.01);
  expect(largest(LASTS / 2)).toBeGreaterThan(0.9);
  expect(largest(LASTS - 0.001)).toBeLessThan(0.01);
  part.show(null, 'full');
  expect(mesh.visible).toBe(false);
});

it.each(['full', 'lighter'] as const)(
  'has leaves over the yard before the hens run, in the %s picture',
  (picture) => {
    const over = leavesAt(0.7, picture).filter(
      ({ at, size }) =>
        Math.abs(at.x) < YARD.width / 2 && Math.abs(at.z) < YARD.length / 2 && size > 0.8,
    );
    expect(over.length).toBeGreaterThanOrEqual(SEEN_COMING);
  },
);

it.each(['full', 'lighter'] as const)('keeps leaves far smaller than hens, %s', (picture) => {
  mesh.geometry.computeBoundingBox();
  const { z: long } = mesh.geometry.boundingBox!.getSize(new Vector3());
  for (const { size } of leavesAt(LASTS / 2, picture)) {
    expect(size * long).toBeLessThan(0.75 * HEN_LENGTH);
  }
});
