import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sunLight } from '../../../src/farm/scenery';
import { plantGarden, type Garden } from '../../../src/logic/hens/planting';

const CORNERS = [-1, 1].flatMap((x) => [-1, 1].map((z) => ({ x, z })));

function outsideShadowMap(garden: Garden): Vector3[] {
  const sun = sunLight(garden);
  sun.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const { camera } = sun.shadow;
  camera.updateProjectionMatrix();
  const down = sun.position.clone().negate();
  return [...garden.trees, ...garden.bushes]
    .flatMap(({ x, z, height, radius, sway }) =>
      CORNERS.flatMap((side) => {
        const reach = radius + sway;
        const foot = new Vector3(x + side.x * reach, 0, z + side.z * reach);
        const top = foot.clone().setY(height);
        const shadowEnd = top.clone().addScaledVector(down, height / -down.y);
        expect(shadowEnd.y).toBeCloseTo(0);
        return [foot, top, shadowEnd];
      }),
    )
    .filter((point) => {
      const { x, y, z } = point.clone().project(camera);
      return Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1 + 1e-6;
    });
}

it('sees every tree and bush from the sun, to the end of its shadow', () => {
  expect(outsideShadowMap(plantGarden())).toEqual([]);
});

it('still does when trees stand further out or grow taller', () => {
  const garden = plantGarden();
  const moved = [
    { x: 9, z: -11, height: 6, radius: 1.5, sway: 0.6 },
    { x: -9, z: 11, height: 6, radius: 1.5, sway: 0.6 },
  ];
  expect(outsideShadowMap({ ...garden, trees: [...garden.trees, ...moved] })).toEqual([]);
});
