import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  MathUtils,
  MeshStandardMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grain, loft, pattern } from './hen-model';

const { clamp, degToRad, lerp, smoothstep } = MathUtils;

export interface EaglePose {
  drawn: number;
  raised: number;
  hand: number;
  twist: number;
  curl: number;
  tail: number;
  tailDown: number;
  feet: number;
  tilt: number;
  bank: number;
  gaze: number;
}

export const GLIDING: EaglePose = {
  drawn: 0,
  raised: 5,
  hand: 4,
  twist: 2,
  curl: 0.2,
  tail: 0.35,
  tailDown: 0,
  feet: 0,
  tilt: 0,
  bank: 0,
  gaze: 0,
};

type Flat = [x: number, height: number, z: number];
type Look = [color: Color, u: number, v: number];

interface Sheet<Form> {
  down: number;
  across: number;
  at(along: number, side: number, form: Form): Flat;
  look(along: number, side: number): Look;
}

interface Plan {
  arm: number;
  forearm: number;
  hand: number;
  inner: number;
  outer: number;
  first: number;
  last: number;
}

interface Wing extends Plan {
  elbow: [number, number];
  wrist: [number, number];
  tip: [number, number];
  curl: number;
}

const GLIDE: Plan = {
  arm: 10,
  forearm: -18,
  hand: 10,
  inner: 97,
  outer: 84,
  first: 76,
  last: 3,
};
const STOOP: Plan = {
  arm: 62,
  forearm: -50,
  hand: 66,
  inner: 98,
  outer: 92,
  first: 89,
  last: 73,
};
const OPEN: Plan = {
  arm: -4,
  forearm: -24,
  hand: -4,
  inner: 96,
  outer: 82,
  first: 72,
  last: -15,
};

const SHOULDER: [number, number] = [0.055, 0.095];
const BONES = { arm: 0.14, forearm: 0.215, hand: 0.13 };
const JOINTS = { elbow: 0.3, wrist: 0.72 };
const FRONT = { root: 0.075, wrist: 0.032, tip: 0.024 };
const PRIMARIES = [0.27, 0.287, 0.312, 0.35, 0.39, 0.43, 0.45, 0.435, 0.395, 0.31];
const SECONDARIES = 17;
const TAIL = { count: 12, long: 0.295, wide: 0.058, closed: 5, spread: 38, foot: -0.185 };
const NECK = { from: 0.1, to: 0.21, pivot: 0.13 };
const HIP = { x: 0.043, y: -0.035, z: -0.02 };
const LEG = { tucked: 84, forward: -48 };
const BEND_STEPS = 48;
const BEND_REACH = 1.1;

const COLOURS = {
  back: new Color(0x533825),
  shoulder: new Color(0x5a3d27),
  covert: new Color(0x6d4d2d),
  greater: new Color(0x563c28),
  secondary: new Color(0x54402f),
  primary: new Color(0x47352a),
  tip: new Color(0x271c15),
  tail: new Color(0x68533f),
  nape: new Color(0xb08048),
  crown: new Color(0x6b4727),
  beak: new Color(0x25231f),
  cere: new Color(0xd9a520),
  foot: new Color(0xd8a118),
  thigh: new Color(0x53381f),
};

const CELL = { plain: 0, barred: 0.25, plumage: 0.5 };

const towards = (degrees: number, length: number): [number, number] => [
  Math.cos(degToRad(degrees)) * length,
  -Math.sin(degToRad(degrees)) * length,
];

function step([x, z]: [number, number], degrees: number, length: number): [number, number] {
  const [dx, dz] = towards(degrees, length);
  return [x + dx, z + dz];
}

function planned(drawn: number): Plan {
  const other = drawn > 0 ? STOOP : OPEN;
  const share = Math.abs(drawn);
  const between = (key: keyof Plan) => lerp(GLIDE[key], other[key], share);
  return {
    arm: between('arm'),
    forearm: between('forearm'),
    hand: between('hand'),
    inner: between('inner'),
    outer: between('outer'),
    first: between('first'),
    last: between('last'),
  };
}

