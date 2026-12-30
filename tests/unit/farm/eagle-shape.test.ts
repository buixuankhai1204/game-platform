import {
  Box3,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Triangle,
  Vector3,
} from 'three';
import { expect, it } from 'vitest';
import { CELLS } from '../../../src/farm/eagle-plumage';
import {
  COLOURS,
  createEagleShape,
  eagleMaterial,
  GLIDING,
  type EaglePose,
} from '../../../src/farm/eagle-shape';
import { BIRD_WINGS } from '../../../src/logic/hens/crossings';
import { lightOf } from '../../../src/logic/hens/daylight';

const DROPS = { drawn: 1, tail: 0 };
const LANDS = { drawn: -1, tail: 1, feet: 1 };

const { shape, pose } = createEagleShape();
const eagle = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));

function posed(change: Partial<EaglePose> = {}) {
  pose({ ...GLIDING, ...change });
  return shape.getAttribute('position');
}

function size(change: Partial<EaglePose> = {}) {
  return new Box3().setFromBufferAttribute(posed(change) as never).getSize(new Vector3());
}

it('is as wide, as short and as light as a golden eagle in this yard may be', () => {
  const { x: wide, z: long } = size();
  expect(Math.abs(wide - BIRD_WINGS)).toBeLessThan(0.05);
  expect(long / wide).toBeGreaterThan(0.4);
  expect(long / wide).toBeLessThan(0.5);
  expect(shape.index!.count / 3).toBeLessThanOrEqual(8000);
});

it('is much narrower with its wings drawn in, and fans its tail when it throws them open', () => {
  expect(size(DROPS).x).toBeLessThan(size().x * 0.65);
  expect(size(LANDS).x).toBeGreaterThan(size().x * 0.95);
});

it.each([
  ['glides', {}, 0.3],
  ['drops', DROPS, 0.3],
  ['is half drawn in', { drawn: 0.5 }, 0.3],
  ['throws its wings open, behind its feet', LANDS, 0.17],
] as const)('has no gap between body, wing and feathers when it %s', (_, change, front) => {
  ready(change);
  const half = shape.boundingBox!.max.x;
  for (let x = 0; x < half * 0.55; x += 0.03) {
    const hits = between(front, -0.09, Math.round((front + 0.09) / 0.015) + 1).filter(
      (z) => seenFromAbove(x, z) !== undefined,
    );
    const span = hits[0]! - hits.at(-1)!;
    expect(hits.length, `${x} m from the middle`).toBe(Math.round(span / 0.015) + 1);
  }
});

const DOWN = new Vector3(0, -1, 0);

function seenFromAbove(x: number, z: number) {
  const [hit] = new Raycaster(new Vector3(x, 2, z), DOWN).intersectObject(eagle);
  return hit;
}

const { data: painted, width: texels } = eagleMaterial().map!.image as unknown as {
  data: Uint8Array;
  width: number;
};

function paintedAt(u: number, v: number): Color {
  const around = 3;
  const sum = new Color(0);
  for (let y = -around; y <= around; y++) {
    for (let x = -around; x <= around; x++) {
      const at = (Math.floor(v * texels) + y) * texels + Math.floor(u * texels) + x;
      const [red, green, blue] = painted.subarray(at * 4, at * 4 + 3);
      sum.add(new Color().setRGB(red! / 255, green! / 255, blue! / 255, 'srgb'));
    }
  }
  return sum.multiplyScalar(1 / (2 * around + 1) ** 2);
}

function colourAt(x: number, z: number): Color | null {
  const hit = seenFromAbove(x, z);
  if (!hit) return null;
  const colors = shape.getAttribute('color');
  const { a, b, c } = hit.face!;
  const corners = [a, b, c].map((i) => new Vector3().fromBufferAttribute(colors, i));
  const place = shape.getAttribute('position');
  const [from, to, last] = [a, b, c].map((i) => new Vector3().fromBufferAttribute(place, i));
  const {
    x: red,
    y: green,
    z: blue,
  } = Triangle.getInterpolation(
    hit.point,
    from!,
    to!,
    last!,
    corners[0]!,
    corners[1]!,
    corners[2]!,
    new Vector3(),
  )!;
  const paint = paintedAt(hit.uv!.x, hit.uv!.y);
  return new Color(red, green, blue).multiply(paint);
}

