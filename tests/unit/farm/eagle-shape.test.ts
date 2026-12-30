import { Box3, Color, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createEagleShape, GLIDING, type EaglePose } from '../../../src/farm/eagle-shape';
import { BIRD_WINGS } from '../../../src/logic/hens/crossings';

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
  ['glides', {}],
  ['drops', DROPS],
  ['is half drawn in', { drawn: 0.5 }],
  ['throws its wings open', LANDS],
] as const)('has no gap between body, wing and feathers when it %s', (_, change) => {
  posed(change);
  shape.computeBoundingSphere();
  shape.computeBoundingBox();
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const half = shape.boundingBox!.max.x;
  for (let x = 0; x < half * 0.55; x += 0.03) {
    const hits = Array.from({ length: 27 }, (_, i) => 0.3 - i * 0.015).filter((z) => {
      ray.set(new Vector3(x, 2, z), down);
      return ray.intersectObject(eagle).length > 0;
    });
    const span = hits[0]! - hits.at(-1)!;
    expect(hits.length, `${x} m from the middle`).toBe(Math.round(span / 0.015) + 1);
  }
});

it('has no feather brighter than its nape', () => {
  const colors = shape.getAttribute('color');
  const place = posed();
  const brightness = (i: number) =>
    new Color().fromBufferAttribute(colors, i).getHSL({ h: 0, s: 0, l: 0 }).l;
  const all = Array.from({ length: place.count }, (_, i) => i);
  const nape = all.filter((i) => {
    const [x, z] = [place.getX(i), place.getZ(i)];
    return Math.abs(x) < 0.05 && z > 0.16 && z < 0.23;
  });
  const wings = all.filter((i) => Math.abs(place.getX(i)) > 0.12);
  expect(Math.max(...wings.map(brightness))).toBeLessThan(Math.max(...nape.map(brightness)));
});
