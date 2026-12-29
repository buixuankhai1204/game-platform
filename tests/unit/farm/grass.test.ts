import { InstancedMesh } from 'three';
import { expect, it } from 'vitest';
import { createGrass } from '../../../src/farm/grass';
import { createSway } from '../../../src/farm/sway';
import { plantGarden } from '../../../src/logic/hens/planting';

it('draws half of the tufts in the lighter picture and all of them again in the full one', () => {
  const { tuftsOutside, tuftsInside } = plantGarden();
  const grass = createGrass(tuftsOutside, tuftsInside, createSway());
  const tufts = () => {
    let count = 0;
    grass.object.traverse((part) => {
      if (part instanceof InstancedMesh) count += part.count;
    });
    return count;
  };
  const all = tuftsOutside.length + tuftsInside.length;
  grass.picture('lighter');
  expect(tufts()).toBe(all / 2);
  grass.picture('full');
  expect(tufts()).toBe(all);
});
