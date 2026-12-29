import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Plant } from '../logic/hens/planting';
import type { Planting } from './nature';
import { bending, rootedAt, type Sway } from './sway';

const BARK = 0x6b4a2f;
const GREENS = [0x6a7f45, 0x778a4c, 0x5f7440];
const TRUNK_RADIUS = 0.09;
const WIDEST_CONE = { height: 4 / 3, radius: (2 * Math.SQRT2) / 3 };

function part(shape: BufferGeometry, plant: Plant, color: number, flutter: number) {
  const tint = new Color(color);
  const { count } = shape.getAttribute('position');
  const colors = Array.from({ length: count }, () => tint.toArray()).flat();
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
  bending(shape, plant.height, (share) => ({ lean: share ** 1.5, flutter: flutter * share }));
  return rootedAt(shape.translate(plant.x, 0, plant.z), plant);
}

const cone = (radius: number, height: number, from: number) =>
  new ConeGeometry(radius, height, 12, 4).translate(0, from + height / 2, 0);

function tree(plant: Plant, i: number): BufferGeometry[] {
  const crown = plant.radius * WIDEST_CONE.height;
  const trunk = plant.height - crown;
  return [
    part(
      new CylinderGeometry(TRUNK_RADIUS * 0.7, TRUNK_RADIUS, trunk, 7, 3).translate(
        0,
        trunk / 2,
        0,
      ),
      plant,
      BARK,
      0,
    ),
    part(
      cone(plant.radius * WIDEST_CONE.radius, crown, trunk),
      plant,
      GREENS[i % GREENS.length]!,
      0.5,
    ),
  ];
}

const bush = (plant: Plant, i: number) =>
  part(
    cone(plant.radius * WIDEST_CONE.radius, plant.height, 0),
    plant,
    GREENS[i % GREENS.length]!,
    0.5,
  );

export function createTrees(
  trees: readonly Plant[],
  bushes: readonly Plant[],
  sway: Sway,
): Planting {
  const parts = [...trees.flatMap(tree), ...bushes.map(bush)];
  const mesh = new Mesh(
    mergeGeometries(parts),
    sway.look(new MeshLambertMaterial({ vertexColors: true })),
  );
  parts.forEach((one) => one.dispose());
  mesh.customDepthMaterial = sway.shadow();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { object: mesh, picture: () => {} };
}