function brightnessAt(x: number, z: number): number | null {
  const colour = colourAt(x, z);
  return colour && colour.r + colour.g + colour.b;
}

const ready = (change: Partial<EaglePose> = {}) => {
  posed(change);
  shape.computeBoundingSphere();
  shape.computeBoundingBox();
};

it('spreads its outer feathers as five to seven fingers with open air between them', () => {
  ready();
  const [wristX, wristZ, reach] = [0.4, 0.145, 0.42];
  let fingers = 0;
  let inside = false;
  for (let degrees = -20; degrees < 70; degrees += 0.5) {
    const way = (degrees * Math.PI) / 180;
    const hit = seenFromAbove(wristX + reach * Math.cos(way), wristZ - reach * Math.sin(way));
    if (hit && !inside) fingers++;
    inside = hit !== undefined;
  }
  expect(fingers).toBeGreaterThanOrEqual(5);
  expect(fingers).toBeLessThanOrEqual(7);
});

const heightOf = (change: Partial<EaglePose>, far: number) => {
  const place = posed(change);
  let [sum, count] = [0, 0];
  for (let i = 0; i < place.count; i++) {
    if (Math.abs(place.getX(i)) < far) continue;
    sum += place.getY(i);
    count++;
  }
  return sum / count;
};

it('bends its finger tips up, lifts whole wings, and lifts only the hands', () => {
  const tips = heightOf({}, 0.8);
  expect(heightOf({ curl: 0.6 }, 0.8)).toBeGreaterThan(tips + 0.03);
  expect(heightOf({ raised: 30 }, 0.7)).toBeGreaterThan(tips + 0.2);
  expect(heightOf({ hand: 30 }, 0.7)).toBeGreaterThan(tips + 0.08);
});

it('shows the light the upper side of both wings', () => {
  for (const change of [{}, DROPS, LANDS]) {
    ready(change);
    const normals = shape.getAttribute('normal');
    for (const x of [0.15, 0.22, 0.3]) {
      for (const side of [1, -1]) {
        const { a, normal } = seenFromAbove(side * x, 0.05)!.face!;
        const lit = new Vector3()
          .fromBufferAttribute(normals, a)
          .multiplyScalar(Math.sign(normal.y));
        expect(lit.y, `at ${side * x}`).toBeGreaterThan(0.5);
      }
    }
  }
});

const barred = () => {
  const uvs = shape.getAttribute('uv');
  return Array.from({ length: uvs.count }, (_, i) => i).filter(
    (i) => uvs.getX(i) > CELLS.tail && uvs.getX(i) < CELLS.covert,
  );
};

const cornersOf = (colour: Color) => {
  const colors = shape.getAttribute('color');
  return Array.from({ length: colors.count }, (_, i) => i).filter((i) => {
    const { r, g, b } = new Color().fromBufferAttribute(colors, i);
    return Math.abs(r - colour.r) + Math.abs(g - colour.g) + Math.abs(b - colour.b) < 1e-5;
  });
};

const beak = () => cornersOf(COLOURS.beak);

function middleOf(corners: number[], change: Partial<EaglePose>) {
  const place = posed(change);
  const sum = new Vector3();
  for (const i of corners) sum.add(new Vector3().fromBufferAttribute(place, i));
  return sum.divideScalar(corners.length);
}

it('spreads the barred feathers of its tail wide to land, and closes them to drop', () => {
  const width = (change: Partial<EaglePose>) => {
    const place = posed(change);
    const across = barred().map((i) => place.getX(i));
    return Math.max(...across) - Math.min(...across);
  };
  expect(width(LANDS)).toBeGreaterThan(width(DROPS) * 2);
});

it('looks aside with its gaze, and nods with its tilt', () => {
  const ahead = middleOf(beak(), {});
  const [right, left] = [middleOf(beak(), { gaze: 20 }), middleOf(beak(), { gaze: -20 })];
  expect(Math.abs(right.x - left.x)).toBeGreaterThan(0.04);
  expect(Math.sign(right.x - ahead.x)).toBe(-Math.sign(left.x - ahead.x));
  const [down, up] = [middleOf(beak(), { tilt: -28 }), middleOf(beak(), { tilt: 26 })];
  expect(Math.abs(down.y - up.y)).toBeGreaterThan(0.03);
  expect(Math.sign(down.y - ahead.y)).toBe(-Math.sign(up.y - ahead.y));
});

