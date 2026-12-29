import {
  Box3,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SkinnedMesh,
  Vector2,
  Vector3,
  type DataTexture,
  type MeshLambertMaterial,
  type WebGLRenderer,
} from 'three';
import { expect, it } from 'vitest';
import { CHILD_STRIDE, childHeading, childPose, createChild } from '../../../src/farm/child-model';
import { createStone, growthOnScreen, STONE_LEAST_PX } from '../../../src/farm/stone';
import { createSway } from '../../../src/farm/sway';
import { createTrees } from '../../../src/farm/trees';
import { frame, keptClear } from '../../../src/logic/hens/framing';
import { plantGarden } from '../../../src/logic/hens/planting';
import { YARD } from '../../../src/logic/hens/rules';
import {
  CHILD_BEHIND_FENCE,
  CHILD_HAND,
  CHILD_HEIGHT,
  startSurprises,
  stepSurprises,
  STONE_WIDTH,
  whereabouts,
  type Surprise,
} from '../../../src/logic/hens/surprises';

type Rest = Parameters<Mesh['onBeforeRender']> extends [unknown, ...infer Others] ? Others : never;

const FRAME = 1 / 60;
const FROM_FENCE = 0.3;
const THROWS = 2;
const GONE = 4.2;

const child = createChild();

function shown(seconds: number, walked = 0, heading = 0) {
  child.show({ x: 0, z: 0, heading, seconds, walked });
  child.object.updateMatrixWorld(true);
  return child;
}

const boxAt = (seconds: number, walked = 0) =>
  new Box3().setFromObject(shown(seconds, walked).object, true);

it('stands on the ground, as tall as a child of 1.2 metres with a cap on', () => {
  const box = boxAt(1.3);
  expect(box.min.y).toBeCloseTo(0, 1);
  expect(box.max.y).toBeGreaterThan(CHILD_HEIGHT - 0.04);
  expect(box.max.y).toBeLessThanOrEqual(CHILD_HEIGHT);
});

it('keeps both feet out of the ground from walking up to walking off', () => {
  for (let seconds = 0; seconds < GONE; seconds += 0.05) {
    expect(boxAt(seconds, seconds * 1.5).min.y).toBeGreaterThan(-0.03);
  }
});

it('keeps a foot that is on the ground in its place while the child walks over it', () => {
  const planted = [0.01, 0.2, 0.39].map((walked) => {
    const { forward, lift } = childPose(0.5, walked).feet[0]!;
    expect(lift).toBe(0);
    return walked + forward;
  });
  for (const place of planted) expect(place).toBeCloseTo(planted[0]!, 5);
  expect(childPose(0.5, CHILD_STRIDE.cycle * 0.75).feet[0]!.lift).toBeGreaterThan(0.05);
});

it('takes the arm back before the throw and lets go where the stone starts', () => {
  const back = shown(1.7).hand().clone();
  expect(back.z).toBeLessThan(-0.2);
  expect(back.y).toBeGreaterThan(0.9);

  const { height, ahead } = CHILD_HAND;
  expect(
    shown(THROWS)
      .hand()
      .distanceTo(new Vector3(0, height, ahead)),
  ).toBeLessThan(0.01);
  const sideways = shown(THROWS, 0, Math.PI / 2).hand();
  expect(sideways.distanceTo(new Vector3(ahead, height, 0))).toBeLessThan(0.01);

  expect(shown(2.35).hand().y).toBeLessThan(0.7);
});

it('moves the hand without a jump at any moment', () => {
  let last = shown(0, 1).hand().clone();
  for (let seconds = FRAME; seconds < GONE; seconds += FRAME) {
    const next = shown(seconds, 1).hand().clone();
    expect(next.distanceTo(last), `at ${seconds.toFixed(2)} seconds`).toBeLessThan(0.12);
    last = next;
  }
});

it('is light enough to draw on a phone', () => {
  let [meshes, triangles] = [0, 0];
  child.object.traverse((part) => {
    if (!(part instanceof SkinnedMesh)) return;
    meshes += 1;
    triangles += part.geometry.index!.count / 3;
  });
  expect(meshes).toBeLessThan(4);
  expect(triangles).toBeGreaterThan(1000);
  expect(triangles).toBeLessThanOrEqual(6000);
});

const thrown = (seconds: number): Surprise => ({
  kind: 'stone',
  seconds,
  from: { x: 0.2, z: -7.5 },
  to: seconds < THROWS ? null : { x: -3.5, z: -5 },
  way: 0.8,
});

