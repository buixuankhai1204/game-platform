import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Vector2,
  Vector3,
} from 'three';
import type { Spot } from '../logic/hens/steering';
import { childSize, STONE_SECONDS, STONE_WIDTH, whereabouts } from '../logic/hens/surprises';
import { childHeading, createChild } from './child-model';
import { grain } from './hen-model';
import { createSpot, flatSquare, softCircle } from './spots';
import type { SurprisePart } from './surprises';

export const STONE_LEAST_PX = { phone: 9, desk: 13 };
const SMALLER_SIDE = { phone: 450, desk: 900 };

const { stands, throws, lands } = STONE_SECONDS;
const GROWS = { from: throws + 0.1, until: throws + 0.45 };
const TUMBLE = 11;
const SHRINKS = { from: lands + 0.6, until: lands + 1.1 };
const DUST = { seconds: 0.8, puffs: 16, out: 0.6, up: 0.35, from: 0.3, to: 0.75, opacity: 0.8 };
const UNDER_CHILD = 0.55;
const UNDER_STONE = 1.8 * STONE_WIDTH;

const share = (seconds: number, from: number, until: number) =>
  Math.min(Math.max((seconds - from) / (until - from), 0), 1);

const heading = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);

function createDust() {
  const material = new MeshLambertMaterial({
    color: 0xe0c08f,
    alphaMap: softCircle(),
    transparent: true,
    depthWrite: false,
  });
  const mesh = new InstancedMesh(flatSquare(), material, DUST.puffs);
  mesh.frustumCulled = false;
  const place = new Object3D();
  return {
    mesh,
    show(at: Spot, since: number) {
      mesh.visible = since >= 0 && since < DUST.seconds;
      if (!mesh.visible) return;
      const along = since / DUST.seconds;
      const spread = 1 - (1 - along) ** 3;
      material.opacity = DUST.opacity * (1 - along);
      for (let i = 0; i < DUST.puffs; i++) {
        const angle = i * 2.4;
        const own = 0.35 + 0.65 * ((i * 0.618) % 1);
        const out = DUST.out * own * spread;
        const size = (DUST.from + (DUST.to - DUST.from) * spread) * (1.25 - 0.5 * own);
        const up = 0.03 + i * 0.004 + DUST.up * (1.1 - own) * spread;
        place.position.set(at.x + Math.sin(angle) * out, up, at.z + Math.cos(angle) * out);
        place.scale.setScalar(size);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const ONTO_VIEW = new Vector3();

function roughStone() {
  const geometry = new IcosahedronGeometry(STONE_WIDTH / 2, 1);
  const at = geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)].map((each) => each / STONE_WIDTH);
    const dent =
      0.78 + 0.4 * grain(Math.round(x! * 50) + Math.round(y! * 50) * 7, Math.round(z! * 50));
    at.setXYZ(i, at.getX(i) * dent * 1.2, at.getY(i) * dent * 0.8, at.getZ(i) * dent * 0.95);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function growthOnScreen(camera: PerspectiveCamera, window: Vector2, at: Vector3) {
  const depth = -ONTO_VIEW.copy(at).applyMatrix4(camera.matrixWorldInverse).z;
  const pixelsWide = (STONE_WIDTH * camera.projectionMatrix.elements[5]! * window.y) / 2 / depth;
  const { phone, desk } = STONE_LEAST_PX;
  const smaller = Math.min(window.x, window.y);
  const least = phone + (desk - phone) * share(smaller, SMALLER_SIDE.phone, SMALLER_SIDE.desk);
  return Math.max(least / pixelsWide, 1);
}

export function createStone(): SurprisePart {
  const child = createChild();
  const dust = createDust();
  const underChild = createSpot(UNDER_CHILD);
  const underStone = createSpot(UNDER_STONE);
  const stone = new Mesh(
    roughStone(),
    new MeshStandardMaterial({
      color: 0x8f897d,
      emissive: 0x5c5952,
      roughness: 0.9,
      flatShading: true,
    }),
  );
  stone.castShadow = true;
  const place = new Vector3();
  const window = new Vector2();
  let grown = 0;
  let left = 1;
  stone.onBeforeRender = (renderer, _scene, camera) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const most = growthOnScreen(camera, renderer.getSize(window), place);
    const size = (1 + (most - 1) * grown) * left;
    stone.scale.setScalar(size);
    stone.position.y = Math.max(place.y, (STONE_WIDTH / 2) * size);
    stone.updateMatrixWorld();
    underStone.scale.set(UNDER_STONE * size, 1, UNDER_STONE * size);
    underStone.updateMatrixWorld();
  };
  const object = new Group();
  object.add(underChild, underStone, child.object, stone, dust.mesh);
  object.visible = false;

  return {
    object,
    show(surprise, picture) {
      object.visible = surprise?.kind === 'stone';
      if (!surprise || !object.visible) return;
      const { seconds, from, to, way } = surprise;
      const places = whereabouts(surprise);
      const at = places.child ?? { ...from, y: 0 };
      const fromStand = Math.hypot(at.x - from.x, at.z - from.z);
      const yard = heading(from, { x: 0, z: 0 });
      const target = to && heading(from, to);
      child.show({
        x: at.x,
        z: at.z,
        heading: childHeading(seconds, { coming: way, yard, target }),
        aim: target ?? yard,
        seconds,
        walked: seconds < stands ? -fromStand : fromStand,
      });
      object.updateMatrixWorld(true);
      place.copy(places.stone ?? child.hand());
      grown = places.stone ? share(seconds, GROWS.from, GROWS.until) : 0;
      const childs = childSize(seconds);
      left = places.stone ? 1 - share(seconds, SHRINKS.from, SHRINKS.until) : childs;
      stone.visible = left > 0;
      stone.position.copy(place);
      const turned = share(seconds, throws, lands) * (lands - throws) * TUMBLE;
      stone.rotation.set(turned, turned * 0.4, 0);
      dust.show(place, seconds - lands);
      underChild.visible = picture === 'lighter' && childs > 0;
      underChild.scale.set(UNDER_CHILD * childs, 1, UNDER_CHILD * childs);
      underChild.position.setX(at.x).setZ(at.z);
      underStone.visible = picture === 'lighter' && places.stone !== undefined && stone.visible;
      underStone.position.setX(place.x).setZ(place.z);
    },
  };
}
