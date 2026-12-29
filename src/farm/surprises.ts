import { Group, type Object3D } from 'three';
import type { Surprise } from '../logic/hens/surprises';
import { createBird } from './bird';
import { createGust } from './gust';
import type { Picture } from './scenery';
import { createStone } from './stone';

export interface SurprisePart {
  object: Object3D;
  show(surprise: Surprise | null, picture: Picture): void;
}

const OUT_OF_SIGHT = -20;

export function createSurprises(
  parts: SurprisePart[] = [createStone(), createGust(), createBird()],
) {
  const object = new Group();
  object.add(...parts.map((part) => part.object));

  return {
    object,
    show(surprise: Surprise | null, picture: Picture) {
      for (const part of parts) part.show(surprise, picture);
    },
    warm(draw: () => void) {
      const before: [Object3D, boolean, boolean][] = [];
      object.traverse((each) => {
        before.push([each, each.visible, each.frustumCulled]);
        each.visible = true;
        each.frustumCulled = false;
      });
      object.position.y = OUT_OF_SIGHT;
      draw();
      object.position.y = 0;
      for (const [each, visible, culled] of before) {
        each.visible = visible;
        each.frustumCulled = culled;
      }
    },
  };
}
