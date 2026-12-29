import {
  Color,
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Light } from '../logic/hens/daylight';
import { bend, farmerPose } from '../logic/hens/gait';
import { ball, grain, loft, paint, pattern, type Ring } from './hen-model';

export interface FarmerLook {
  x: number;
  z: number;
  heading: number;
  walked: number;
  effort: number;
}

const WHITE = new Color(0xffffff);
const SKIN = new Color(0xd99a6c);
const HAIR = new Color(0x4a2a14);
const DENIM = new Color(0x2c4f86);
const STITCH = new Color(0x4a6ba3);
const LEATHER = new Color(0x4a2c17);
const SOLE = new Color(0x1d130c);
const BRASS = new Color(0xd8b04a);
const STRAW = new Color(0xe6c25c);
const BAND = new Color(0x8e2f22);

const THIGH = 0.39;
const SHIN = 0.39;
const ANKLE = 0.08;
const ARMS_OUT = 0.14;

const IRON = new Color(0x3a3029);
const LANTERN_LIGHT = { reach: 4, decay: 0.7, height: 0.12, ahead: 0.12 };
const GLASS_BRIGHTNESS = 2.4;
const HAND = { y: -0.29, z: 0.01 };
const LANTERN_ARM = { out: 0.42, share: 0.45, bent: -0.5 };
const LANTERN_SWING = { along: 0.7, across: 0.25 };

const check = (u: number, v: number) => {
  const dark = (Math.floor(u * 4) % 2) + (Math.floor(v * 4) % 2);
  const line = Math.floor(u * 32) % 8 === 2 || Math.floor(v * 32) % 8 === 2;
  return line
    ? [235, 215, 180]
    : [
        [214, 66, 48],
        [150, 38, 34],
        [70, 22, 30],
      ][dark]!;
};

const weave = (u: number, v: number) => {
  const over = (Math.floor(u * 16) + Math.floor(v * 16)) % 2;
  const tone = 215 + over * 40 - 45 * grain(Math.floor(u * 16), Math.floor(v * 64));
  return [tone, tone, tone];
};

const limb = (length: number, top: number, bottom: number, color: Color, tile?: [number, number]) =>
  loft(
    [
      [top * 0.9, 0, 0, 0],
      [top * 0.55, 0, top * 0.8, top * 0.8],
      [0, 0, top, top],
      [-length * 0.5, 0, (top + bottom) / 2, (top + bottom) / 2],
      [-length, 0, bottom, bottom],
      [-length - bottom * 0.55, 0, bottom * 0.8, bottom * 0.8],
      [-length - bottom * 0.9, 0, 0, 0],
    ],
    color,
    tile,
    10,
  );

const lathe = (profile: [number, number][], color: Color) => {
  const geometry = new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    20,
  );
  return paint(geometry, color, true);
};

