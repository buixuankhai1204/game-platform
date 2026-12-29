import { Box3, PerspectiveCamera, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { plantGarden, type Plant } from '../../../src/logic/hens/planting';
import { CHILD_HEIGHT } from '../../../src/logic/hens/surprises';
import { FARMER_HEIGHT, HUD_BAR_PX, YARD } from '../../../src/logic/hens/rules';

const garden = plantGarden();
const outside = [...garden.trees, ...garden.bushes, ...garden.tuftsOutside];
const halfX = YARD.width / 2;
const halfZ = YARD.length / 2;
const yard = new Box3(new Vector3(-halfX, 0, -halfZ), new Vector3(halfX, FARMER_HEIGHT, halfZ));

const beyondFence = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(Math.max(0, Math.abs(x) - halfX), Math.max(0, Math.abs(z) - halfZ));

const WINDOWS = [
  [375, 667],
  [667, 375],
  [768, 1024],
  [1440, 900],
] as const;

const ANGLES = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);

function outline({ x, z, height, radius, sway }: Plant): Vector3[] {
  return ANGLES.flatMap((angle) =>
    Array.from({ length: 9 }, (_, i) => {
      const y = (height * i) / 8;
      const reach = radius + (sway * y) / height;
      return new Vector3(x + Math.cos(angle) * reach, y, z + Math.sin(angle) * reach);
    }),
  );
}

describe.each(WINDOWS)('in a %i by %i window', (width, height) => {
  const framing = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(framing.position);
  camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
  camera.updateMatrixWorld();

  const across = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);

  function crownShown({ x, z, height: top, radius }: Plant): number {
    const middle = new Vector3(x, top - radius, z);
    let all = 0;
    let shown = 0;
    for (let i = -1; i <= 1; i += 0.1) {
      for (let j = -1; j <= 1; j += 0.1) {
        if (Math.hypot(i, j) > 1) continue;
        const seen = middle
          .clone()
          .addScaledVector(across, i * radius)
          .addScaledVector(up, j * radius)
          .project(camera);
        const below = ((1 - seen.y) / 2) * height > HUD_BAR_PX;
        all++;
        if (Math.abs(seen.x) < 1 && seen.y > -1 && below) shown++;
      }
    }
    return shown / all;
  }

  it('at least three trees show a quarter of their crown below the top bar', () => {
    const shown = garden.trees.filter((tree) => crownShown(tree) >= 0.25);
    expect(shown.length).toBeGreaterThanOrEqual(3);
  });

  it('no plant hides a point of the yard, however far the wind bends it', () => {
    const hiding = outside.filter((plant) =>
      outline(plant).some((point) => {
        const sight = new Ray(point, point.clone().sub(camera.position).normalize());
        return sight.intersectsBox(yard);
      }),
    );
    expect(hiding).toEqual([]);
  });
});

describe('the garden', () => {
  it('has about ten trees and a few bushes of the agreed sizes, and tufts on both sides', () => {
    expect(garden.trees.length).toBeGreaterThanOrEqual(9);
    expect(garden.trees.length).toBeLessThanOrEqual(12);
    for (const tree of garden.trees) {
      expect(tree.height).toBeGreaterThanOrEqual(2.4);
      expect(tree.height).toBeLessThanOrEqual(3.2);
      expect(beyondFence(tree)).toBeGreaterThanOrEqual(1.2);
      expect(beyondFence(tree)).toBeLessThanOrEqual(2.5);
    }
    expect(garden.bushes.length).toBeGreaterThan(2);
    for (const bush of garden.bushes) expect(bush.height).toBeLessThanOrEqual(0.7);
    for (const tuft of garden.tuftsOutside) {
      expect(tuft.height).toBeLessThanOrEqual(0.45);
      expect(beyondFence(tuft)).toBeGreaterThan(0);
    }
  });

  it('keeps tufts inside the fence low and next to it', () => {
    expect(garden.tuftsInside.length).toBeGreaterThan(50);
    for (const { x, z, height } of garden.tuftsInside) {
      const toFence = Math.min(halfX - Math.abs(x), halfZ - Math.abs(z));
      expect(height).toBeLessThan(0.12);
      expect(toFence).toBeGreaterThan(0);
      expect(toFence).toBeLessThanOrEqual(1);
    }
  });

  it('grows no tuft inside a bush', () => {
    const inBush = [...garden.tuftsOutside, ...garden.tuftsInside].filter(({ x, z }) =>
      garden.bushes.some((bush) => Math.hypot(x - bush.x, z - bush.z) < bush.radius),
    );
    expect(inBush).toEqual([]);
  });

  it('grows grass thick along the foot of the fence and thinner further out', () => {
    const out = garden.tuftsOutside.map(({ x, z }) =>
      Math.max(Math.abs(x) - halfX, Math.abs(z) - halfZ),
    );
    expect(out).toEqual([...out].sort((one, other) => one - other));
    const between = (from: number, to: number) =>
      out.filter((metres) => metres >= from && metres < to).length;
    expect(between(0, 1)).toBeGreaterThan(out.length / 2);
    expect(between(0, 1)).toBeGreaterThan(2 * between(1, 2));
    expect(between(1, 2)).toBeGreaterThan(between(2, 3));
  });

  it('lets a gust bend trees and bushes far enough to be noticed', () => {
    for (const { height, sway } of [...garden.trees, ...garden.bushes]) {
      expect(sway / height).toBeGreaterThanOrEqual(0.25);
    }
  });

  it('leaves room for the child behind the middle of both far fences', () => {
    const CHILD_HALF_GAP = 0.6;
    for (const { x, z, height, radius, sway } of garden.trees) {
      const reach = radius + (sway * CHILD_HEIGHT) / height;
      if (z < -halfZ) expect(Math.abs(x) - reach).toBeGreaterThan(CHILD_HALF_GAP);
      if (x < -halfX) expect(Math.abs(z) - reach).toBeGreaterThan(CHILD_HALF_GAP);
    }
  });

  it('is the same garden every time', () => {
    expect(plantGarden()).toEqual(garden);
  });
});