function wingOf({ drawn, curl }: EaglePose): Wing {
  const plan = planned(drawn);
  const elbow = step(SHOULDER, plan.arm, BONES.arm);
  const wrist = step(elbow, plan.forearm, BONES.forearm);
  return { ...plan, elbow, wrist, tip: step(wrist, plan.hand, BONES.hand), curl };
}

const mix = (a: [number, number], b: [number, number], t: number): [number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];

function boneAt(s: number, { elbow, wrist, tip }: Wing): [number, number] {
  const { elbow: bent, wrist: end } = JOINTS;
  if (s < bent) return mix(SHOULDER, elbow, s / bent);
  if (s < end) return mix(elbow, wrist, (s - bent) / (end - bent));
  return mix(wrist, tip, (s - end) / (1 - end));
}

function featherWay(s: number, { inner, outer, first, last }: Wing): number {
  const { wrist } = JOINTS;
  if (s < wrist) return lerp(inner, outer, s / wrist);
  const hand = (s - wrist) / (1 - wrist);
  return lerp(
    lerp(outer, first, Math.min(hand * 4, 1)),
    lerp(first, last, hand),
    Math.min(hand * 4, 1),
  );
}

interface Vane {
  long: number;
  wide: number;
  height: number;
  color: Color;
  tip: Color;
  cell: number;
  finger?: number;
  rows: number;
}

const FINGER_FROM = 0.4;
const TIP = 0.86;

const towardsTip = (along: number) => 1 - (1 - along) ** 1.7;

function halfWidth(along: number, side: number, { wide, finger = 0 }: Vane): number {
  const narrowed = 1 - finger * smoothstep(along, FINGER_FROM, FINGER_FROM + 0.2);
  const rounded = Math.sqrt(Math.max(1 - Math.max((along - TIP) / (1 - TIP), 0) ** 2, 0));
  const share = side > 0 ? lerp(0.5, 0.36, finger) : lerp(0.5, 0.64, finger);
  return wide * share * lerp(0.7, 1, Math.min(along * 4, 1)) * narrowed * rounded;
}

const SHINGLE = 0.075;

const mottled = (color: Color, at: number, most: number) =>
  color.clone().multiplyScalar(1 + most * (grain(at, at * 0.7) - 0.5));

function lookOf({ color, tip, cell }: Vane, part: number, side: number): Look {
  const along = towardsTip(part);
  const shade = lerp(0.55, 1, smoothstep(along, 0.1, 0.5)) * (side < 0 ? 0.72 : 1);
  const painted = color
    .clone()
    .lerp(tip, smoothstep(along, 0.5, 0.97))
    .multiplyScalar(shade);
  return [painted, cell + 0.125 + side * 0.115, 0.01 + along * 0.98];
}

function wingFeather(s: number, vane: Vane, foot = 0): Sheet<Wing> {
  const { long, height, finger = 0, rows } = vane;
  const chance = grain(s * 3.1, long * 7) - 0.5;
  return {
    down: rows,
    across: 2,
    at(part, side, wing) {
      const along = towardsTip(part);
      const way = featherWay(s, wing) + chance * 3;
      const [ahead, aside] = towards(way, 1);
      const [x, z] = boneAt(s, wing);
      const reach = foot + along * long * (1 + chance * 0.05);
      const wide = side * halfWidth(along, side, vane);
      const lift = finger * wing.curl * long * Math.max(along - 0.25, 0) ** 2 * 1.6;
      return [
        x + ahead * reach - aside * wide,
        height + lift + wide * SHINGLE - Math.abs(side) * 0.0012,
        z + aside * reach + ahead * wide,
      ];
    },
    look: (along, side) => lookOf(vane, along, side),
  };
}

function frontEdge(s: number, wing: Wing): [number, number] {
  const root: [number, number] = [SHOULDER[0] - 0.03, SHOULDER[1] + FRONT.root];
  const { wrist } = JOINTS;
  if (s >= wrist) {
    const [x, z] = boneAt(s, wing);
    const hand = (s - wrist) / (1 - wrist);
    const [dx, dz] = towards(wing.hand - 90, lerp(FRONT.wrist, FRONT.tip, hand));
    return [x + dx, z + dz];
  }
  const [dx, dz] = towards(wing.hand - 90, FRONT.wrist);
  const t = s / wrist;
  const [x, z] = mix(root, [wing.wrist[0] + dx, wing.wrist[1] + dz], t);
  return [x, z - 0.02 * Math.sin(Math.PI * t) * (1 - t * 0.6)];
}