const meanAt = (xs: number[], zs: number[]) => {
  const seen = xs.flatMap((x) => zs.map((z) => brightnessAt(x, z)!));
  return seen.reduce((sum, value) => sum + value, 0) / seen.length;
};

const between = (from: number, to: number, count = 10) =>
  Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

it('has no band of feathers much brighter than those around it', () => {
  ready();
  for (const x of between(0.2, 0.42, 5)) {
    const beside = between(x - 0.04, x + 0.04, 9);
    const chord = between(-0.12, 0.1, 23).map((z) => meanAt(beside, [z]));
    const around = [...chord].sort((a, b) => a - b)[Math.floor(chord.length * 0.7)]!;
    expect(Math.max(...chord) / around, `${x} m from the middle`).toBeLessThan(2);
  }
});

it('has flight feathers darker than its coverts, and no feather brighter than its nape', () => {
  ready();
  const inner = between(0.22, 0.38);
  const nape = meanAt(between(-0.03, 0.03), between(0.17, 0.22));
  const coverts = meanAt(inner, between(0.02, 0.08));
  const flight = meanAt(inner, between(-0.12, -0.05));
  expect(flight).toBeLessThan(coverts * 0.75);
  for (const x of between(0.14, 0.8, 34)) {
    for (const z of between(-0.12, 0.2, 17)) {
      expect(brightnessAt(x, z) ?? 0, `at ${x}, ${z}`).toBeLessThan(nape);
    }
  }
});

it.each([
  ['glides', {}],
  ['drops', DROPS],
  ['throws its wings open', LANDS],
] as const)('has no step between back and wing when it %s', (_, change) => {
  ready(change);
  for (const z of between(-0.04, 0.09, 6)) {
    const heights = between(0, 0.13, 27).map((x) => seenFromAbove(x, z)!.point.y);
    const steps = heights.slice(1).map((height, i) => Math.abs(height - heights[i]!));
    expect(Math.max(...steps), `${z} m along the back`).toBeLessThan(0.005);
  }
});

it('starts its tail nearly as broad as its rump', () => {
  ready();
  for (const z of between(-0.16, -0.3, 8)) {
    expect(seenFromAbove(0.06, z), `${z} m along the back`).toBeDefined();
  }
});

it('shows the yellow base of its long beak, and its feet at the lowest point, from above', () => {
  ready();
  const isYellow = (x: number, z: number) => {
    const hit = seenFromAbove(x, z);
    const seen = hit && new Color().fromBufferAttribute(shape.getAttribute('color'), hit.face!.a);
    return seen !== undefined && seen.r > 0.3 && seen.b < 0.1;
  };
  const base = between(0.28, 0.36, 81).filter((z) => isYellow(0, z));
  const tip = Math.max(...beak().map((i) => shape.getAttribute('position').getZ(i)));
  expect(base.length).toBeGreaterThan(14);
  expect(tip - base[0]!).toBeGreaterThan(0.05);
  ready(LANDS);
  const feet = between(0.06, 0.2, 29).flatMap((x) =>
    between(0.17, 0.32, 31).filter((z) => isYellow(x, z)),
  );
  expect(feet.length).toBeGreaterThan(10);
});

it('keeps the yellow base of its beak darker than its nape at night', () => {
  ready();
  const { sun, haze } = lightOf(3);
  const night = new Color(sun.colour)
    .multiplyScalar(sun.strength)
    .add(new Color(haze.colour).multiplyScalar(haze.strength));
  const atNight = (colour: Color) => {
    const { r, g, b } = colour.clone().multiply(night);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const nape = between(-0.03, 0.03).flatMap((x) =>
    between(0.17, 0.22).map((z) => atNight(colourAt(x, z)!)),
  );
  const mean = nape.reduce((sum, value) => sum + value, 0) / nape.length;
  expect(atNight(COLOURS.cere)).toBeLessThan(mean);
});
