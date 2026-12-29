import {
  Bone,
  BufferAttribute,
  Color,
  Group,
  Matrix4,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bend, foot, swung, type Stride } from '../logic/hens/gait';
import { CHILD_HAND, childSize, STONE_SECONDS } from '../logic/hens/surprises';
import { ball, loft, paint, pattern } from './hen-model';

export interface ChildLook {
  x: number;
  z: number;
  heading: number;
  seconds: number;
  walked: number;
  aim?: number;
}

type Triple = [number, number, number];
type Quad = [Vector3, Vector3, Vector3, Vector3];
type Ease = (share: number) => number;
type Key = [seconds: number, values: number[], ease?: Ease];

export const CHILD_STRIDE: Stride = { cycle: 0.8, grounded: 0.5, lift: 0.08 };

const { stands: STANDS, throws: THROWS, lands: LEAVES } = STONE_SECONDS;

const WHITE = new Color(0xffffff);
const SKIN = new Color(0xc98a5e);
const HAIR = new Color(0x2b1a10);
const CAP = new Color(0xe8912a);
const PEAK = new Color(0xb9661a);
const SHORTS = new Color(0xb89a68);
const SOCK = new Color(0xe9e4d6);
const SHOE = new Color(0x3a4a58);
const LIPS = new Color(0x8a4034);
const EYE = new Color(0x1d130c);

const UP = new Vector3(0, 1, 0);
const THIGH = 0.23;
const SHIN = 0.22;
const ANKLE = 0.05;
const HIP_HEIGHT = 0.49;
const SHOULDER_HEIGHT = 0.37;
const UPPER_ARM = 0.21;
const FOREARM = 0.24;
const TORSO_TURNS_ALONG = 0.75;
const SMALLEST = 0.001;

const smooth: Ease = (t) => t * t * (3 - 2 * t);
const even: Ease = (t) => t;
const gathering: Ease = (t) => t * t;
const settling: Ease = (t) => t * (2 - t);

function track(keys: Key[], seconds: number): number[] {
  const next = keys.findIndex(([at]) => at > seconds);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const [from, before] = keys[next - 1]!;
  const [to, after, ease = smooth] = keys[next]!;
  const share = ease((seconds - from) / (to - from));
  return before.map((value, i) => value + (after[i]! - value) * share);
}

const WALKING: Key[] = [
  [STANDS - 0.15, [1]],
  [STANDS + 0.05, [0]],
  [LEAVES, [0]],
  [LEAVES + 0.15, [1]],
];

const BRACED: Key[] = [
  [STANDS, [0, 0]],
  [1.65, [1, 0.09]],
  [1.8, [1, 0.09]],
  [1.93, [1, 0]],
  [2.4, [1, 0]],
  [LEAVES, [0, 0]],
];

const TURNED: Key[] = [
  [STANDS, [0, 0, 0]],
  [1.65, [-0.16, -0.6, 0.12]],
  [1.78, [-0.16, -0.6, 0.12]],
  [THROWS, [0.12, 0.5, -0.25], gathering],
  [2.25, [0.42, 0.65, -0.12], settling],
  [LEAVES, [0, 0, 0]],
];

const HANGING = [0.17, 0.46, 0.03, 0.3, 0, -1];

const mirrored = ([x = 0, y = 0, z = 0, px = 0, py = 0, pz = 0]: number[]) => [
  -x,
  y,
  z,
  -px,
  py,
  pz,
];

const THROWING_ARM: Key[] = [
  [STANDS, mirrored(HANGING)],
  [1.65, [-0.28, 1.02, -0.26, -1, -0.3, 0]],
  [1.78, [-0.28, 1.02, -0.26, -1, -0.3, 0]],
  [1.91, [-0.24, 1.2, 0, -1, 0, 0.3], gathering],
  [THROWS, [0, CHILD_HAND.height, CHILD_HAND.ahead, -1, 0, 0.3], even],
  [2.12, [0.05, 0.88, 0.42, -1, 0, 0], even],
  [2.3, [0.1, 0.55, 0.28, -1, 0, -0.5], settling],
  [LEAVES, mirrored(HANGING)],
];

