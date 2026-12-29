import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIRD_WINGS, crossingPlace } from '../logic/hens/crossings';
import type { SurprisePart } from './surprises';

const BODY = { wide: 0.18, high: 0.14, long: 0.75 };
const WINGS = { high: 0.05, long: 0.26, ahead: 0.08 };

export function createBird(): SurprisePart {
  const object = new Mesh(
    mergeGeometries([
      new BoxGeometry(BODY.wide, BODY.high, BODY.long),
      new BoxGeometry(BIRD_WINGS, WINGS.high, WINGS.long).translate(0, 0, WINGS.ahead),
    ]),
    new MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 }),
  );
  object.castShadow = true;
  object.visible = false;

  return {
    object,
    show(surprise) {
      object.visible = surprise?.kind === 'bird';
      if (!surprise || !object.visible) return;
      object.position.copy(crossingPlace(surprise));
      object.rotation.y = surprise.way;
    },
  };
}
