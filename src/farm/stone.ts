import { CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three';
import { CHILD_HEIGHT, STONE_WIDTH, whereabouts } from '../logic/hens/surprises';
import type { SurprisePart } from './surprises';

const POST_WIDTH = 0.3;

export function createStone(): SurprisePart {
  const post = new CylinderGeometry(POST_WIDTH / 2, POST_WIDTH / 2, CHILD_HEIGHT, 12);
  const child = new Mesh(
    post.translate(0, CHILD_HEIGHT / 2, 0),
    new MeshStandardMaterial({ color: 0x3f7fb5, roughness: 0.8 }),
  );
  const stone = new Mesh(
    new IcosahedronGeometry(STONE_WIDTH / 2, 1),
    new MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.9 }),
  );
  const object = new Group();
  object.add(child, stone);
  for (const mesh of [child, stone]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  object.visible = false;

  return {
    object,
    show(surprise) {
      object.visible = surprise?.kind === 'stone';
      if (!surprise || !object.visible) return;
      const places = whereabouts(surprise);
      if (places.child) child.position.copy(places.child);
      stone.visible = places.stone !== undefined;
      if (places.stone) stone.position.copy(places.stone);
    },
  };
}
