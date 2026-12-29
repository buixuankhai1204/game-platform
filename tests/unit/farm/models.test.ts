import { Box3, InstancedMesh, Light, Matrix4, Mesh, Object3D, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createFarmer } from '../../../src/farm/farmer-model';
import { createHenFlock, type HenLook } from '../../../src/farm/hen-model';
import { shadowed } from '../../../src/farm/scenery';
import { FARMER_HEIGHT, HEN_LENGTH, MOST_HENS } from '../../../src/logic/hens/rules';

const hen = (x: number): HenLook => ({
  x,
  z: 0,
  heading: 0,
  walked: 0,
  effort: 0,
  dip: 0,
});

const drawn = (flock: ReturnType<typeof createHenFlock>) =>
  flock.object.children as InstancedMesh[];

it('draws 5 and 30 hens as the same number of objects, each in her place', () => {
  const flock = createHenFlock();
  const counts = [5, MOST_HENS, 6].map((count) => {
    flock.show(Array.from({ length: count }, (_, i) => hen(i)));
    expect(drawn(flock).map((mesh) => mesh.count)).toEqual([count, count, count * 2, count * 2]);
    const matrix = new Matrix4();
    drawn(flock)[0]!.getMatrixAt(count - 1, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).x).toBeCloseTo(count - 1);
    return drawn(flock).length;
  });
  expect(new Set(counts).size).toBe(1);
});

it('builds a hen as long as the rules say, standing on the ground and facing +z', () => {
  const flock = createHenFlock();
  flock.show([hen(0)]);
  const box = new Box3();
  const matrix = new Matrix4();
  for (const mesh of drawn(flock)) {
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(matrix));
    }
  }
  const size = box.getSize(new Vector3());
  expect(size.z).toBeCloseTo(HEN_LENGTH, 1);
  expect(box.min.y).toBeCloseTo(0, 1);
  const neck = drawn(flock)[1]!;
  neck.getMatrixAt(0, matrix);
  expect(new Vector3().setFromMatrixPosition(matrix).z).toBeGreaterThan(0);
});

it('stands the farmer on the ground, taller than a hen', () => {
  const farmer = createFarmer();
  farmer.show({ x: 1, z: 2, heading: 0, walked: 0, effort: 0 });
  farmer.object.updateMatrixWorld(true);
  const box = new Box3().setFromObject(farmer.object);
  expect(box.min.y).toBeCloseTo(0, 1);
  expect(box.max.y).toBeGreaterThan(1.5);
  expect(box.max.y).toBeLessThanOrEqual(FARMER_HEIGHT);
  let meshes = 0;
  farmer.object.traverse((part) => (meshes += part instanceof Mesh ? 1 : 0));
  expect(meshes).toBeLessThan(25);
});

it('lights and puts away the lantern without adding, removing or hiding a light', () => {
  const farmer = createFarmer();
  const light = (strength: number) => ({
    sky: 'night' as const,
    sun: { colour: 0xffffff, strength: 1 },
    skyShare: 1,
    haze: { colour: 0xffffff, strength: 0 },
    exposure: 1,
    lantern: { colour: 0xffb45e, strength },
  });
  const seen = () => {
    const parts: Object3D[] = [];
    farmer.object.traverseVisible((part) => parts.push(part));
    return {
      strengths: parts.filter((part) => part instanceof Light).map(({ intensity }) => intensity),
      meshes: parts.filter((part) => part instanceof Mesh).length,
    };
  };
  const before = seen();
  expect(before.strengths).toEqual([0]);
  farmer.light(light(5));
  expect(seen()).toEqual({ strengths: [5], meshes: before.meshes + 1 });
  farmer.light(light(0));
  expect(seen()).toEqual(before);
});

it('gives every part of the farmer a shadow, but none to the light of the lantern', () => {
  const { object } = createFarmer();
  shadowed(object);
  const casting = { meshes: new Set<boolean>(), lights: new Set<boolean>() };
  object.traverse((part) => {
    if (part instanceof Mesh) casting.meshes.add(part.castShadow && part.receiveShadow);
    if (part instanceof Light) casting.lights.add(part.castShadow);
  });
  expect(casting).toEqual({ meshes: new Set([true]), lights: new Set([false]) });
});

const triangles = ({ geometry }: Mesh) =>
  (geometry.index ?? geometry.getAttribute('position')).count / 3;

it('keeps a hen and the farmer light enough to draw thirty hens and him', () => {
  const [body, neck, leg, foot] = drawn(createHenFlock()).map(triangles);
  expect(body! + neck! + 2 * (leg! + foot!)).toBeLessThan(6000);
  let farmer = 0;
  createFarmer().object.traverse((part) => (farmer += part instanceof Mesh ? triangles(part) : 0));
  expect(farmer).toBeLessThan(10_000);
});

it('gives the neck no pale feathers to show round it when a hen pecks', () => {
  const { geometry } = drawn(createHenFlock())[1]!;
  geometry.computeBoundingBox();
  const at = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  const baseBelow = geometry.boundingBox!.min.y + 0.15;
  const greens = Array.from({ length: at.count }, (_, i) => i)
    .filter((i) => at.getY(i) < baseBelow)
    .map((i) => color.getY(i));
  expect(greens.length).toBeGreaterThan(50);
  expect(Math.max(...greens)).toBeLessThan(0.1);
});
