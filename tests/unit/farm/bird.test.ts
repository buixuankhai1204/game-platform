import { Box3, Mesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { birdPose, createBird } from '../../../src/farm/bird';
import {
  begunBird,
  BIRD_WINGS,
  crossingPlace,
  crossingSeconds,
} from '../../../src/logic/hens/crossings';
import { HEN_LENGTH } from '../../../src/logic/hens/rules';

const MOST_TRIANGLES = 4000;
const FRAME = 1 / 60;
const STRAIGHT = begunBird([], () => 0);
const SHORTEST_IN_YARD_SECONDS = 1.4;

const part = createBird();
const [flyer, ...below] = part.object.children as Mesh[];

function shown(seconds: number, picture: 'full' | 'lighter' = 'full') {
  part.show({ ...STRAIGHT, seconds }, picture);
  part.object.updateMatrixWorld(true);
  return part;
}

function flyerSize(seconds: number) {
  shown(seconds);
  return new Box3().setFromObject(flyer!, true).getSize(new Vector3());
}

const beating = ({ raised, lowered, folded }: ReturnType<typeof birdPose>) =>
  raised + lowered + folded > 0;

it('is as wide as the rules say while it glides, and light enough to draw twice', () => {
  const { x: wide, z: long } = flyerSize(0.4);
  expect(wide).toBeGreaterThan(BIRD_WINGS - 0.1);
  expect(wide).toBeLessThan(BIRD_WINGS + 0.05);
  expect(long).toBeGreaterThan(0.6);
  expect(long).toBeLessThan(wide * 0.7);
  expect(flyer!.geometry.getAttribute('position').count / 3).toBeLessThan(MOST_TRIANGLES);
});

it('hides a hen it flies over for less than half a second', () => {
  const { z: long } = flyerSize(0.4);
  const { from, to } = STRAIGHT;
  const metres = Math.hypot(to!.x - from.x, to!.z - from.z);
  const speed = metres / crossingSeconds(STRAIGHT);
  expect((long + HEN_LENGTH) / speed).toBeLessThan(0.5);
});

it('glides most of the way and beats its wings over even the narrowest yard', () => {
  const poses = Array.from({ length: 4 / FRAME }, (_, i) => birdPose(i * FRAME));
  expect(poses.filter(beating).length).toBeLessThan(poses.length / 2);
  const overYard = poses.slice(0.6 / FRAME, (0.6 + SHORTEST_IN_YARD_SECONDS) / FRAME);
  expect(Math.max(...overYard.map(({ raised }) => raised))).toBeGreaterThan(0.8);
  expect(Math.max(...overYard.map(({ lowered }) => lowered))).toBeGreaterThan(0.8);
  expect(overYard.some((pose) => !beating(pose))).toBe(true);
});

it('moves its wings smoothly from glide to beat and back', () => {
  for (let seconds = 0; seconds < 6; seconds += FRAME) {
    const [now, next] = [birdPose(seconds), birdPose(seconds + FRAME)];
    for (const each of ['raised', 'lowered', 'folded'] as const) {
      expect(Math.abs(next[each] - now[each])).toBeLessThan(0.3);
    }
    expect(Math.abs(next.roll - now.roll)).toBeLessThan(0.03);
  }
});

it('lifts, drops and folds the wings it is drawn with', () => {
  const frames = Array.from({ length: 3 / FRAME }, (_, i) => i * FRAME);
  const at = (each: 'raised' | 'lowered' | 'folded') =>
    frames.reduce((best, now) => (birdPose(now)[each] > birdPose(best)[each] ? now : best));
  const glide = flyerSize(0.4);
  const wingTip = (seconds: number) => {
    shown(seconds);
    const { min, max } = new Box3().setFromObject(flyer!, true);
    return { up: max.y - part.object.position.y, down: part.object.position.y - min.y };
  };
  expect(wingTip(at('raised')).up).toBeGreaterThan(wingTip(0.4).up + 0.2);
  expect(wingTip(at('lowered')).down).toBeGreaterThan(wingTip(0.4).down + 0.2);
  expect(flyerSize(at('folded')).x).toBeLessThan(glide.x - 0.05);
});

it.each(['full', 'lighter'] as const)(
  'darkens the ground right below it in the %s picture with what that picture has',
  (picture) => {
    for (const seconds of [0, 1.2, 1.9, 3]) {
      const { object } = shown(seconds, picture);
      const { x, z } = crossingPlace({ ...STRAIGHT, seconds });
      expect(below.length).toBeGreaterThan(0);
      for (const spot of below) {
        const at = spot.getWorldPosition(new Vector3());
        expect(spot.visible).toBe(picture === 'lighter');
        expect(at.distanceTo(new Vector3(x, 0, z))).toBeLessThan(0.02);
        expect(at.y).toBeGreaterThan(0);
      }
      const casting = object.children.filter(({ castShadow }) => castShadow);
      expect(casting).toEqual([flyer]);
    }
  },
);
