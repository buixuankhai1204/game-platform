import {
  DataTexture,
  InstancedMesh,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';
import { MOST_HENS } from '../logic/hens/rules';
import type { Spot } from '../logic/hens/steering';

const HEIGHT = 0.008;
const DARKEST = 0.5;
const SOLID_WITHIN = 0.35;
const UNDER_HEN = { wide: 0.66, long: 0.9 };
const UNDER_FARMER = { wide: 0.8, long: 0.8 };

const SOFT_PIXELS = 64;

export function softCircle() {
  const data = new Uint8Array(SOFT_PIXELS * SOFT_PIXELS * 4);
  for (let y = 0; y < SOFT_PIXELS; y++) {
    for (let x = 0; x < SOFT_PIXELS; x++) {
      const from = Math.hypot(x + 0.5 - SOFT_PIXELS / 2, y + 0.5 - SOFT_PIXELS / 2);
      const inside = (1 - from / (SOFT_PIXELS / 2 - 1)) / (1 - SOLID_WITHIN);
      const t = Math.min(Math.max(inside, 0), 1);
      data.fill(
        255 * t * t * (3 - 2 * t),
        (y * SOFT_PIXELS + x) * 4,
        (y * SOFT_PIXELS + x) * 4 + 4,
      );
    }
  }
  const texture = new DataTexture(data, SOFT_PIXELS, SOFT_PIXELS);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const flatSquare = () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

const softDark = () =>
  new MeshBasicMaterial({
    color: 0x000000,
    alphaMap: softCircle(),
    opacity: DARKEST,
    transparent: true,
    depthWrite: false,
  });

export function createSpot(wide: number) {
  const mesh = new Mesh(flatSquare(), softDark());
  mesh.scale.set(wide, 1, wide);
  mesh.position.y = HEIGHT;
  return mesh;
}

export function createSpots() {
  const mesh = new InstancedMesh(flatSquare(), softDark(), MOST_HENS + 1);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const place = new Object3D();
  return {
    mesh,
    show(hens: readonly (Spot & { heading: number })[], farmer: Spot) {
      const all = [
        ...hens.map((hen) => ({ ...hen, ...UNDER_HEN })),
        { ...farmer, heading: 0, ...UNDER_FARMER },
      ];
      mesh.count = all.length;
      all.forEach(({ x, z, heading, wide, long }, i) => {
        place.position.set(x, HEIGHT, z);
        place.rotation.y = heading;
        place.scale.set(wide, 1, long);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
