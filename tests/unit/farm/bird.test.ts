import {
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Vector3,
  type BufferGeometry,
} from 'three';
import { expect, it } from 'vitest';
import { createBird, eaglePose } from '../../../src/farm/bird';
import { createHenFlock } from '../../../src/farm/hen-model';
import {
  begunBird,
  BIRD_ALONG,
  birdAlong,
  crossingPlace,
  crossingSeconds,
} from '../../../src/logic/hens/crossings';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import type { Surprise } from '../../../src/logic/hens/surprises';

const FRAME = 1 / 60;
const HALF_SECOND = 30;
const COVER_STEP = 1 / 20;
const STRAIGHT = begunBird([], () => 0);

const part = createBird();
const [flyer, ...below] = part.object.children as Mesh[];

function shown(seconds: number, picture: 'full' | 'lighter' = 'full', bird = STRAIGHT) {
  part.show({ ...bird, seconds }, picture);
  part.object.updateMatrixWorld(true);
  return part;
}

function chance(seed: number) {
  MathUtils.seededRandom(seed);
  return () => MathUtils.seededRandom();
}

const begunNearFence = () =>
  Array.from({ length: 200 }, (_, seed) => begunBird([{ x: 4, z: 6 }], chance(seed + 1))).find(
    (bird) => birdAlong({ ...bird, seconds: 0.1 }) > BIRD_ALONG.drops,
  )!;

function drawnShape(bird: Surprise, seconds: number) {
  shown(seconds, 'full', bird);
  flyer!.updateMatrix();
  return flyer!.geometry.getAttribute('position').clone().applyMatrix4(flyer!.matrix).array;
}

function farthestMove(before: ArrayLike<number>, after: ArrayLike<number>) {
  let farthest = 0;
  for (let i = 0; i < before.length; i += 3) {
    const x = after[i]! - before[i]!;
    const y = after[i + 1]! - before[i + 1]!;
    const z = after[i + 2]! - before[i + 2]!;
    farthest = Math.max(farthest, x * x + y * y + z * z);
  }
  return Math.sqrt(farthest);
}

it.each([
  ['long', STRAIGHT],
  ['hardly gliding', begunNearFence()],
])('moves without a jump and is never stiff for half a second when %s', (_, bird) => {
  const count = Math.floor(crossingSeconds(bird) / FRAME);
  const frames = Array.from({ length: count }, (_, i) => drawnShape(bird, i * FRAME));
  for (let i = 1; i < count; i++) {
    expect(farthestMove(frames[i - 1]!, frames[i]!), `frame ${i}`).toBeLessThan(0.21);
  }
  for (let i = 0; i + HALF_SECOND < count; i += 6) {
    const moves = [10, 20, HALF_SECOND].map((later) =>
      farthestMove(frames[i]!, frames[i + later]!),
    );
    expect(Math.max(...moves), `half a second from frame ${i}`).toBeGreaterThan(0.02);
  }
});

it('takes its pose from the seconds alone where the first and last stage can be over at once', () => {
  expect(eaglePose(0, 1)).toEqual(eaglePose(BIRD_ALONG.drops, 1));
  expect(eaglePose(BIRD_ALONG.climbed, 1)).toEqual(eaglePose(1, 1));
  expect(eaglePose(0, 1)).not.toEqual(eaglePose(0, 1.2));
});

it('draws in to drop, reaches out at the lowest point, then beats its wings and glides', () => {
  const [glide, drop, lowest, away] = [0.1, 0.38, BIRD_ALONG.lowest, 0.95].map((along) =>
    eaglePose(along, 0),
  );
  expect(Math.abs(glide!.drawn)).toBeLessThan(0.1);
  expect(drop!.drawn).toBeGreaterThan(0.8);
  expect(drop!.tilt).toBeLessThan(-15);
  expect(drop!.tail).toBeLessThan(0.15);
  expect(lowest!.drawn).toBeLessThan(-0.6);
  expect(lowest!.feet).toBe(1);
  expect(lowest!.tail).toBeGreaterThan(0.85);
  expect(lowest!.tilt).toBeGreaterThan(15);
  expect(away!.feet).toBe(0);
  const climb = Array.from({ length: 60 }, (_, i) => eaglePose(0.55 + i / 300, 0).raised);
  expect(Math.max(...climb.slice(20))).toBeGreaterThan(25);
  expect(Math.min(...climb)).toBeLessThan(-15);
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

function henPoints(): Vector3[] {
  const flock = createHenFlock();
  flock.show([{ x: 0, z: 0, heading: 0, walked: 0, effort: 0, dip: 0 }]);
  const each = new Matrix4();
  return flock.object.children.flatMap((child) => {
    const mesh = child as InstancedMesh<BufferGeometry>;
    const at = mesh.geometry.getAttribute('position');
    return Array.from({ length: mesh.count }, (_, i) => i).flatMap((i) => {
      mesh.getMatrixAt(i, each);
      return Array.from({ length: at.count }, (_, k) =>
        new Vector3().fromBufferAttribute(at, k).applyMatrix4(each),
      );
    });
  });
}

const HEN = henPoints().filter((_, i) => i % 4 === 0);

function hiddenShare(eagle: Mesh, points: Flat[], camera: PerspectiveCamera): number {
  const matrix = new Matrix4()
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(eagle.matrixWorld);
  const at = eagle.geometry.getAttribute('position').clone().applyMatrix4(matrix).array;
  const index = eagle.geometry.index!.array;
  const open = new Set(points);
  const corner = (i: number): Flat => [at[index[i]! * 3]!, at[index[i]! * 3 + 1]!];
  for (let i = 0; i < index.length && open.size > 0; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    for (const point of open) {
      const [first, second, third] = [
        turnOf(a, b, point),
        turnOf(b, c, point),
        turnOf(c, a, point),
      ];
      if (first * second >= 0 && second * third >= 0 && third * first >= 0) open.delete(point);
    }
  }
  return 1 - open.size / points.length;
}

it.each([
  [375, 667],
  [667, 375],
  [768, 1024],
  [1440, 900],
])('hides the whole of a standing hen for at most half a second, %i by %i', (width, height) => {
  const { position, target } = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(position);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const seen = (point: Vector3): Flat => {
    const { x, y } = point.clone().project(camera);
    return [x, y];
  };
  const place = new Matrix4();
  let [longest, mostHidden] = [0, 0];
  for (let seed = 1; seed <= 200; seed++) {
    const random = chance(seed);
    const [x, z] = [(random() - 0.5) * 8.2, (random() - 0.5) * 13.2];
    place.makeRotationY(random() * 6.3).setPosition(x, 0, z);
    const hen = outlineOf(HEN.map((point) => seen(point.clone().applyMatrix4(place))));
    const middle = new Vector3(x, 0.36, z);
    const bird = begunBird([{ x, z }], random);
    let hidden = 0;
    for (let seconds = 0; seconds < crossingSeconds(bird); seconds += COVER_STEP) {
      const at = crossingPlace({ ...bird, seconds });
      const sight = new Vector3().copy(at).sub(camera.position).normalize();
      const past = middle.clone().sub(camera.position).cross(sight).length();
      if (past > 0.4) continue;
      shown(seconds, 'full', bird);
      const share = hiddenShare(flyer!, hen, camera);
      mostHidden = Math.max(mostHidden, share);
      if (share === 1) hidden += COVER_STEP;
    }
    longest = Math.max(longest, hidden);
  }
  expect(mostHidden).toBeGreaterThan(0.5);
  expect(longest).toBeLessThanOrEqual(0.5);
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
