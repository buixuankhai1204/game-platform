import {
  Box3,
  Color,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  Object3D,
  PointLight,
  Quaternion,
  Vector3,
} from 'three';
import { expect, it } from 'vitest';
import { createFarmer } from '../../../src/farm/farmer-model';
import { createHenFlock, type HenLook } from '../../../src/farm/hen-model';
import { shadowed } from '../../../src/farm/scenery';
import { lightOf } from '../../../src/logic/hens/daylight';
import { FARMER_HEIGHT, FARMER_ROOM, HEN_LENGTH, MOST_HENS } from '../../../src/logic/hens/rules';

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
    expect(drawn(flock).map((mesh) => mesh.count)).toEqual(
      [1, 1, 2, 2, 1, 1].map((each) => each * count),
    );
    const matrix = new Matrix4();
    drawn(flock)[0]!.getMatrixAt(count - 1, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).x).toBeCloseTo(count - 1);
    return drawn(flock).length;
  });
  expect(new Set(counts).size).toBe(1);
});

function shownBox(flock: ReturnType<typeof createHenFlock>, look: HenLook) {
  flock.show([look]);
  const box = new Box3();
  const [matrix, point] = [new Matrix4(), new Vector3()];
  for (const mesh of drawn(flock)) {
    const at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      for (let k = 0; k < at.count; k++) {
        box.expandByPoint(point.fromBufferAttribute(at, k).applyMatrix4(matrix));
      }
    }
  }
  return box;
}

it('draws a frightened hen broader, lower and longer, with both wings out alike', () => {
  const flock = createHenFlock();
  const calm = shownBox(flock, hen(0));
  const afraid = shownBox(flock, { ...hen(0), alarm: 1 });
  expect(afraid.max.x).toBeGreaterThan(calm.max.x + 0.05);
  expect(afraid.min.x).toBeCloseTo(-afraid.max.x);
  expect(afraid.max.z).toBeGreaterThan(calm.max.z + 0.05);
  expect(afraid.max.y).toBeLessThan(calm.max.y - 0.05);
  expect(afraid.min.y).toBeCloseTo(calm.min.y);
});

it('never puts a hen lower for being frightened while she pecks', () => {
  const flock = createHenFlock();
  const tenths = Array.from({ length: 11 }, (_, i) => i / 10);
  const lowest = (alarm: number) =>
    Math.min(...tenths.map((dip) => shownBox(flock, { ...hen(0), dip, alarm }).min.y));
  const pecking = lowest(0);
  for (const alarm of tenths) expect(lowest(alarm)).toBeGreaterThanOrEqual(pecking - 0.001);
});

it('builds a hen as long as the rules say, standing on the ground and facing +z', () => {
  const flock = createHenFlock();
  const box = shownBox(flock, hen(0));
  const matrix = new Matrix4();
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
    shade: 1,
    skyShare: 1,
    haze: { colour: 0xffffff, strength: 0 },
    ground: { colour: 0xffffff, strength: 1 },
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
  expect(seen()).toEqual({ strengths: [5], meshes: before.meshes + 2 });
  farmer.light(light(0));
  expect(seen()).toEqual(before);
});

const HEN_HEIGHT = 0.45;

function nightFarmer() {
  const farmer = createFarmer();
  farmer.light(lightOf(3));
  let light!: PointLight;
  farmer.object.traverse((part) => {
    if (part instanceof PointLight) light = part;
  });
  return {
    light,
    show(walked: number, effort: number) {
      farmer.show({ x: 0, z: 0, heading: 0, walked, effort });
      farmer.object.updateMatrixWorld(true);
    },
  };
}

it('hangs the lantern upright and swings it to and fro with the steps', () => {
  const { light, show } = nightFarmer();
  const leans = (walked: number, effort: number) => {
    show(walked, effort);
    const turned = light.parent!.getWorldQuaternion(new Quaternion());
    return Math.asin(new Vector3(0, 1, 0).applyQuaternion(turned).z);
  };
  expect(leans(0, 0)).toBeCloseTo(0);
  const walking = Array.from({ length: 40 }, (_, i) => leans(i * 0.1, 1));
  expect(Math.max(...walking)).toBeGreaterThan(0.1);
  expect(Math.min(...walking)).toBeLessThan(-0.1);
  expect(Math.max(...walking.map(Math.abs))).toBeLessThan(0.6);
});

it('lights the ground about 3 metres round, and no hen more than the sun of the day', () => {
  const { light, show } = nightFarmer();
  show(0, 0);
  const lamp = light.getWorldPosition(new Vector3());
  const greenAt = (metres: number, height: number) => {
    const away = Math.hypot(metres, lamp.y - height);
    const fading = Math.max(1 - (away / light.distance) ** 4, 0) ** 2;
    return light.intensity * light.color.g * away ** -light.decay * fading;
  };
  const night = lightOf(3).sun;
  expect(greenAt(2.8, 0)).toBeGreaterThan(0.1 * night.strength);
  expect(greenAt(4, 0)).toBe(0);
  const [day, dark] = [lightOf(1), lightOf(3)];
  const nearest = FARMER_ROOM - Math.hypot(lamp.x, lamp.z);
  expect(nearest).toBeGreaterThan(0);
  expect(greenAt(nearest, HEN_HEIGHT) * dark.exposure).toBeLessThan(
    day.sun.strength * new Color(day.sun.colour).g * day.exposure,
  );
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
  const [body, neck, leg, foot, ...wings] = drawn(createHenFlock()).map(triangles);
  const both = wings.reduce((sum, wing) => sum + wing, 0);
  expect(body! + neck! + both + 2 * (leg! + foot!)).toBeLessThan(6000);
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
