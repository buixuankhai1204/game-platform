import { Box3, SkinnedMesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import {
  CHILD_HAND_AT_THROW,
  CHILD_STRIDE,
  childPose,
  createChild,
} from '../../../src/farm/child-model';

const CHILD_HEIGHT = 1.2;
const FRAME = 1 / 60;
const THROWS = 2;
const GONE = 4.2;

const child = createChild();

function shown(seconds: number, walked = 0, heading = 0) {
  child.show({ x: 0, z: 0, heading, seconds, walked });
  child.object.updateMatrixWorld(true);
  return child;
}

const boxAt = (seconds: number, walked = 0) =>
  new Box3().setFromObject(shown(seconds, walked).object, true);

it('stands on the ground, as tall as a child of 1.2 metres with a cap on', () => {
  const box = boxAt(1.3);
  expect(box.min.y).toBeCloseTo(0, 1);
  expect(box.max.y).toBeGreaterThan(CHILD_HEIGHT - 0.04);
  expect(box.max.y).toBeLessThanOrEqual(CHILD_HEIGHT);
});

it('keeps both feet out of the ground from walking up to walking off', () => {
  for (let seconds = 0; seconds < GONE; seconds += 0.05) {
    expect(boxAt(seconds, seconds * 1.5).min.y).toBeGreaterThan(-0.03);
  }
});

it('keeps a foot that is on the ground in its place while the child walks over it', () => {
  const planted = [0.01, 0.2, 0.39].map((walked) => {
    const { forward, lift } = childPose(0.5, walked).feet[0]!;
    expect(lift).toBe(0);
    return walked + forward;
  });
  for (const place of planted) expect(place).toBeCloseTo(planted[0]!, 5);
  expect(childPose(0.5, CHILD_STRIDE.cycle * 0.75).feet[0]!.lift).toBeGreaterThan(0.05);
});

it('takes the arm back before the throw and lets go where the stone starts', () => {
  const back = shown(1.7).hand();
  expect(back.z).toBeLessThan(-0.2);
  expect(back.y).toBeGreaterThan(0.9);

  const { height, ahead } = CHILD_HAND_AT_THROW;
  expect(
    shown(THROWS)
      .hand()
      .distanceTo(new Vector3(0, height, ahead)),
  ).toBeLessThan(0.01);
  const sideways = shown(THROWS, 0, Math.PI / 2).hand();
  expect(sideways.distanceTo(new Vector3(ahead, height, 0))).toBeLessThan(0.01);

  expect(shown(2.35).hand().y).toBeLessThan(0.7);
});

it('moves the hand without a jump at any moment', () => {
  let last = shown(0, 1).hand();
  for (let seconds = FRAME; seconds < GONE; seconds += FRAME) {
    const next = shown(seconds, 1).hand();
    expect(next.distanceTo(last), `at ${seconds.toFixed(2)} seconds`).toBeLessThan(0.12);
    last = next;
  }
});

it('is light enough to draw on a phone', () => {
  let [meshes, triangles] = [0, 0];
  child.object.traverse((part) => {
    if (!(part instanceof SkinnedMesh)) return;
    meshes += 1;
    triangles += part.geometry.index!.count / 3;
  });
  expect(meshes).toBeLessThan(4);
  expect(triangles).toBeGreaterThan(1000);
  expect(triangles).toBeLessThanOrEqual(6000);
});