function wingSkin(top: boolean): Sheet<Wing> {
  const cover = (s: number) => lerp(0.075, 0.06, s);
  const thick = (s: number) => (top ? lerp(0.044, 0.004, s ** 0.8) : -lerp(0.03, 0.004, s ** 0.8));
  return {
    down: 24,
    across: top ? 7 : 3,
    at(s, side, wing) {
      const back = top ? (1 + side) / 2 : (1 - side) / 2;
      const front = frontEdge(s, wing);
      const rear = step(boneAt(s, wing), featherWay(s, wing), cover(s));
      const [x, z] = mix(front, rear, back);
      const bulge = Math.sqrt(back) * (1 - back) * 2.4;
      return [
        x,
        thick(s) * bulge +
          (top ? 0.0135 - 0.006 * s : -0.006 * (1 - s)) * smoothstep(back, 0, 0.35),
        z,
      ];
    },
    look(s, side) {
      const back = top ? (1 + side) / 2 : (1 - side) / 2;
      const color = COLOURS.back.clone().lerp(COLOURS.shoulder, smoothstep(back, 0, 0.4));
      color.lerp(COLOURS.covert, smoothstep(s, 0.05, 0.3) * smoothstep(back, 0.2, 0.9));
      color.lerp(COLOURS.greater, smoothstep(s, 0.68, 0.95));
      return [mottled(color, s * 5 + back, 0.5), CELL.plumage + 0.02 + s * 0.46, 0.02 + back * 0.5];
    },
  };
}

function wingSheets(): Sheet<Wing>[] {
  const { secondary, primary, tip, greater, covert, back, shoulder } = COLOURS;
  const row = <T>(count: number, make: (t: number, i: number) => T) =>
    Array.from({ length: count }, (_, i) => make(i / (count - 1), i));
  return [
    ...PRIMARIES.map((long, i) => {
      const t = i / (PRIMARIES.length - 1);
      const s = lerp(JOINTS.wrist + 0.01, 1, t);
      const finger = 0.5 * smoothstep(i, 2, 5);
      const height = 0.001 - i * 0.0012;
      const color = secondary.clone().lerp(primary, smoothstep(t, 0, 0.5));
      return wingFeather(s, {
        long,
        wide: lerp(0.1, 0.076, smoothstep(i, 2, 6)),
        height,
        color,
        tip,
        cell: CELL.plain,
        finger,
        rows: 10,
      });
    }),
    ...row(SECONDARIES, (t, i) =>
      wingFeather(lerp(0.05, JOINTS.wrist, t), {
        long: 0.236 + 0.03 * Math.sin(Math.PI * t ** 0.8),
        wide: 0.062,
        height: 0.003 + (1 - t) * 0.004 + (i % 2) * 0.0002,
        color: mottled(secondary, t, 0.24),
        tip,
        cell: CELL.plain,
        rows: 6,
      }),
    ),
    ...row(22, (t) => {
      const s = lerp(0.08, 0.97, t);
      return wingFeather(s, {
        long: lerp(0.13, 0.115, t),
        wide: 0.046,
        height: 0.0095 - t * 0.005,
        color: mottled(greater.clone().lerp(primary, smoothstep(s, 0.72, 0.95) * 0.7), t, 0.3),
        tip: mottled(greater, t, 0.5),
        cell: CELL.plain,
        rows: 4,
      });
    }),
    ...row(20, (t) => {
      const s = lerp(0.1, 0.95, t);
      return wingFeather(s, {
        long: lerp(0.098, 0.075, t),
        wide: 0.044,
        height: 0.0125 - t * 0.006,
        color: mottled(
          covert.clone().lerp(greater, lerp(0.35, 1, smoothstep(s, 0.6, 0.9))),
          t,
          0.5,
        ),
        tip: mottled(greater, t, 0.7),
        cell: CELL.plain,
        rows: 4,
      });
    }),
    ...row(8, (t, i) =>
      wingFeather(lerp(0.02, 0.22, t), {
        long: lerp(0.19, 0.1, t) * (i % 2 === 0 ? 1 : 0.72),
        wide: 0.05,
        height: 0.024 - t * 0.008 + (i % 2) * 0.004,
        color: mottled(shoulder, t, 0.3),
        tip: mottled(back, t, 0.3),
        cell: CELL.plain,
        rows: 5,
      }),
    ),
    wingSkin(true),
    wingSkin(false),
  ];
}

