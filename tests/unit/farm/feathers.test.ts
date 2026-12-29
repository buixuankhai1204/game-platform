import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createFeathers, FEATHER_SECONDS } from '../../../src/farm/feathers';
import { PICKED_LOOKS_ALIKE_WITHIN_SECONDS } from '../../../src/logic/hens/rules';

function after(steps: number, seconds: number) {
  const feathers = createFeathers(() => 0.5);
  feathers.burst({ x: 2, z: 3 });
  for (let i = 0; i < steps; i++) feathers.step(seconds / steps);
  const matrix = new Matrix4();
  feathers.mesh.getMatrixAt(0, matrix);
  return { count: feathers.mesh.count, place: new Vector3().setFromMatrixPosition(matrix) };
}

describe('feathers', () => {
  it('are all gone before a picked hen has to look like the others', () => {
    expect(FEATHER_SECONDS).toBeLessThan(PICKED_LOOKS_ALIKE_WITHIN_SECONDS);
    expect(after(1, FEATHER_SECONDS - 0.01).count).toBeGreaterThan(0);
    expect(after(36, FEATHER_SECONDS + 0.001).count).toBe(0);
  });

  it('are in the same place however the time is cut into steps', () => {
    expect(after(30, 0.25).place.distanceTo(after(2, 0.25).place)).toBeLessThan(0.001);
  });

  it('move only when stepped, and a new round removes them', () => {
    expect(after(0, 0).place.x).toBeCloseTo(2);
    const feathers = createFeathers();
    feathers.burst({ x: 0, z: 0 });
    feathers.clear();
    feathers.step(0.1);
    expect(feathers.mesh.count).toBe(0);
  });
});
