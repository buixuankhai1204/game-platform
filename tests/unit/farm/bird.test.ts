import {
  Box3,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Vector3,
  type Object3D,
} from 'three';
import { expect, it } from 'vitest';
import { birdPose, createBird } from '../../../src/farm/bird';
import { createHenFlock } from '../../../src/farm/hen-model';
import {
  begunBird,
  BIRD_WINGS,
  crossingPlace,
  crossingSeconds,
} from '../../../src/logic/hens/crossings';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';

const MOST_TRIANGLES = 4000;
const FRAME = 1 / 60;
const COVER_STEP = 1 / 40;
const STRAIGHT = begunBird([], () => 0);
const WIDEST_WINGS = 1.8;
const BODY_HALF = 0.25;
const WINGS_FROM = 0.1;
const SHORTEST_IN_YARD_SECONDS = 9 / 5;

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

type Flat = [x: number, y: number];

const turnOf = ([ax, ay]: Flat, [bx, by]: Flat, [cx, cy]: Flat) =>
  (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

function outlineOf(points: Flat[]): Flat[] {
  const sorted = [...points].sort(([ax, ay], [bx, by]) => ax - bx || ay - by);
  const half = (from: Flat[]) => {
    const kept: Flat[] = [];
    for (const point of from) {
      while (kept.length > 1 && turnOf(kept.at(-2)!, kept.at(-1)!, point) <= 0) kept.pop();
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const coverAll = (outlines: Flat[][], points: Flat[]) =>
  points.every((point) =>
    outlines.some((outline) =>
      outline.every((from, i) => turnOf(from, outline[(i + 1) % outline.length]!, point) >= 0),
    ),
  );

function pointsOf(object: Object3D): Vector3[] {
  object.updateMatrixWorld(true);
  const points: Vector3[] = [];
  object.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const position = part.geometry.getAttribute('position');
    const each = new Matrix4();
    for (let i = 0; i < (part instanceof InstancedMesh ? part.count : 1); i++) {
      if (part instanceof InstancedMesh) part.getMatrixAt(i, each);
      for (let at = 0; at < position.count; at++) {
        points.push(
          new Vector3()
            .fromBufferAttribute(position, at)
            .applyMatrix4(each)
            .applyMatrix4(part.matrixWorld),
        );
      }
    }
  });
  return points;
}

function cornersOf(points: Vector3[]): Vector3[] {
  const ways = Array.from({ length: 48 }, (_, i) =>
    new Vector3(Math.sin(i * 2.4), ((i % 4) - 1.5) / 1.5, Math.cos(i * 2.4)).normalize(),
  );
  return [
    ...new Set(
      ways.map((way) =>
        points.reduce((most, point) => (point.dot(way) > most.dot(way) ? point : most)),
      ),
    ),
  ];
}

const WINDOWS = [
  [375, 667],
  [667, 375],
  [768, 1024],
  [1440, 900],
] as const;

it.each(WINDOWS)(
  'hides the whole of a standing hen for at most half a second, %i by %i',
  (width, height) => {
    const { position, target } = frame(width, height, keptClear(width, height));
    const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
    camera.position.copy(position);
    camera.lookAt(target.x, target.y, target.z);
    camera.updateMatrixWorld();
    const seen = (points: Vector3[], at: Matrix4) =>
      points.map((point): Flat => {
        const { x, y } = point.clone().applyMatrix4(at).project(camera);
        return [x, y];
      });
    const flock = createHenFlock();
    flock.show([{ x: 0, z: 0, heading: 0, walked: 0, effort: 0, dip: 0 }]);
    const hen = cornersOf(pointsOf(flock.object));
    part.show({ ...STRAIGHT, seconds: 0 }, 'full');
    part.object.position.set(0, 0, 0);
    part.object.rotation.y = 0;
    const glides = pointsOf(flyer!).map((at) => at.multiplyScalar(WIDEST_WINGS / BIRD_WINGS));
    const eagle = [
      glides.filter(({ x }) => x <= -WINGS_FROM),
      glides.filter(({ x }) => Math.abs(x) <= BODY_HALF),
      glides.filter(({ x }) => x >= WINGS_FROM),
    ].map(cornersOf);
    const place = new Matrix4();
    let longest = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const random = () => MathUtils.seededRandom();
      MathUtils.seededRandom(seed);
      const [x, z] = [(random() - 0.5) * 8.2, (random() - 0.5) * 13.2];
      const standing = outlineOf(
        seen(hen, place.makeRotationY(random() * 6.3).setPosition(x, 0, z)),
      );
      const bird = begunBird([{ x, z }], random);
      let hidden = 0;
      for (let seconds = 0; seconds < crossingSeconds(bird); seconds += COVER_STEP) {
        const at = crossingPlace({ ...bird, seconds });
        if (Math.hypot(at.x - x, at.z - z) > 4.5) continue;
        place.makeRotationY(bird.way).setPosition(at.x, at.y, at.z);
        if (
          coverAll(
            eagle.map((points) => outlineOf(seen(points, place))),
            standing,
          )
        )
          hidden += COVER_STEP;
      }
      longest = Math.max(longest, hidden);
    }
    expect(longest).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(0.5);
  },
);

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