function tailSheets(): Sheet<number>[] {
  const { tail, tip, back, shoulder } = COLOURS;
  const fan = (count: number, vane: Vane, foot: number, spread: number) =>
    Array.from({ length: count }, (_, i): Sheet<number> => {
      const aside = (i / (count - 1)) * 2 - 1;
      const height = vane.height - Math.abs(aside) * 0.008;
      return {
        down: vane.rows,
        across: 2,
        at(part, side, opened) {
          const along = towardsTip(part);
          const turn = aside * lerp(TAIL.closed, TAIL.spread * spread, opened);
          const [back, out] = [Math.cos(degToRad(turn)), Math.sin(degToRad(turn))];
          const wide = side * halfWidth(along, side, vane);
          const long = vane.long * (1 - 0.05 * Math.abs(aside));
          return [
            aside * 0.02 + out * along * long + back * wide,
            height - wide * SHINGLE * Math.sign(aside) - Math.abs(side) * 0.0012,
            foot - back * along * long + out * wide,
          ];
        },
        look: (along, side) => lookOf(vane, along, side * -Math.sign(aside)),
      };
    });
  return [
    ...fan(
      TAIL.count,
      { long: TAIL.long, wide: TAIL.wide, height: 0, color: tail, tip, cell: CELL.barred, rows: 8 },
      TAIL.foot,
      1,
    ),
    ...fan(
      8,
      {
        long: 0.12,
        wide: 0.05,
        height: 0.014,
        color: back,
        tip: shoulder,
        cell: CELL.plain,
        rows: 5,
      },
      TAIL.foot + 0.03,
      0.7,
    ),
  ];
}

function plumed(shape: BufferGeometry): BufferGeometry {
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, CELL.plumage + 0.02 + uv.getX(i) * 0.46, 0.02 + uv.getY(i));
  }
  return shape;
}

function bodyShape(): BufferGeometry {
  const { back, shoulder, nape, crown, beak, cere } = COLOURS;
  return mergeGeometries([
    plumed(
      loft(
        [
          [0.013, 0.292, 0.006, 0.008],
          [0.019, 0.28, 0.0225, 0.022],
          [0.023, 0.255, 0.0355, 0.0305],
          [0.02, 0.218, 0.0375, 0.034],
          [0.013, 0.175, 0.054, 0.046],
          [0.004, 0.12, 0.08, 0.062],
          [-0.004, 0.04, 0.092, 0.072],
          [-0.004, -0.06, 0.078, 0.06],
          [0, -0.15, 0.052, 0.036],
          [0.002, -0.215, 0.03, 0.016],
          [0.002, -0.24, 0.004, 0.004],
        ],
        ({ x, y, z }) =>
          back
            .clone()
            .lerp(shoulder, smoothstep(-z, 0.02, 0.16))
            .lerp(nape, smoothstep(z, 0.11, 0.2) * smoothstep(y, -0.01, 0.03))
            .lerp(crown, smoothstep(z, 0.225, 0.265))
            .multiplyScalar(1 + 0.5 * (grain(x * 40, z * 9) - 0.5)),
        [1, 1.7],
        18,
      ),
    ),
    loft(
      [
        [0.016, 0.276, 0.0175, 0.018],
        [0.017, 0.29, 0.014, 0.0155],
        [0.0155, 0.302, 0.0115, 0.013],
        [0.01, 0.316, 0.008, 0.009],
        [-0.003, 0.324, 0.003, 0.004],
        [-0.009, 0.323, 0, 0],
      ],
      ({ z }) => cere.clone().lerp(beak, smoothstep(z, 0.291, 0.297)),
      undefined,
      8,
    ),
  ]);
}

