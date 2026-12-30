import { Color, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  createFeathers,
  FEATHER_SECONDS,
  FLOATING_FEATHERS,
  FLOATING_SECONDS,
  PICKED_FEATHERS,
  STARTLED_FEATHERS,
} from '../../../src/farm/feathers';
import { MOST_HENS, PICKED_LOOKS_ALIKE_WITHIN_SECONDS } from '../../../src/logic/hens/rules';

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

  it('fly from 30 startled hens at once, and from a hen picked meanwhile', () => {
    const feathers = createFeathers(() => 0.5);
    const hens = Array.from({ length: MOST_HENS }, (_, i) => ({ x: i, z: -i }));
    for (const hen of hens) feathers.burst(hen, STARTLED_FEATHERS);
    feathers.burst({ x: 50, z: 50 });
    expect(feathers.mesh.count).toBe(MOST_HENS * STARTLED_FEATHERS + PICKED_FEATHERS);
    const matrix = new Matrix4();
    for (const [i, { x, z }] of hens.entries()) {
      feathers.mesh.getMatrixAt(i * STARTLED_FEATHERS, matrix);
      const at = new Vector3().setFromMatrixPosition(matrix);
      expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(1e-5);
    }
  });

  it('keep place and colour when those of an earlier hen are gone', () => {
    const feathers = createFeathers(() => 0.5);
    feathers.burst({ x: 0, z: 0 }, 3);
    feathers.step(0.3);
    feathers.burst({ x: 9, z: 9 }, 3);
    const look = (i: number) => {
      const [matrix, colour] = [new Matrix4(), new Color()];
      feathers.mesh.getMatrixAt(i, matrix);
      feathers.mesh.getColorAt(i, colour);
      return { x: new Vector3().setFromMatrixPosition(matrix).x, colour: colour.getHex() };
    };
    const before = look(4);
    feathers.step(FEATHER_SECONDS - 0.3);
    expect(feathers.mesh.count).toBe(3);
    expect(look(1).colour).toBe(before.colour);
    expect(Math.abs(look(1).x - 9)).toBeLessThan(2);
  });

  it('float down to the ground from a startled hen, a few of them, and lie there', () => {
    const feathers = createFeathers(() => 0.5);
    feathers.burst({ x: 1, z: 1 }, STARTLED_FEATHERS, FLOATING_FEATHERS);
    expect(feathers.mesh.count).toBe(STARTLED_FEATHERS);
    const height = () => {
      const matrix = new Matrix4();
      feathers.mesh.getMatrixAt(0, matrix);
      return new Vector3().setFromMatrixPosition(matrix).y;
    };
    feathers.step(FEATHER_SECONDS);
    expect(feathers.mesh.count).toBe(FLOATING_FEATHERS);
    expect(height()).toBeGreaterThan(0.3);
    feathers.step(FLOATING_SECONDS.least - FEATHER_SECONDS - 0.1);
    expect(feathers.mesh.count).toBe(FLOATING_FEATHERS);
    expect(height()).toBeLessThan(0.05);
    expect(height()).toBeGreaterThan(0);
    feathers.step(FLOATING_SECONDS.most - FLOATING_SECONDS.least + 0.1);
    expect(feathers.mesh.count).toBe(0);
  });

  it('lie on the ground for a while and go one after another', () => {
    let chance = 0;
    const feathers = createFeathers(() => (chance = (chance + 0.37) % 1));
    feathers.burst({ x: 0, z: 0 }, STARTLED_FEATHERS, FLOATING_FEATHERS);
    const counts = new Set<number>();
    for (let i = 0; i < FLOATING_SECONDS.most * 100; i++) {
      feathers.step(0.01);
      if (i > FEATHER_SECONDS * 100) counts.add(feathers.mesh.count);
    }
    expect([...counts]).toEqual([3, 2, 1, 0]);
  });

  it('stay on the ground when hens are picked after a stone among 30 hens', () => {
    const feathers = createFeathers(() => 0.5);
    for (let i = 0; i < MOST_HENS; i++) {
      feathers.burst({ x: i, z: 0 }, STARTLED_FEATHERS, FLOATING_FEATHERS);
    }
    feathers.step(FLOATING_SECONDS.least - 0.1);
    for (let i = 0; i < 3; i++) feathers.burst({ x: 50, z: 50 });
    expect(feathers.mesh.count).toBe(MOST_HENS * FLOATING_FEATHERS + 3 * PICKED_FEATHERS);
  });

  it('are brown and cream, never blue or white', () => {
    const feathers = createFeathers(() => 0.5);
    feathers.burst({ x: 0, z: 0 });
    for (let i = 0; i < feathers.mesh.count; i++) {
      const colour = new Color();
      feathers.mesh.getColorAt(i, colour);
      expect(colour.b).toBeLessThan(0.4 * colour.r);
      expect(colour.g).toBeLessThan(colour.r);
    }
  });

  it('make room for new ones by dropping the oldest', () => {
    const feathers = createFeathers(() => 0.5);
    for (let i = 0; i < 2 * MOST_HENS; i++) feathers.burst({ x: i, z: 0 });
    const matrix = new Matrix4();
    feathers.mesh.getMatrixAt(feathers.mesh.count - 1, matrix);
    expect(feathers.mesh.count).toBeLessThanOrEqual(feathers.mesh.instanceMatrix.count);
    expect(new Vector3().setFromMatrixPosition(matrix).x).toBeCloseTo(2 * MOST_HENS - 1);
  });
});