it('lets the stone go from the hand, wherever in the yard it is thrown', () => {
  const [across, along] = [YARD.width / 2, YARD.length / 2];
  const stands = [
    ...[-0.25, 0.25].map((x) => ({ x, z: -along - CHILD_BEHIND_FENCE })),
    ...[-0.25, 0.25].map((z) => ({ x: -across - CHILD_BEHIND_FENCE, z })),
  ];
  const shares = [-1, -0.5, 0, 0.5, 1];
  const landings = shares.flatMap((x) =>
    shares.map((z) => ({
      x: x * (across - FROM_FENCE),
      z: z * (along - FROM_FENCE),
    })),
  );
  for (const from of stands) {
    const yard = Math.atan2(-from.x, -from.z);
    for (const to of landings) {
      const target = Math.atan2(to.x - from.x, to.z - from.z);
      const heading = childHeading(THROWS, { coming: 0.8, yard, target });
      child.show({ ...from, heading, aim: target, seconds: THROWS, walked: 0 });
      child.object.updateMatrixWorld(true);
      const { stone } = whereabouts({ ...thrown(THROWS), from, to });
      const missed = child.hand().distanceTo(stone as Vector3);
      expect(missed, `from ${from.x} ${from.z} to ${to.x} ${to.z}`).toBeLessThan(0.01);
    }
  }
});

it('turns the child from the way in to the yard, to the throw and back out', () => {
  const facing = { coming: 0.8, yard: 0, target: -1 };
  const at = (seconds: number) => childHeading(seconds, facing);
  expect([at(0), at(1.6), at(2.2)]).toEqual([0.8, 0, -1]);
  expect(Math.cos(at(3) - 0.8)).toBeCloseTo(-1);
  for (let seconds = FRAME; seconds < GONE; seconds += FRAME) {
    expect(Math.abs(at(seconds) - at(seconds - FRAME))).toBeLessThan(0.25);
  }
});

const WINDOWS = [
  [375, 667],
  [667, 375],
  [768, 1024],
  [1440, 900],
] as const;

const trees = createTrees(plantGarden().trees, [], createSway());

function leavesBetween(eye: Vector3, at: Vector3): boolean {
  const way = at.clone().sub(eye);
  const ray = new Raycaster(eye, way.clone().normalize(), 0, way.length());
  return ray.intersectObject(trees.object).some(({ object, uv }) => {
    if (!object.visible) return false;
    const { map, alphaTest } = (object as Mesh).material as MeshLambertMaterial;
    if (!map || !uv) return true;
    const { data, width, height } = map.image as DataTexture['image'];
    const [column, row] = [uv.x * width, uv.y * height].map((pixel) =>
      Math.min(Math.floor(pixel), width - 1),
    );
    return data![(row! * width + column!) * 4 + 3]! >= alphaTest * 255;
  });
}

function shareSeen(eye: Vector3, { x, z }: { x: number; z: number }): number {
  const across = new Vector3(-(z - eye.z), 0, x - eye.x).normalize();
  const points = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.1].flatMap((y) =>
    [-0.08, 0.08].map((aside) => new Vector3(x, y, z).addScaledVector(across, aside)),
  );
  return points.filter((point) => !leavesBetween(eye, point)).length / points.length;
}

const PICTURES = WINDOWS.flatMap(([width, height]) =>
  (['full', 'lighter'] as const).map((picture) => [width, height, picture] as const),
);

it.each(PICTURES)(
  'hides the child behind a crown at the ends of the walk, %i by %i, %s',
  (...of) => {
    const [width, height, picture] = of;
    trees.picture(picture);
    const { side, position } = frame(width, height, keptClear(width, height));
    const eye = new Vector3(position.x, position.y, position.z);
    const now = { hens: [{ x: 0, z: 0 }], side, running: true, over: false };
    for (const turn of [0, 0.75]) {
      for (const along of [0, 1]) {
        const chances = [along, turn];
        const waiting = startSurprises({ level: 1, asked: 'stone', random: () => 0 });
        const begun = stepSurprises({ ...waiting, wait: 0 }, now, 0.001, () => chances.shift()!);
        const seen = (seconds: number) =>
          shareSeen(eye, whereabouts({ ...begun.surprises.going!, seconds }).child!);
        expect(seen(0), `${turn} ${along}`).toBeLessThanOrEqual(0.25);
        if (picture === 'full' && along === 0) expect(seen(0.9)).toBe(1);
      }
    }
  },
);