function legShape(): BufferGeometry {
  const { thigh, foot, tip } = COLOURS;
  const toe = (turn: number, long: number) =>
    loft(
      [
        [0, 0, 0.009, 0.009],
        [0.006, long * 0.5, 0.0085, 0.0085],
        [0.001, long * 0.8, 0.006, 0.006],
        [-0.008, long, 0.004, 0.004],
        [-0.026, long * 1.12, 0, 0],
      ],
      ({ z }) => foot.clone().lerp(tip, smoothstep(z, long * 0.8, long * 0.86)),
      undefined,
      6,
    ).rotateY(degToRad(turn));
  return mergeGeometries([
    loft(
      [
        [0.02, 0, 0.02, 0.02],
        [-0.03, 0, 0.034, 0.042],
        [-0.09, 0, 0.022, 0.026],
        [-0.135, 0, 0.012, 0.013],
      ],
      thigh,
      undefined,
      8,
    ),
    loft(
      [
        [-0.12, 0, 0.0095, 0.0095],
        [-0.165, 0, 0.0085, 0.0085],
        [-0.19, 0, 0.011, 0.011],
      ],
      foot,
      undefined,
      6,
    ),
    mergeGeometries([toe(0, 0.062), toe(38, 0.054), toe(-38, 0.054), toe(180, 0.036)])
      .rotateX(degToRad(-28))
      .translate(0, -0.187, 0),
  ]);
}

function bender({ raised, hand, twist }: EaglePose, wing: Wing) {
  const across: number[] = [0];
  const above: number[] = [0];
  const slopeAt = (x: number) =>
    degToRad(
      raised * smoothstep(x, 0.03, 0.14) +
        hand * smoothstep(x, wing.wrist[0] - 0.1, wing.wrist[0] + 0.12),
    );
  const size = BEND_REACH / BEND_STEPS;
  for (let i = 0; i < BEND_STEPS; i++) {
    const slope = slopeAt((i + 0.5) * size);
    across.push(across[i]! + Math.cos(slope) * size);
    above.push(above[i]! + Math.sin(slope) * size);
  }
  return ([x, height, z]: Flat): Flat => {
    const turned = degToRad(twist) * smoothstep(x, 0.05, 0.4);
    const behind = z - SHOULDER[1];
    const up = height * Math.cos(turned) + behind * Math.sin(turned);
    const i = clamp(Math.floor(x / size), 0, BEND_STEPS - 1);
    const past = x - i * size;
    const [cos, sin] = [(across[i + 1]! - across[i]!) / size, (above[i + 1]! - above[i]!) / size];
    return [
      across[i]! + past * cos - up * sin,
      above[i]! + past * sin + up * cos,
      SHOULDER[1] + behind * Math.cos(turned) - height * Math.sin(turned),
    ];
  };
}

