import {
  FARMER_HEIGHT,
  FENCE_HEIGHT,
  FENCE_POST_WIDTH,
  HUD_BAR_PX,
  HUD_STRIP_PX,
  YARD,
} from './rules';

export type ViewSide = 'short' | 'long';

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface Framing {
  side: ViewSide;
  position: Point3;
  target: Point3;
}

export const CAMERA_FOV_DEGREES = 40;

const ELEVATION = (58 * Math.PI) / 180;
const EDGE_PX = 8;
const NEAREST = 7;
const FARTHEST = 200;
const LARGEST_SHIFT = 3;
const HALVINGS = 40;
const STEP_BACK = { from: 480, whole: 720, times: 1.2 };

const AXES = {
  short: { right: { x: 1, z: 0 }, back: { x: 0, z: 1 } },
  long: { right: { x: 0, z: -1 }, back: { x: 1, z: 0 } },
};

const OUTLINE: Point3[] = [-1, 1].flatMap((i) =>
  [-1, 1].flatMap((j) =>
    [0, FENCE_HEIGHT, FARMER_HEIGHT].map((y) => ({
      x: (i * (YARD.width + FENCE_POST_WIDTH)) / 2,
      y,
      z: (j * (YARD.length + FENCE_POST_WIDTH)) / 2,
    })),
  ),
);

function halve(low: number, high: number, tooHigh: (value: number) => boolean): number {
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (tooHigh(middle)) high = middle;
    else low = middle;
  }
  return high;
}

const isWide = (width: number, height: number) => width > height;

export function keptClear(width: number, height: number): number {
  return isWide(width, height) ? HUD_BAR_PX : HUD_BAR_PX + HUD_STRIP_PX;
}

function stepBack(width: number, height: number): number {
  const { from, whole, times } = STEP_BACK;
  const share = (Math.min(width, height) - from) / (whole - from);
  return 1 + (times - 1) * Math.max(0, Math.min(1, share));
}

export function frame(width: number, height: number, barHeight: number): Framing {
  const side: ViewSide = isWide(width, height) ? 'long' : 'short';
  const { right, back } = AXES[side];
  const tan = Math.tan((CAMERA_FOV_DEGREES * Math.PI) / 360);
  const limit = {
    x: 1 - (2 * EDGE_PX) / width,
    top: 1 - (2 * (barHeight + EDGE_PX)) / height,
    bottom: -1 + (2 * EDGE_PX) / height,
  };

  const bounds = (distance: number, shift: number) => {
    let x = 0;
    let top = -Infinity;
    let bottom = Infinity;
    for (const point of OUTLINE) {
      const across = point.x * right.x + point.z * right.z;
      const towards = point.x * back.x + point.z * back.z - shift;
      const depth = distance - towards * Math.cos(ELEVATION) - point.y * Math.sin(ELEVATION);
      const up = point.y * Math.cos(ELEVATION) - towards * Math.sin(ELEVATION);
      x = Math.max(x, Math.abs(across) / (depth * tan * (width / height)));
      top = Math.max(top, up / (depth * tan));
      bottom = Math.min(bottom, up / (depth * tan));
    }
    return { x, top, bottom };
  };

  const centred = (distance: number) =>
    halve(-LARGEST_SHIFT, LARGEST_SHIFT, (shift) => {
      const { top, bottom } = bounds(distance, shift);
      return top + bottom > limit.top + limit.bottom;
    });

  const closest = halve(NEAREST, FARTHEST, (candidate) => {
    const { x, top, bottom } = bounds(candidate, centred(candidate));
    return x <= limit.x && top - bottom <= limit.top - limit.bottom;
  });

  const distance = closest * stepBack(width, height);
  const shift = centred(distance);
  const target = { x: back.x * shift, y: 0, z: back.z * shift };
  const along = distance * Math.cos(ELEVATION);
  return {
    side,
    target,
    position: {
      x: target.x + back.x * along,
      y: distance * Math.sin(ELEVATION),
      z: target.z + back.z * along,
    },
  };
}
