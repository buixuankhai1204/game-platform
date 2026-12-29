import { Box3, Matrix4, Mesh, PerspectiveCamera, SkinnedMesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { CHILD_STRIDE, childHeading, childPose, createChild } from '../../../src/farm/child-model';
import { createStone, growthOnScreen, STONE_LEAST_PX } from '../../../src/farm/stone';
import {
  CHILD_HAND,
  CHILD_HEIGHT,
  STONE_WIDTH,
  whereabouts,
  type Surprise,
} from '../../../src/logic/hens/surprises';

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

  const { height, ahead } = CHILD_HAND;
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

const thrown = (seconds: number): Surprise => ({
  kind: 'stone',
  seconds,
  from: { x: 0.2, z: -7.5 },
  to: seconds < THROWS ? null : { x: -3.5, z: -5 },
  way: 0.8,
});

it('lets the stone go from the hand, however far to the side it is thrown', () => {
  const { from, to } = thrown(THROWS);
  const [yard, target] = [0, Math.atan2(to!.x - from.x, to!.z - from.z)];
  const facing = childHeading(THROWS, { coming: 0.8, yard, target });
  child.show({ ...from, heading: facing, aim: target, seconds: THROWS, walked: 0 });
  child.object.updateMatrixWorld(true);
  expect(child.hand().distanceTo(whereabouts(thrown(THROWS)).stone as Vector3)).toBeLessThan(0.01);
});

it('turns the child from the way in to the yard, to the throw and back out', () => {
  const facing = { coming: 0.8, yard: 0, target: -1 };
  const at = (seconds: number) => childHeading(seconds, facing);
  expect([at(0), at(1.6), at(2.2)]).toEqual([0.8, 0, -1]);
  expect(Math.cos(at(3) - 0.8)).toBeCloseTo(-1);
  for (let seconds = FRAME; seconds < GONE; seconds += FRAME) {
    expect(Math.abs(at(seconds) - at(seconds - FRAME))).toBeLessThan(0.25);
  }
});

it('raises dust where the stone lands, shrinks the stone away and hides with the surprise', () => {
  const part = createStone();
  const [underChild, underStone, , stone, dust] = part.object.children as Mesh[];
  const seen = (seconds: number, picture: 'full' | 'lighter' = 'lighter') => {
    part.show(thrown(seconds), picture);
    return [underChild!, underStone!, stone!, dust!].map(({ visible }) => visible);
  };
  expect(seen(1)).toEqual([true, false, true, false]);
  expect(seen(2.6)).toEqual([true, true, true, false]);
  expect(seen(2.8)).toEqual([true, true, true, true]);
  expect(seen(2.8, 'full')).toEqual([false, false, true, true]);
  expect(seen(4)).toEqual([true, false, false, false]);
  part.show(null, 'full');
  expect(part.object.visible).toBe(false);
});

it('draws the stone wider in a small window only', () => {
  const camera = new PerspectiveCamera(40, 1, 0.5, 500);
  camera.position.z = 20;
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(new Matrix4().copy(camera.matrixWorld).invert());
  const place = new Vector3();
  const width = (height: number) => {
    const metres = STONE_WIDTH * growthOnScreen(camera, height, place);
    return (metres * height) / (2 * 20 * Math.tan(Math.PI / 9));
  };
  expect(width(375)).toBeCloseTo(STONE_LEAST_PX);
  expect(width(4000)).toBeGreaterThan(STONE_LEAST_PX * 2);
  expect(growthOnScreen(camera, 4000, place)).toBe(1);
});