function flatShape<Form>(sheets: Sheet<Form>[], mirrored: boolean): BufferGeometry {
  const colors: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const { down, across, look } of sheets) {
    const first = uvs.length / 2;
    for (let i = 0; i <= down; i++) {
      for (let j = 0; j <= across; j++) {
        const [color, u, v] = look(i / down, (j / across) * 2 - 1);
        colors.push(...color.toArray());
        uvs.push(u, v);
        if (i === down || j === across) continue;
        const a = first + i * (across + 1) + j;
        const b = a + across + 1;
        const faces = mirrored ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1];
        index.push(...faces);
      }
    }
  }
  return new BufferGeometry()
    .setIndex(index)
    .setAttribute('position', new BufferAttribute(new Float32Array((uvs.length / 2) * 3), 3))
    .setAttribute('normal', new BufferAttribute(new Float32Array((uvs.length / 2) * 3), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    .setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
}

function eachPoint<Form>(sheets: Sheet<Form>[], form: Form, to: (point: Flat) => void) {
  for (const { down, across, at } of sheets) {
    for (let i = 0; i <= down; i++) {
      for (let j = 0; j <= across; j++) to(at(i / down, (j / across) * 2 - 1, form));
    }
  }
}

export function createEagleShape() {
  const wings = wingSheets();
  const tail = tailSheets();
  const body = bodyShape();
  const leg = legShape();
  const shape = mergeGeometries([
    flatShape(wings, false),
    flatShape(wings, true),
    flatShape(tail, true),
    body,
    leg,
    leg.clone(),
  ]);
  const position = shape.getAttribute('position') as BufferAttribute;
  position.setUsage(DynamicDrawUsage);
  (shape.getAttribute('normal') as BufferAttribute).setUsage(DynamicDrawUsage);
  const stillBody = body.getAttribute('position');
  const stillLeg = leg.getAttribute('position');

  function pose(now: EaglePose) {
    const wing = wingOf(now);
    const bend = bender(now, wing);
    let i = 0;
    const put = (x: number, y: number, z: number) => position.setXYZ(i++, x, y, z);
    const right: Flat[] = [];
    eachPoint(wings, wing, (flat) => right.push(bend(flat)));
    for (const side of [1, -1]) for (const [x, y, z] of right) put(side * x, y, z);

    const lowered = degToRad(now.tailDown);
    eachPoint(tail, now.tail, ([x, height, z]) => {
      const behind = z - TAIL.foot;
      put(
        x,
        height * Math.cos(lowered) + behind * Math.sin(lowered),
        TAIL.foot + behind * Math.cos(lowered) - height * Math.sin(lowered),
      );
    });

    for (let k = 0; k < stillBody.count; k++) {
      const [x, y, z] = [stillBody.getX(k), stillBody.getY(k), stillBody.getZ(k)];
      const share = smoothstep(z, NECK.from, NECK.to);
      const nod = degToRad(now.tilt * 0.75) * share;
      const turn = degToRad(now.gaze) * share;
      const ahead = (z - NECK.pivot) * Math.cos(nod) + y * Math.sin(nod);
      put(
        x * Math.cos(turn) + ahead * Math.sin(turn),
        y * Math.cos(nod) - (z - NECK.pivot) * Math.sin(nod),
        NECK.pivot + ahead * Math.cos(turn) - x * Math.sin(turn),
      );
    }

    const swing = degToRad(lerp(LEG.tucked, LEG.forward, now.feet));
    const size = lerp(0.6, 1, smoothstep(now.feet, 0, 0.4));
    for (const side of [1, -1]) {
      for (let k = 0; k < stillLeg.count; k++) {
        const [x, y, z] = [stillLeg.getX(k), stillLeg.getY(k), stillLeg.getZ(k)];
        put(
          side * (HIP.x * size - y * 0.25 * now.feet) + x * size,
          HIP.y * size + (y * Math.cos(swing) - z * Math.sin(swing)) * size,
          HIP.z + (y * Math.sin(swing) + z * Math.cos(swing)) * size,
        );
      }
    }
    position.needsUpdate = true;
    shape.computeVertexNormals();
  }

  pose(GLIDING);
  return { shape, pose };
}

function plumage(u: number, v: number) {
  const rows = 21;
  const scale = (row: number) => {
    const across = (u - CELL.plumage) * 48 + (row & 1) / 2;
    const x = (across - Math.floor(across) - 0.5) * 2;
    return { x, y: v * rows - row - 0.95 * (1 - Math.abs(x) ** 1.7), id: Math.floor(across) };
  };
  const row = Math.floor(v * rows);
  const own = scale(row);
  const { x, y, id } = own.y >= 0 ? own : scale(row - 1);
  const tint = 0.42 * (grain(id * 0.13, row * 0.37) - 0.5);
  const barb = 0.03 * Math.sin((Math.abs(x) * 7 - y * 9) * 3);
  return 0.8 + tint + barb - 0.34 * Math.exp(-y * 4) + 0.1 * smoothstep(y, 0.5, 1.4);
}

function vane(u: number, v: number, barred: boolean) {
  const x = (u - 0.125) / 0.115;
  const barb = 0.05 * Math.sin((v * 60 - Math.abs(x) * 9) * 2) + 0.05 * (grain(u, v) - 0.5);
  const shaft = 0.16 * Math.exp(-((x / 0.07) ** 2));
  const wave = v * 5.4 + 0.07 * Math.sin(x * 4);
  const bar = barred ? 0.36 * smoothstep(Math.sin(wave * 2 * Math.PI), -0.1, 0.5) : 0;
  return 0.88 + barb + shaft - bar * smoothstep(v, 0.2, 0.4);
}

function texel(u: number, v: number) {
  const tone = u >= CELL.plumage ? plumage(u, v) : vane(u % CELL.barred, v, u >= CELL.barred);
  const shade = clamp(tone, 0, 1) * 255;
  return [shade, shade, shade];
}

export function eagleMaterial() {
  const map = pattern(512, texel);
  return new MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.8,
    roughness: 0.82,
    emissive: 0x1a130d,
    side: DoubleSide,
  });
}

