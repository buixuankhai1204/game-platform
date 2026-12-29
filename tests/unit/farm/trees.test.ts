import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { createSway } from '../../../src/farm/sway';
import { createTrees } from '../../../src/farm/trees';
import { plantGarden } from '../../../src/logic/hens/planting';

it('grows every tree and bush to its height and lets it cast a shadow', () => {
  const { trees, bushes } = plantGarden();
  const grown = new Map<string, number>();
  const key = (x: number, z: number) => `${x.toFixed(3)} ${z.toFixed(3)}`;
  createTrees(trees, bushes, createSway()).object.traverse((part) => {
    if (!(part instanceof Mesh) || !part.castShadow) return;
    const position = part.geometry.getAttribute('position');
    const rooted = part.geometry.getAttribute('rooted');
    for (let i = 0; i < position.count; i++) {
      const place = key(rooted.getX(i), rooted.getY(i));
      grown.set(place, Math.max(grown.get(place) ?? 0, position.getY(i)));
    }
  });
  for (const { x, z, height } of [...trees, ...bushes]) {
    expect(grown.get(key(x, z))).toBeCloseTo(height, 1);
  }
});