it('grows the child, their spot and the stone in the hand together, and shrinks the first two', () => {
  const part = createStone();
  const [spot, , drawn, stone] = part.object.children as Mesh[];
  const sizes = (seconds: number) => {
    part.show(thrown(seconds), 'lighter');
    return [drawn!, spot!].map(({ visible, scale }) => (visible ? scale.x : 0));
  };
  const [, whole] = sizes(2);
  for (const [seconds, share] of [
    [0, 0],
    [0.125, 0.5],
    [GONE - 0.125, 0.5],
    [GONE, 0],
  ] as const) {
    const [body, under] = sizes(seconds);
    expect(body).toBeCloseTo(share);
    expect(under! / whole!).toBeCloseTo(share);
  }
  part.show(thrown(0), 'lighter');
  expect(stone!.visible).toBe(false);
});

it('raises dust where the stone lands, shrinks the stone away and hides with the surprise', () => {
  const part = createStone();
  const [underChild, underStone, , stone, dust] = part.object.children as Mesh[];
  const seen = (seconds: number, picture: 'full' | 'lighter' = 'lighter') => {
    part.show(thrown(seconds), picture);
    return [underChild!, underStone!, stone!, dust!].map(({ visible }) => visible);
  };
  expect(seen(1)).toEqual([true, false, true, false]);
  expect(seen(2.6)).toEqual([true, true, true, false]);
  expect(seen(2.8)).toEqual([true, true, true, true]);
  expect(seen(2.8, 'full')).toEqual([false, false, true, true]);
  expect(seen(4)).toEqual([true, false, false, false]);
  part.show(null, 'full');
  expect(part.object.visible).toBe(false);
});

function cameraAway(metres: number) {
  const camera = new PerspectiveCamera(40, 1, 0.5, 500);
  camera.position.z = metres;
  camera.updateMatrixWorld();
  return camera;
}

function drawnStone() {
  const part = createStone();
  const [, spot, , stone] = part.object.children as Mesh[];
  return (seconds: number, width: number, height: number) => {
    part.show(thrown(seconds), 'lighter');
    const renderer = { getSize: (size: Vector2) => size.set(width, height) };
    const rest = [new Scene(), cameraAway(20), stone!.geometry, stone!.material, null] as const;
    stone!.onBeforeRender(renderer as unknown as WebGLRenderer, ...(rest as unknown as Rest));
    return { stone: stone!.scale.x, spot: spot!.scale.x, turned: stone!.rotation.x };
  };
}

it('widens the spot under the stone as the stone is drawn wider', () => {
  const drawn = drawnStone();
  const [phone, wall] = [drawn(2.6, 375, 667), drawn(2.6, 4000, 4000)];
  expect(phone.stone).toBeGreaterThan(wall.stone * 1.5);
  expect(phone.spot / wall.spot).toBeCloseTo(phone.stone / wall.stone);
});

it('lets the stone grow only once it has left the hand', () => {
  const drawn = drawnStone();
  const at = (seconds: number) => drawn(seconds, 667, 375).stone;
  const full = (seconds: number) => {
    const { x, y, z } = whereabouts(thrown(seconds)).stone!;
    return growthOnScreen(cameraAway(20), new Vector2(667, 375), new Vector3(x, y, z));
  };
  expect([at(1), at(2.05)]).toEqual([1, 1]);
  expect(at(2.3)).toBeGreaterThan(1.5);
  expect(at(2.3)).toBeLessThan(full(2.3) - 0.5);
  expect(at(2.5)).toBeCloseTo(full(2.5));
});

it('turns the stone in the air only', () => {
  const drawn = drawnStone();
  const [carried, held, early, late, landed, lying] = [0.5, 1.5, 2.1, 2.5, 2.7, 3].map(
    (seconds) => drawn(seconds, 375, 667).turned,
  );
  expect(held).toBe(carried);
  expect(late).not.toBeCloseTo(early!, 1);
  expect(lying).toBe(landed);
});

it('draws the stone at its least width, more on a desk than on a phone', () => {
  const metresHigh = 2 * 20 * Math.tan(Math.PI / 9);
  const wide = (width: number, height: number) => {
    const growth = growthOnScreen(cameraAway(20), new Vector2(width, height), new Vector3());
    return { growth, pixels: (STONE_WIDTH * growth * height) / metresHigh };
  };
  expect(wide(375, 667).pixels).toBeCloseTo(STONE_LEAST_PX.phone);
  expect(wide(667, 375).pixels).toBeCloseTo(STONE_LEAST_PX.phone);
  expect(wide(1440, 900).pixels).toBeCloseTo(STONE_LEAST_PX.desk);
  expect(wide(4000, 4000).growth).toBe(1);
});
