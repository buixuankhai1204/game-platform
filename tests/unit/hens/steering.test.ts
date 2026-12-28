import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import { YARD } from '../../../src/logic/hens/rules';
import {
  FARMER_HALF_WIDTH,
  steps,
  turned,
  walk,
  walkTowards,
} from '../../../src/logic/hens/steering';

const middle = { x: 0, z: 0 };

describe('the farmer', () => {
  it.each([4, 30, 120])('walks 3 metres in a second at %i frames per second', (rate) => {
    let [byKey, byFinger] = [middle, middle];
    for (const step of Array.from({ length: rate }, () => steps(1 / rate)).flat()) {
      byKey = walk(byKey, { x: 1, z: -1 }, step);
      byFinger = walkTowards(byFinger, { x: 0, z: 5 }, step);
    }
    expect(Math.hypot(byKey.x, byKey.z)).toBeCloseTo(3);
    expect(byFinger.z).toBeCloseTo(3);
  });

  it('stops at the fence, and on a finger without stepping past it', () => {
    const x = YARD.width / 2 - FARMER_HALF_WIDTH;
    const z = YARD.length / 2 - FARMER_HALF_WIDTH;
    expect(walk(middle, { x: 1, z: 1 }, 60)).toEqual({ x, z });
    expect(walk(middle, { x: -1, z: -1 }, 60)).toEqual({ x: -x, z: -z });
    expect(walkTowards(middle, { x: 50, z: 0 }, 60)).toEqual({ x, z: 0 });
    expect(walkTowards(middle, { x: 0.05, z: 0 }, 1 / 30)).toEqual({ x: 0.05, z: 0 });
  });
});

it('cuts a frame into steps of at most 1/30 s, and counts at most 250 ms of it', () => {
  expect(Math.max(...steps(2))).toBeLessThanOrEqual(1 / 30);
  expect(steps(2).reduce((sum, s) => sum + s, 0)).toBeCloseTo(0.25);
  expect(steps(-1)).toEqual([]);
});

it.each([
  [375, 667],
  [1440, 900],
])('turns the arrows to match the screen in a %i by %i window', (width, height) => {
  const framing = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(framing.position);
  camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
  camera.updateMatrixWorld();
  const start = new Vector3().project(camera);
  for (const angle of [0, 0.5, 1, 1.5]) {
    const [x, y] = [Math.round(Math.cos(angle * Math.PI)), Math.round(Math.sin(angle * Math.PI))];
    const to = turned({ x, y }, framing.side);
    const seen = new Vector3(to.x, 0, to.z).project(camera).sub(start);
    const [across, down] = [seen.x * width, -seen.y * height];
    expect(across / Math.hypot(across, down)).toBeCloseTo(x);
    expect(down / Math.hypot(across, down)).toBeCloseTo(y);
  }
});
