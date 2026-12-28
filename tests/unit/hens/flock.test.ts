import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createHenDrawing } from '../../../src/farm/view';
import { FARMER_START, startingFlock } from '../../../src/logic/hens/flock';
import { HEN_LENGTH, KEEP_APART, MOST_HENS, REACH, YARD } from '../../../src/logic/hens/rules';

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

it.each([5, MOST_HENS])('%i hens start apart, inside the fence, out of reach', (count) => {
  for (let run = 0; run < 200; run++) {
    const hens = startingFlock(count, Math.random);
    expect(hens.map((hen) => hen.id)).toEqual([...Array(count).keys()]);
    for (const hen of hens) {
      expect(Math.abs(hen.x)).toBeLessThanOrEqual((YARD.width - HEN_LENGTH) / 2);
      expect(Math.abs(hen.z)).toBeLessThanOrEqual((YARD.length - HEN_LENGTH) / 2);
      expect(apart(hen, FARMER_START)).toBeGreaterThan(REACH);
      for (const other of hens.slice(hen.id + 1)) {
        expect(apart(hen, other)).toBeGreaterThanOrEqual(KEEP_APART);
      }
    }
  }
});

it('draws as many hens as the latest round has, each in her place', () => {
  const drawing = createHenDrawing();
  for (const count of [5, MOST_HENS, 6]) {
    const hens = startingFlock(count, Math.random);
    drawing.show(hens);
    expect(drawing.mesh.count).toBe(count);
    const matrix = new Matrix4();
    drawing.mesh.getMatrixAt(count - 1, matrix);
    const drawn = new Vector3().setFromMatrixPosition(matrix);
    expect(apart(drawn, hens.at(-1)!)).toBeCloseTo(0);
  }
});