type Track = readonly (readonly [along: number, value: number])[];

const FLIGHT = {
  drawn: [
    [0.25, 0],
    [0.32, 0.75],
    [0.39, 1],
    [0.49, -0.75],
    [0.55, -0.9],
    [0.62, -0.15],
    [0.75, 0],
  ],
  raised: [
    [0.25, 6],
    [0.32, 12],
    [0.39, 3],
    [0.49, 16],
    [0.55, 34],
    [0.6, 7],
    [0.75, 6],
  ],
  twist: [
    [0.4, 1],
    [0.48, 11],
    [0.55, 3],
    [0.62, 1],
  ],
  curl: [
    [0.25, 0.22],
    [0.33, 0.05],
    [0.42, 0.05],
    [0.5, 0.5],
    [0.62, 0.25],
  ],
  tail: [
    [0.25, 0.4],
    [0.33, 0],
    [0.42, 0],
    [0.5, 1],
    [0.56, 0.9],
    [0.66, 0.4],
    [0.75, 0.35],
  ],
  tailDown: [
    [0.42, 0],
    [0.5, 22],
    [0.62, 4],
    [0.75, 0],
  ],
  feet: [
    [0.4, 0],
    [0.49, 1],
    [0.54, 1],
    [0.64, 0],
  ],
  tilt: [
    [0.25, 0],
    [0.33, -28],
    [0.41, -22],
    [0.5, 26],
    [0.56, 24],
    [0.66, 14],
    [0.75, 0],
  ],
} satisfies Record<string, Track>;

const BEATS = { from: 0.54, to: 0.75, count: 2, up: 27, easing: 0.07 };

function tracked(track: Track, along: number): number {
  const next = track.findIndex(([until]) => until > along);
  if (next === 0) return track[0]![1];
  if (next < 0) return track.at(-1)![1];
  const [[since, from], [until, to]] = [track[next - 1]!, track[next]!];
  return lerp(from, to, smoothstep(along, since, until));
}

export function eaglePose(along: number, seconds: number): EaglePose {
  const { from, to, count, up, easing } = BEATS;
  const force = smoothstep(along, from, from + easing) * (1 - smoothstep(along, to - easing, to));
  const turn = (2 * Math.PI * count * (along - from)) / (to - from);
  const [height, downwards] = [force * Math.cos(turn), force * Math.sin(turn)];
  const folding = Math.max(-downwards, 0);
  const wave = (perSecond: number, late = 0) => Math.sin(seconds * perSecond + late);
  const calm = 1 - force;
  const at = (key: keyof typeof FLIGHT) => tracked(FLIGHT[key], along);
  return {
    drawn: at('drawn') + 0.42 * folding + 0.04 * wave(2.3),
    raised: at('raised') + up * height + 2.5 * calm * wave(3.1),
    hand: 4 + (downwards > 0 ? 14 : 30) * downwards + 4 * calm * wave(4.3, 1),
    twist: at('twist') - 9 * downwards + 1.5 * wave(2.7, 2),
    curl: at('curl') + 0.3 * downwards + 0.05 * wave(5.1),
    tail: clamp(at('tail') + 0.08 * wave(2.9, 1), 0, 1),
    tailDown: at('tailDown') - 4 * height + 2 * wave(3.7),
    feet: at('feet'),
    tilt: at('tilt') + 3 * downwards,
    bank: (6 * wave(1.9) + 2 * wave(4.1, 1)) * calm,
    gaze: 16 * wave(2.1, 2) * (1 - smoothstep(along, 0.25, 0.35)) + 4 * wave(3.3),
  };
}
