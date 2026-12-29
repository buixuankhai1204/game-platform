import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_FOV_DEGREES, frame, keptClear } from '../../../src/logic/hens/framing';
import {
  FARMER_HEIGHT,
  FENCE_HEIGHT,
  FENCE_POST_WIDTH,
  HEN_LENGTH,
  HUD_BAR_PX,
  HUD_STRIP_PX,
  SMALLEST_FAR_HEN_PX,
  YARD,
} from '../../../src/logic/hens/rules';

const x = YARD.width / 2;
const z = YARD.length / 2;
const outerX = x + FENCE_POST_WIDTH / 2;
const outerZ = z + FENCE_POST_WIDTH / 2;

function screen(width: number, height: number) {
  const framing = frame(width, height, keptClear(width, height));
  const camera = new PerspectiveCamera(CAMERA_FOV_DEGREES, width / height, 0.5, 500);
  camera.position.copy(framing.position);
  camera.lookAt(framing.target.x, framing.target.y, framing.target.z);
  camera.updateMatrixWorld();
  const pixel = (px: number, py: number, pz: number) => {
    const p = new Vector3(px, py, pz).project(camera);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  };
  return { framing, pixel };
}

const WINDOWS = [
  [375, 667, 'short'],
  [667, 375, 'long'],
  [768, 1024, 'short'],
  [1440, 900, 'long'],
  [1024, 1366, 'short'],
  [2560, 1440, 'long'],
  [3840, 2160, 'long'],
] as const;

describe.each(WINDOWS)('a %i by %i window', (width, height, side) => {
  const { framing, pixel } = screen(width, height);

  it('looks from the side that puts the long side of the yard along the window', () => {
    expect(framing.side).toBe(side);
    const along = side === 'short' ? framing.position.x : framing.position.z;
    expect(along).toBeCloseTo(0);
  });

  it('shows ground, fence and farmer whole below the room kept for text, and fills the room it has', () => {
    const points = [-outerX, outerX].flatMap((px) =>
      [-outerZ, outerZ].flatMap((pz) =>
        [0, FENCE_HEIGHT, FARMER_HEIGHT].map((py) => pixel(px, py, pz)),
      ),
    );
    const left = Math.min(...points.map((p) => p.x));
    const right = width - Math.max(...points.map((p) => p.x));
    const top = Math.min(...points.map((p) => p.y)) - keptClear(width, height);
    const bottom = height - Math.max(...points.map((p) => p.y));
    expect(Math.min(left, right, top, bottom)).toBeGreaterThan(0);
    expect(Math.min(left + right, top + bottom)).toBeLessThan(20);
    expect(Math.abs(top - bottom)).toBeLessThan(2);
  });
});

it.each([
  [375, 667, HUD_BAR_PX + HUD_STRIP_PX],
  [600, 600, HUD_BAR_PX + HUD_STRIP_PX],
  [601, 600, HUD_BAR_PX],
])('keeps room for text at the top of a %i by %i window', (width, height, room) => {
  expect(keptClear(width, height)).toBe(room);
});

describe.each([
  [375, 667],
  [667, 375],
])('a %i by %i phone', (width, height) => {
  it('draws a hen length at the far fence at least the smallest readable length', () => {
    const { framing, pixel } = screen(width, height);
    const half = HEN_LENGTH / 2;
    const [a, b] =
      framing.side === 'short'
        ? [pixel(-half, 0, -z), pixel(half, 0, -z)]
        : [pixel(-x, 0, -half), pixel(-x, 0, half)];
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThanOrEqual(SMALLEST_FAR_HEN_PX);
  });
});