export function createFarmer() {
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const textured = (map: Texture) => {
    const material = cloth.clone();
    material.map = material.bumpMap = map;
    material.bumpScale = 1;
    return material;
  };
  const checks = pattern(64, check);
  checks.colorSpace = SRGBColorSpace;
  const shirt = textured(checks);
  const straw = textured(pattern(128, weave));
  straw.emissive.set(0x2e2208);
  const mesh = (parts: BufferGeometry[], material = cloth) => {
    const made = new Mesh(mergeGeometries(parts), material);
    made.castShadow = true;
    return made;
  };

  const chest: Ring[] = [
    [0.02, 0, 0.14, 0.1],
    [0.2, 0, 0.15, 0.11],
    [0.38, 0, 0.215, 0.13],
    [0.46, 0, 0.19, 0.105],
    [0.51, 0, 0.05, 0.05],
  ];
  const strap = (side: number) =>
    loft(
      [
        [0.27, 0.115, 0.024, 0.012, side * 0.08],
        [0.42, 0.13, 0.024, 0.012, side * 0.11],
        [0.51, 0.02, 0.024, 0.012, side * 0.11],
        [0.4, -0.125, 0.024, 0.012, side * 0.07],
        [0.14, -0.11, 0.024, 0.012, -side * 0.03],
      ],
      DENIM,
      undefined,
      6,
    );
  const torso = new Group().add(
    mesh([loft(chest, WHITE, [3, 5])], shirt),
    mesh([
      loft(
        [
          [-0.09, 0, 0, 0],
          [-0.05, 0, 0.12, 0.095],
          [0.04, 0, 0.15, 0.112],
          [0.17, 0, 0.147, 0.108],
          [0.175, 0, 0, 0],
        ],
        DENIM,
      ),
      loft(
        [
          [0.14, 0.108, 0.11, 0.02],
          [0.3, 0.122, 0.09, 0.022],
          [0.32, 0.122, 0, 0],
        ],
        ({ y }) => (y > 0.29 ? STITCH : DENIM),
      ),
      strap(1),
      strap(-1),
      ball([0.08, 0.29, 0.143], [0.017, 0.017, 0.008], BRASS),
      ball([-0.08, 0.29, 0.143], [0.017, 0.017, 0.008], BRASS),
    ]),
  );

  const head = mesh([
    limb(0.1, 0.05, 0.05, SKIN).translate(0, 0.08, 0),
    ball([0, 0.17, 0.005], [0.115, 0.135, 0.12], SKIN),
    ball([0, 0.195, -0.022], [0.128, 0.125, 0.125], HAIR),
    ball([0, 0.15, 0.125], [0.02, 0.028, 0.025], SKIN.clone().offsetHSL(-0.02, 0, -0.06)),
    ball([0, 0.102, 0.108], [0.038, 0.009, 0.01], new Color(0x8a4034)),
    ...[-1, 1].flatMap((side) => [
      ball([side * 0.043, 0.18, 0.113], [0.012, 0.015, 0.008], SOLE),
      ball([side * 0.045, 0.208, 0.112], [0.028, 0.007, 0.01], HAIR),
      ball([side * 0.118, 0.165, 0], [0.016, 0.03, 0.024], SKIN),
    ]),
  ]);
  const hat = mesh(
    [
      lathe(
        [
          [0.11, 0.008],
          [0.29, -0.012],
          [0.3, 0],
          [0.29, 0.006],
          [0.128, 0.022],
        ],
        STRAW,
      ),
      lathe(
        [
          [0.135, 0.01],
          [0.128, 0.09],
          [0.11, 0.128],
          [0.06, 0.14],
          [0.001, 0.132],
        ],
        STRAW,
      ),
      paint(new CylinderGeometry(0.134, 0.139, 0.04, 20, 1, true).translate(0, 0.04, 0), BAND),
    ],
    straw,
  );
  const uv = hat.geometry.getAttribute('uv');
  const at = hat.geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) * 4, at.getZ(i) * 4);
  hat.position.set(0, 0.238, -0.01);
  hat.rotation.x = -0.14;
  head.add(hat);
  head.position.y = 0.48;
  torso.add(head);

  const arms = [1, -1].map((side) => {
    const shoulder = new Group().add(mesh([limb(0.25, 0.062, 0.046, WHITE, [2, 6])], shirt));
    const elbow = new Group().add(
      mesh([
        limb(0.22, 0.043, 0.031, SKIN),
        ball([0, -0.275, 0.008], [0.028, 0.055, 0.042], SKIN),
        ball([-side * 0.022, -0.25, 0.042], [0.014, 0.032, 0.015], SKIN),
      ]),
      mesh([limb(0.035, 0.05, 0.05, WHITE, [2, 6])], shirt),
    );
    elbow.position.y = -0.25;
    shoulder.position.set(side * 0.205, 0.39, 0);
    shoulder.rotation.z = side * ARMS_OUT;
    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  });

  const glowing = cloth.clone();
  glowing.color.set(0x000000);
  glowing.emissiveIntensity = GLASS_BRIGHTNESS;
  const glass = mesh([ball([0, -0.19, 0], [0.066, 0.088, 0.066], WHITE)], glowing);
  const iron = (width: number, height: number, y: number) =>
    paint(new CylinderGeometry(width * 0.85, width, height, 12).translate(0, y, 0), IRON);
  const hoop = (radius: number, thickness: number) =>
    paint(new TorusGeometry(radius, thickness, 5, 14), IRON);
  const frame = mesh([
    iron(0.072, 0.03, -0.275),
    iron(0.038, 0.035, -0.095),
    hoop(0.066, 0.005)
      .rotateX(Math.PI / 2)
      .translate(0, -0.125, 0),
    hoop(0.045, 0.006).translate(0, -0.035, 0),
    ...[0, 1, 2, 3].map((corner) =>
      paint(
        new CylinderGeometry(0.005, 0.005, 0.15, 5)
          .translate(0.067, -0.2, 0)
          .rotateY((corner * Math.PI) / 2 + Math.PI / 4),
        IRON,
      ),
    ),
  ]);
  const lantern = new Group().add(glass, frame);
  lantern.visible = false;
  const lanternLight = new PointLight(0xffffff, 0, LANTERN_LIGHT.reach, LANTERN_LIGHT.decay);
  lanternLight.position.set(0, LANTERN_LIGHT.height, LANTERN_LIGHT.ahead);
  const hanging = new Group().add(lantern, lanternLight);
  hanging.position.set(0, HAND.y, HAND.z);
  arms[0]!.elbow.add(hanging);
  const held = new Quaternion();
  const swinging = new Quaternion();
  const swing = new Euler();

  const legs = [1, -1].map((side) => {
    const thigh = new Group().add(mesh([limb(THIGH, 0.076, 0.062, DENIM)]));
    const shin = new Group().add(mesh([limb(SHIN - 0.04, 0.062, 0.055, DENIM)]));
    const boot = mesh([
      loft(
        [
          [0.1, -0.005, 0.06, 0.062],
          [0, -0.005, 0.066, 0.068],
          [-0.04, 0.01, 0.07, 0.07],
        ],
        LEATHER,
        undefined,
        12,
      ),
      loft(
        [
          [-0.035, -0.085, 0, 0],
          [-0.035, -0.06, 0.066, 0.045],
          [-0.035, 0.05, 0.072, 0.045],
          [-0.045, 0.13, 0.068, 0.037],
          [-0.055, 0.17, 0, 0],
        ],
        ({ y }) => (y < -0.062 ? SOLE : LEATHER),
        undefined,
        12,
      ),
    ]);
    shin.position.y = -THIGH;
    boot.position.y = -SHIN;
    shin.add(boot);
    thigh.position.x = side * 0.078;
    thigh.add(shin);
    return { thigh, shin, boot };
  });

  const hips = new Group().add(torso, ...legs.map(({ thigh }) => thigh));
  const object = new Group().add(hips);
  return {
    object,
    light({ lantern: { colour, strength } }: Light) {
      lanternLight.color.set(colour);
      lanternLight.intensity = strength;
      glowing.emissive.set(colour);
      lantern.visible = strength > 0;
    },
    show({ x, z, heading, walked, effort }: FarmerLook) {
      const pose = farmerPose(walked, effort);
      object.position.set(x, 0, z);
      object.rotation.y = heading;
      hips.position.y = pose.hipHeight;
      torso.rotation.x = pose.lean;
      head.rotation.x = -pose.lean;
      legs.forEach(({ thigh, shin, boot }, i) => {
        const { forward, lift } = pose.feet[i]!;
        const { hip, knee } = bend(forward, pose.hipHeight - ANKLE - lift, THIGH, SHIN);
        thigh.rotation.x = hip;
        shin.rotation.x = knee;
        boot.rotation.x = -hip - knee + lift * 2;
      });
      arms.forEach(({ shoulder, elbow }, i) => {
        const carrying = lantern.visible && i === 0;
        const { out, share, bent } = LANTERN_ARM;
        shoulder.rotation.x = pose.arms[i]! * (carrying ? share : 1);
        shoulder.rotation.z = carrying ? out : (i === 0 ? 1 : -1) * ARMS_OUT;
        elbow.rotation.x = carrying ? bent : -0.15 - effort * 0.9;
      });
      const { shoulder, elbow } = arms[0]!;
      held.copy(torso.quaternion).multiply(shoulder.quaternion).multiply(elbow.quaternion);
      const step = pose.arms[0]!;
      swing.set(step * LANTERN_SWING.along, 0, step * LANTERN_SWING.across);
      hanging.quaternion.copy(held.invert()).multiply(swinging.setFromEuler(swing));
    },
  };
}
