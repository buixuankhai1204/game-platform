import { Group, Object3D } from 'three';
import { plantGarden } from '../logic/hens/planting';
import { createGrass } from './grass';
import type { Picture } from './scenery';
import { createSway, type Wind } from './sway';
import { createTrees } from './trees';

export interface Planting {
  object: Object3D;
  picture(picture: Picture): void;
}

export interface Nature extends Planting {
  blow(wind: Wind): void;
}

export function createNature(): Nature {
  const garden = plantGarden();
  const sway = createSway();
  const plantings: Planting[] = [
    createTrees(garden.trees, garden.bushes, sway),
    createGrass(garden.tuftsOutside, garden.tuftsInside, sway),
  ];
  const object = new Group();
  object.add(...plantings.map((planting) => planting.object));
  return {
    object,
    picture(picture) {
      for (const planting of plantings) planting.picture(picture);
    },
    blow: sway.blow,
  };
}