const OTHER_ARM: Key[] = [
  [STANDS, HANGING],
  [1.65, [0.2, 0.95, 0.36, 1, -0.5, 0]],
  [1.8, [0.2, 0.95, 0.36, 1, -0.5, 0]],
  [2.1, [0.26, 0.6, -0.1, 1, 0, -1]],
  [LEAVES, HANGING],
];

const TURNS: Key[] = [
  [STANDS - 0.1, [0]],
  [STANDS + 0.2, [1]],
];
const AIMED = THROWS + 0.12;
const AIMS: Key[] = [
  [THROWS, [0]],
  [AIMED, [1]],
];
const TURNS_BACK: Key[] = [
  [LEAVES - 0.3, [0]],
  [LEAVES, [1]],
];

export interface Facing {
  coming: number;
  yard: number;
  target: number | null;
}

export function childHeading(seconds: number, { coming, yard, target }: Facing): number {
  const aimed = target ?? yard;
  return (
    [
      [TURNS, coming, yard],
      [AIMS, yard, aimed],
      [TURNS_BACK, aimed, coming + Math.PI],
    ] as const
  ).reduce(
    (heading, [keys, from, to]) => heading + swung(from, to) * track(keys, seconds)[0]!,
    coming,
  );
}

export function childPose(seconds: number, walked: number) {
  const [effort = 0] = track(WALKING, seconds);
  const [braced = 0, raised = 0] = track(BRACED, seconds);
  const [lean = 0, twist = 0, tip = 0] = track(TURNED, seconds);
  const steps = [0, 0.5].map((offset) => foot(walked, CHILD_STRIDE, offset));
  const stance = [
    { forward: 0.12, lift: raised },
    { forward: -0.1, lift: 0 },
  ];
  const bounce = Math.abs(Math.sin((2 * Math.PI * walked) / CHILD_STRIDE.cycle));
  const arms = [OTHER_ARM, THROWING_ARM].map((keys, i) => {
    const [x = 0, y = 0, z = 0, ...pole] = track(keys, seconds);
    const swing = -0.7 * steps[i]!.forward * effort;
    return { hand: [x, y, z + swing] as Triple, pole: pole as Triple };
  });
  return {
    feet: steps.map(({ forward, lift }, i) => ({
      forward: forward * effort + stance[i]!.forward * braced,
      lift: lift * effort + stance[i]!.lift,
    })),
    hipHeight: HIP_HEIGHT - effort * (0.03 - 0.015 * bounce) - braced * 0.03,
    lean: lean + 0.06 * effort,
    twist,
    tip,
    arms,
  };
}

const stripes = (_: number, v: number) =>
  Math.floor(v * 4) % 2 === 0 ? [246, 240, 224] : [38, 104, 156];

const limb = (length: number, top: number, bottom: number, color: Color, tile?: [number, number]) =>
  loft(
    [
      [top * 0.8, 0, 0, 0],
      [0, 0, top, top],
      [-length, 0, bottom, bottom],
      [-length - bottom * 0.8, 0, 0, 0],
    ],
    color,
    tile,
    10,
  );

const headParts = () => [
  limb(0.06, 0.04, 0.04, SKIN).translate(0, 0.03, 0),
  ball([0, 0.13, 0.005], [0.112, 0.122, 0.115], SKIN),
  ball([0, 0.145, -0.018], [0.12, 0.112, 0.114], HAIR),
  ball([0, 0.112, 0.12], [0.015, 0.018, 0.017], SKIN),
  ball([0, 0.068, 0.103], [0.03, 0.007, 0.009], LIPS),
  ...[-1, 1].flatMap((side) => [
    ball([side * 0.042, 0.138, 0.107], [0.013, 0.017, 0.008], EYE),
    ball([side * 0.114, 0.125, 0], [0.016, 0.026, 0.02], SKIN),
  ]),
  paint(
    new SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(0.129, 0.1, 0.132)
      .translate(0, 0.17, -0.006),
    CAP,
  ),
  ball([0, 0.17, 0.125], [0.085, 0.01, 0.085], PEAK),
  ball([0, 0.27, -0.006], [0.014, 0.008, 0.014], PEAK),
];

