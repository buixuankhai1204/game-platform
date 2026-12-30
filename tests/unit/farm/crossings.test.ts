import { InstancedMesh, Matrix4, Object3D, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createBird } from '../../../src/farm/bird';
import { createGust } from '../../../src/farm/gust';
import { begunBird, begunGust, crossingPlace } from '../../../src/logic/hens/crossings';

const shadowsOf = (object: Object3D) => {
  let casting = 0;
  object.traverse((each) => {
    if (each.castShadow) casting++;
  });
  return casting;
};

it('shows each part during its own kind only, and nothing before or after', () => {
  const gust = begunGust();
  const bird = begunBird([], () => 0.3);
  for (const [part, own, other] of [
    [createGust(), gust, bird],
    [createBird(), bird, gust],
  ] as const) {
    expect(part.object.visible).toBe(false);
    part.show({ ...own, seconds: 1 }, 'full');
    expect(part.object.visible).toBe(true);
    part.show(other, 'full');
    expect(part.object.visible).toBe(false);
    part.show(own, 'full');
    part.show(null, 'full');
    expect(part.object.visible).toBe(false);
  }
});

it('blows its flakes round the place of the gust, fewer in the lighter picture, without shadows', () => {
  const part = createGust();
  const mesh = part.object as InstancedMesh;
  const gust = { ...begunGust(), seconds: 1.75 };
  part.show(gust, 'full');
  const full = mesh.count;
  const { x } = crossingPlace(gust);
  const matrix = new Matrix4();
  for (let i = 0; i < full; i++) {
    mesh.getMatrixAt(i, matrix);
    const at = new Vector3().setFromMatrixPosition(matrix);
    expect(Math.abs(at.x - x)).toBeLessThan(4);
    expect(at.y).toBeGreaterThan(0.7);
  }
  part.show(gust, 'lighter');
  expect(mesh.count).toBeGreaterThan(0);
  expect(mesh.count).toBeLessThan(full);
  expect(shadowsOf(part.object)).toBe(0);
});

it('has the bird cast one shadow', () => {
  expect(shadowsOf(createBird().object)).toBe(1);
});

it('flies the bird head first where the rules say it is', () => {
  const { object, show } = createBird();
  const bird = { ...begunBird([{ x: 2, z: 1 }], () => 0.3), seconds: 1 };
  show(bird, 'full');
  const before = object.position.clone();
  expect(before).toMatchObject(crossingPlace(bird));
  show({ ...bird, seconds: 1.2 }, 'full');
  const flown = object.position.clone().sub(before).setY(0).normalize();
  const ahead = new Vector3(0, 0, 1).applyEuler(object.rotation);
  expect(flown.distanceTo(ahead)).toBeCloseTo(0);
});