const pelvis = () =>
  loft(
    [
      [-0.07, 0, 0, 0],
      [-0.04, 0, 0.1, 0.08],
      [0.02, 0, 0.112, 0.088],
      [0.05, 0, 0.09, 0.066],
      [0.055, 0, 0, 0],
    ],
    SHORTS,
  );

const chest = () =>
  loft(
    [
      [-0.01, 0, 0.13, 0.106],
      [0.16, 0, 0.114, 0.088],
      [0.32, 0, 0.142, 0.084],
      [0.4, 0, 0.115, 0.066],
      [0.43, 0, 0.04, 0.04],
    ],
    WHITE,
    [1, 5],
  );

const shoe = () => [
  limb(0.02, 0.038, 0.038, SOCK).translate(0, 0.05, 0),
  loft(
    [
      [-0.018, -0.06, 0, 0],
      [-0.016, -0.04, 0.042, 0.033],
      [-0.018, 0.04, 0.046, 0.032],
      [-0.026, 0.09, 0.04, 0.024],
      [-0.03, 0.115, 0, 0],
    ],
    SHOE,
    undefined,
    10,
  ),
];

function jointed(
  parts: Map<Bone, BufferGeometry[]>,
  bones: Bone[],
  material: MeshStandardMaterial,
) {
  const geometries = [...parts].flatMap(([bone, own]) =>
    own.map((geometry) => {
      const { count } = geometry.getAttribute('position');
      const index = new Uint16Array(count * 4);
      const weight = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        index[i * 4] = bones.indexOf(bone);
        weight[i * 4] = 1;
      }
      geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
      return geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4));
    }),
  );
  const mesh = new SkinnedMesh(mergeGeometries(geometries), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

const acrossFrom = (into: Vector3, along: Vector3) =>
  into.addScaledVector(along, -into.dot(along)).normalize();

function createReach() {
  const [straight, bent, across, third] = [0, 1, 2, 3].map(() => new Vector3()) as Quad;
  const [own, turned] = [new Matrix4(), new Matrix4()];

  return (shoulder: Object3D, elbow: Object3D, hand: Vector3, pole: Vector3) => {
    const along = hand.sub(shoulder.position);
    const furthest = (UPPER_ARM + FOREARM) * 0.999;
    const { knee: flex } = bend(0, Math.min(along.length(), furthest), UPPER_ARM, FOREARM);
    elbow.rotation.x = -flex;
    straight.set(0, -UPPER_ARM - FOREARM * Math.cos(flex), FOREARM * Math.sin(flex)).normalize();
    acrossFrom(bent.set(0, -UPPER_ARM, -0.001), straight);
    own.makeBasis(straight, bent, third.crossVectors(straight, bent)).transpose();
    acrossFrom(across.copy(pole), along.normalize());
    turned.makeBasis(along, across, third.crossVectors(along, across)).multiply(own);
    shoulder.quaternion.setFromRotationMatrix(turned);
  };
}

export function createChild() {
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const shirt = cloth.clone();
  shirt.map = pattern(16, stripes);
  shirt.map.colorSpace = SRGBColorSpace;

  const [hips, torso, head] = [new Bone(), new Bone(), new Bone()];
  const coloured = new Map<Bone, BufferGeometry[]>([
    [hips, [pelvis()]],
    [head, headParts()],
  ]);
  const striped = new Map<Bone, BufferGeometry[]>([[torso, [chest()]]]);
  hips.add(torso);
  torso.add(head);
  head.position.y = 0.41;

  const arms = [1, -1].map((side) => {
    const [shoulder, elbow, palm] = [new Bone(), new Bone(), new Bone()];
    shoulder.position.set(side * 0.13, SHOULDER_HEIGHT, 0);
    elbow.position.y = -UPPER_ARM;
    palm.position.y = -FOREARM;
    torso.add(shoulder.add(elbow.add(palm)));
    striped.set(shoulder, [limb(0.12, 0.05, 0.05, WHITE, [1, 5])]);
    coloured.set(shoulder, [limb(UPPER_ARM, 0.034, 0.03, SKIN)]);
    coloured.set(elbow, [limb(0.18, 0.031, 0.023, SKIN)]);
    coloured.set(palm, [
      ball([0, 0.012, 0], [0.024, 0.042, 0.032], SKIN),
      ball([-side * 0.016, 0.03, 0.028], [0.011, 0.024, 0.012], SKIN),
    ]);
    return { shoulder, elbow, palm };
  });

  const legs = [1, -1].map((side) => {
    const [thigh, shin, ankle] = [new Bone(), new Bone(), new Bone()];
    thigh.position.x = side * 0.057;
    shin.position.y = -THIGH;
    ankle.position.y = -SHIN;
    hips.add(thigh.add(shin.add(ankle)));
    coloured.set(thigh, [limb(0.15, 0.062, 0.07, SHORTS), limb(THIGH, 0.044, 0.038, SKIN)]);
    coloured.set(shin, [limb(SHIN - 0.02, 0.038, 0.029, SKIN)]);
    coloured.set(ankle, shoe());
    return { thigh, shin, ankle };
  });

  const bones: Bone[] = [];
  hips.traverse((part) => bones.push(part as Bone));
  const skeleton = new Skeleton(
    bones,
    bones.map(() => new Matrix4()),
  );
  const meshes = [jointed(coloured, bones, cloth), jointed(striped, bones, shirt)];
  const ownShadow = new MeshDepthMaterial();
  for (const mesh of meshes) {
    mesh.bind(skeleton, new Matrix4());
    mesh.customDepthMaterial = ownShadow;
  }
  const object = new Group().add(hips, ...meshes);
  const reach = createReach();
  const [wanted, towards, held] = [new Vector3(), new Vector3(), new Vector3()];
  const [alongAim, unturned] = [new Quaternion(), new Quaternion()];

  return {
    object,
    show({ x, z, heading, seconds, walked, aim = heading }: ChildLook) {
      const pose = childPose(seconds, walked);
      const size = childSize(seconds);
      object.visible = size > 0;
      object.scale.setScalar(Math.max(size, SMALLEST));
      object.position.set(x, 0, z);
      object.rotation.y = heading;
      hips.position.y = pose.hipHeight;
      const turn = seconds >= THROWS && seconds < AIMED ? swung(heading, aim) : 0;
      torso.rotation.set(pose.lean, pose.twist, pose.tip);
      torso.quaternion.premultiply(alongAim.setFromAxisAngle(UP, turn * TORSO_TURNS_ALONG));
      head.rotation.set(-pose.lean, -pose.twist, -pose.tip * 0.6);
      legs.forEach(({ thigh, shin, ankle }, i) => {
        const { forward, lift } = pose.feet[i]!;
        const { hip, knee } = bend(forward, pose.hipHeight - ANKLE - lift, THIGH, SHIN);
        thigh.rotation.x = hip;
        shin.rotation.x = knee;
        ankle.rotation.x = -hip - knee + lift * 2;
      });
      unturned.copy(torso.quaternion).invert();
      arms.forEach(({ shoulder, elbow }, i) => {
        const { hand, pole } = pose.arms[i]!;
        wanted.set(hand[0], hand[1] - pose.hipHeight, hand[2]);
        if (i === 1) wanted.applyAxisAngle(UP, turn);
        reach(
          shoulder,
          elbow,
          wanted.applyQuaternion(unturned),
          towards.fromArray(pole).applyQuaternion(unturned),
        );
      });
    },
    hand: () => arms[1]!.palm.getWorldPosition(held),
  };
}
