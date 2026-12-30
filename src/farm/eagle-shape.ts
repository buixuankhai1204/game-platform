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
import { bodyPlace, CELLS, PLAIN_PLACE, plumage, vanePlace, wingPlace } from './eagle-plumage';
import { grain, loft } from './hen-model';

const { degToRad, lerp, smoothstep } = MathUtils;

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

type Local = [reach: number, aside: number, height: number, curled: number];
type Look = [color: Color, u: number, v: number];
type PlaceRow = (into: Float64Array, at: number) => void;

interface Sheet {
  down: number;
  across: number;
  rows: PlaceRow[];
  at(along: number, side: number): Local;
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

interface Wing {
  plan: Plan;
  joints: Float64Array;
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
const PRIMARIES = [0.265, 0.28, 0.305, 0.345, 0.4, 0.44, 0.462, 0.44, 0.385, 0.285];
const SECONDARIES = 14;
const TAIL = {
  count: 12,
  long: 0.295,
  wide: 0.058,
  closed: 5,
  spread: 38,
  foot: -0.185,
  root: 0.034,
};
const NECK = { from: 0.1, to: 0.21, pivot: 0.13 };
const HIP = { x: 0.043, y: -0.035, z: -0.02, ahead: 0.045 };
const LEG = { tucked: 84, forward: -52 };
const BEND_STEPS = 48;
const BEND_REACH = 1.1;

export const COLOURS = {
  secondary: new Color(0x67533f),
  primary: new Color(0x524336),
  tip: new Color(0x271f1a),
  greater: new Color(0x6a4f39),
  tawny: new Color(0xb58a5a),
  scapular: new Color(0x5f4633),
  tail: new Color(0x8d7862),
  rump: new Color(0x6a4f39),
  beak: new Color(0x25231f),
  horn: new Color(0x6a6a66),
  cere: new Color(0xa67022),
  foot: new Color(0xe2a91a),
  thigh: new Color(0x573c26),
};

const alongX = (degrees: number) => Math.cos(degToRad(degrees));
const alongZ = (degrees: number) => -Math.sin(degToRad(degrees));

const X = 0;
const Z = 1;

function foldWing({ plan, joints }: Wing, drawn: number) {
  const other = drawn > 0 ? STOOP : OPEN;
  const share = Math.abs(drawn);
  plan.arm = lerp(GLIDE.arm, other.arm, share);
  plan.forearm = lerp(GLIDE.forearm, other.forearm, share);
  plan.hand = lerp(GLIDE.hand, other.hand, share);
  plan.inner = lerp(GLIDE.inner, other.inner, share);
  plan.outer = lerp(GLIDE.outer, other.outer, share);
  plan.first = lerp(GLIDE.first, other.first, share);
  plan.last = lerp(GLIDE.last, other.last, share);
  joints[0] = SHOULDER[0];
  joints[1] = SHOULDER[1];
  joints[2] = joints[0] + alongX(plan.arm) * BONES.arm;
  joints[3] = joints[1] + alongZ(plan.arm) * BONES.arm;
  joints[4] = joints[2] + alongX(plan.forearm) * BONES.forearm;
  joints[5] = joints[3] + alongZ(plan.forearm) * BONES.forearm;
  joints[6] = joints[4] + alongX(plan.hand) * BONES.hand;
  joints[7] = joints[5] + alongZ(plan.hand) * BONES.hand;
}

function boneAt(s: number, axis: number, { joints }: Wing): number {
  const { elbow, wrist } = JOINTS;
  const bone = s < elbow ? 0 : s < wrist ? 1 : 2;
  const from = bone === 0 ? 0 : bone === 1 ? elbow : wrist;
  const to = bone === 0 ? elbow : bone === 1 ? wrist : 1;
  const joint = bone * 2 + axis;
  return lerp(joints[joint]!, joints[joint + 2]!, (s - from) / (to - from));
}

function featherWay(s: number, { inner, outer, first, last }: Plan): number {
  const { wrist } = JOINTS;
  if (s < wrist) return lerp(inner, outer, s / wrist);
  const hand = (s - wrist) / (1 - wrist);
  const past = Math.min(hand * 4, 1);
  return lerp(lerp(outer, first, past), lerp(first, last, hand), past);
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

const FINGER_FROM = 0.31;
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
  color.clone().multiplyScalar(1 + most * (grain(at * 3.7, at * 1.9) - 0.5));

function lookOf({ color, tip, cell }: Vane, part: number, side: number): Look {
  const along = towardsTip(part);
  return [
    color
      .clone()
      .lerp(tip, smoothstep(along, 0.55, 0.97))
      .multiplyScalar(lerp(0.6, 1, smoothstep(along, 0.1, 0.45))),
    ...vanePlace(cell, side, along),
  ];
}

function wingFeather(wing: Wing, s: number, vane: Vane): Sheet {
  const { long, height, finger = 0, rows } = vane;
  const chance = grain(s * 3.1, long * 7) - 0.5;
  const reached = long * (1 + chance * (vane.cell === CELLS.covert ? 0.22 : 0.05));
  return {
    down: rows,
    across: 2,
    rows: [
      (into, at) => {
        const way = featherWay(s, wing.plan) + chance * 3;
        into[at] = boneAt(s, X, wing);
        into[at + 1] = boneAt(s, Z, wing);
        into[at + 2] = alongX(way);
        into[at + 3] = alongZ(way);
      },
    ],
    at(part, side) {
      const along = towardsTip(part);
      const wide = side * halfWidth(along, side, vane);
      return [
        along * reached,
        wide,
        height + wide * SHINGLE - Math.abs(side) * 0.0012,
        finger * long * Math.max(along - 0.25, 0) ** 2 * 1.6,
      ];
    },
    look: (along, side) => lookOf(vane, along, side),
  };
}

function placeStraightEdge(s: number, wing: Wing, into: Float64Array, at: number) {
  const { wrist } = JOINTS;
  const { plan, joints } = wing;
  const aheadX = alongX(plan.hand - 90);
  const aheadZ = alongZ(plan.hand - 90);
  if (s >= wrist) {
    const wide = lerp(FRONT.wrist, FRONT.tip, (s - wrist) / (1 - wrist));
    into[at] = boneAt(s, X, wing) + aheadX * wide;
    into[at + 1] = boneAt(s, Z, wing) + aheadZ * wide;
    return;
  }
  const t = s / wrist;
  const hollow = 0.02 * Math.sin(Math.PI * t) * (1 - t * 0.6);
  into[at] = lerp(SHOULDER[0] - 0.03, joints[4]! + aheadX * FRONT.wrist, t);
  into[at + 1] = lerp(SHOULDER[1] + FRONT.root, joints[5]! + aheadZ * FRONT.wrist, t) - hollow;
}

const ROUND_WRIST = 0.13;
const corners = new Float64Array(6);

function placeFrontEdge(s: number, wing: Wing, into: Float64Array, at: number) {
  const past = (s - JOINTS.wrist) / ROUND_WRIST;
  if (Math.abs(past) >= 1) {
    placeStraightEdge(s, wing, into, at);
    return;
  }
  placeStraightEdge(JOINTS.wrist - ROUND_WRIST, wing, corners, 0);
  placeStraightEdge(JOINTS.wrist, wing, corners, 2);
  placeStraightEdge(JOINTS.wrist + ROUND_WRIST, wing, corners, 4);
  const t = (1 + past) / 2;
  for (let axis = 0; axis < 2; axis++) {
    const before = lerp(corners[axis]!, corners[2 + axis]!, t);
    const after = lerp(corners[2 + axis]!, corners[4 + axis]!, t);
    into[at + axis] = lerp(before, after, t);
  }
}

const WHITE = new Color(0xffffff);
const SKIN_ROWS = 24;

function wingSkin(wing: Wing, top: boolean): Sheet {
  const cover = (s: number) => lerp(0.075, 0.06, s);
  const thick = (s: number) => (top ? lerp(0.044, 0.004, s ** 0.8) : -lerp(0.03, 0.004, s ** 0.8));
  return {
    down: SKIN_ROWS,
    across: top ? 7 : 3,
    rows: Array.from({ length: SKIN_ROWS + 1 }, (_, i): PlaceRow => {
      const s = i / SKIN_ROWS;
      return (into, at) => {
        const way = featherWay(s, wing.plan);
        placeFrontEdge(s, wing, into, at);
        into[at + 2] = boneAt(s, X, wing) + alongX(way) * cover(s) - into[at]!;
        into[at + 3] = boneAt(s, Z, wing) + alongZ(way) * cover(s) - into[at + 1]!;
      };
    }),
    at(s, side) {
      const back = top ? (1 + side) / 2 : (1 - side) / 2;
      const bulge = Math.sqrt(back) * (1 - back) * 2.4;
      return [
        back,
        0,
        thick(s) * bulge +
          (top ? 0.0135 - 0.006 * s : -0.006 * (1 - s)) * smoothstep(back, 0, 0.35),
        0,
      ];
    },
    look(s, side) {
      const back = top ? (1 + side) / 2 : (1 - side) / 2;
      return [WHITE, ...wingPlace(s, back)];
    },
  };
}

const MANTLE = { rows: 12, across: 6, out: 0.27, from: 0.135, to: -0.19 };

function mantle(wing: Wing): Sheet {
  const { rows, across, out, from, to } = MANTLE;
  return {
    down: rows,
    across,
    rows: Array.from({ length: rows + 1 }, (_, i): PlaceRow => {
      const back = i / rows;
      const inset = lerp(0.12, 1, back);
      return (into, at) => {
        const way = featherWay(out, wing.plan);
        placeFrontEdge(out, wing, into, at);
        const endX = lerp(into[at]!, boneAt(out, X, wing) + alongX(way) * 0.1, inset);
        const endZ = lerp(into[at + 1]!, boneAt(out, Z, wing) + alongZ(way) * 0.1, inset);
        into[at] = 0;
        into[at + 1] = lerp(from, to, back);
        into[at + 2] = endX;
        into[at + 3] = endZ - into[at + 1]!;
      };
    }),
    at(back, side) {
      const away = (1 + side) / 2;
      const ridge = lerp(0.066, 0.03, back ** 2) * smoothstep(back, -0.35, 0.3);
      const onWing = 0.006 + 0.034 * Math.sqrt(back) * (1 - back * 0.7);
      return [away, 0, lerp(ridge, onWing, smoothstep(away, 0, 0.95)), 0];
    },
    look(back, side) {
      const away = (1 + side) / 2;
      const { from: front, to: rear } = MANTLE;
      return [WHITE, ...bodyPlace(0.25 - away * 0.24, Math.min(lerp(front, rear, back), 0.09))];
    },
  };
}

function wingSheets(wing: Wing): Sheet[] {
  const { secondary, primary, tip, greater, tawny, scapular } = COLOURS;
  const row = <T>(count: number, make: (t: number, i: number) => T) =>
    Array.from({ length: count }, (_, i) => make(i / (count - 1), i));
  return [
    ...PRIMARIES.map((long, i) => {
      const t = i / (PRIMARIES.length - 1);
      return wingFeather(wing, lerp(JOINTS.wrist + 0.01, 1, t), {
        long,
        wide: lerp(0.1, 0.076, smoothstep(i, 2, 6)),
        height: 0.001 - i * 0.0012,
        color: mottled(secondary.clone().lerp(primary, smoothstep(t, 0, 0.5)), t, 0.3),
        tip,
        cell: i < 3 ? CELLS.flight : CELLS.finger,
        finger: 0.62 * smoothstep(i, 2, 5),
        rows: 10,
      });
    }),
    ...row(SECONDARIES, (t, i) =>
      wingFeather(wing, lerp(0.05, JOINTS.wrist, t), {
        long: 0.236 + 0.03 * Math.sin(Math.PI * t ** 0.8),
        wide: 0.066,
        height: 0.003 + (1 - t) * 0.004 + (i % 2) * 0.0002,
        color: mottled(secondary, t, 0.45),
        tip,
        cell: CELLS.flight,
        rows: 6,
      }),
    ),
    ...row(18, (t) => {
      const s = lerp(0.08, 0.97, t);
      return wingFeather(wing, s, {
        long: lerp(0.15, 0.17, smoothstep(s, 0.66, 0.9)) - 0.05 * smoothstep(s, 0.85, 1),
        wide: lerp(0.052, 0.04, smoothstep(s, 0.6, 0.85)),
        height: 0.0095 - t * 0.005,
        color: mottled(greater.clone().lerp(primary, smoothstep(s, 0.72, 0.95) * 0.7), t, 0.45),
        tip: mottled(greater, t, 0.4),
        cell: CELLS.covert,
        rows: 4,
      });
    }),
    ...row(17, (t) => {
      const s = lerp(0.1, 0.95, t);
      const pale = smoothstep(s, 0.05, 0.2) * (1 - smoothstep(s, 0.6, 0.8));
      return wingFeather(wing, s, {
        long: lerp(0.105, 0.085, t),
        wide: lerp(0.05, 0.036, smoothstep(s, 0.6, 0.85)),
        height: 0.0125 - t * 0.006,
        color: mottled(greater.clone().lerp(tawny, pale * 0.55), t, 0.9),
        tip: mottled(greater.clone().lerp(tawny, pale * 0.6), t, 0.9),
        cell: CELLS.covert,
        rows: 4,
      });
    }),
    ...row(8, (t, i) =>
      wingFeather(wing, lerp(0.02, 0.24, t), {
        long: lerp(0.21, 0.13, t) * (i % 2 === 0 ? 1 : 0.8),
        wide: 0.056,
        height: 0.026 - t * 0.008 + (i % 2) * 0.004,
        color: mottled(scapular, t, 0.4),
        tip: mottled(scapular, t, 0.3),
        cell: CELLS.covert,
        rows: 5,
      }),
    ),
    wingSkin(wing, true),
    wingSkin(wing, false),
    mantle(wing),
  ];
}

function tailSheets(tailNow: { opened: number }): Sheet[] {
  const { tail, tip, rump } = COLOURS;
  const fan = (count: number, vane: Vane, foot: number, spread: number) =>
    Array.from({ length: count }, (_, i): Sheet => {
      const aside = (i / (count - 1)) * 2 - 1;
      const height = vane.height - Math.abs(aside) * 0.008;
      return {
        down: vane.rows,
        across: 2,
        rows: [
          (into, at) => {
            const turn = aside * lerp(TAIL.closed, TAIL.spread * spread, tailNow.opened);
            into[at] = aside * TAIL.root;
            into[at + 1] = foot;
            into[at + 2] = Math.sin(degToRad(turn));
            into[at + 3] = -Math.cos(degToRad(turn));
          },
        ],
        at(part, side) {
          const along = towardsTip(part);
          const wide = side * halfWidth(along, side, vane);
          return [
            along * vane.long * (1 - 0.05 * Math.abs(aside)),
            wide,
            height + wide * SHINGLE * Math.sign(aside) - Math.abs(side) * 0.0012,
            0,
          ];
        },
        look(part, side) {
          const outwards = side * Math.sign(aside);
          const seen = Math.abs(aside) < 2 / count ? 0.7 + 0.2 * outwards : outwards;
          const [painted] = lookOf(vane, part, seen);
          const chance = grain(i * 0.37, count * 0.11);
          const along = towardsTip(part) * 0.9 + 0.09 * chance;
          return [
            painted.multiplyScalar(0.92 + 0.16 * chance),
            ...vanePlace(vane.cell, seen, along),
          ];
        },
      };
    });
  return [
    ...fan(
      TAIL.count,
      { long: TAIL.long, wide: TAIL.wide, height: 0, color: tail, tip, cell: CELLS.tail, rows: 8 },
      TAIL.foot,
      1,
    ),
    ...fan(
      8,
      {
        long: 0.12,
        wide: 0.05,
        height: 0.014,
        color: rump,
        tip: rump,
        cell: CELLS.covert,
        rows: 5,
      },
      TAIL.foot + 0.03,
      0.7,
    ),
  ];
}

function feathered(shape: BufferGeometry): BufferGeometry {
  const uv = shape.getAttribute('uv');
  const position = shape.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, ...bodyPlace(uv.getX(i), position.getZ(i)));
  }
  return shape;
}

function plain(shape: BufferGeometry): BufferGeometry {
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...PLAIN_PLACE);
  return shape;
}

function bodyShape(): BufferGeometry {
  const { horn, beak, cere } = COLOURS;
  return mergeGeometries([
    feathered(
      loft(
        [
          [0.012, 0.3, 0.012, 0.012],
          [0.018, 0.286, 0.028, 0.025],
          [0.022, 0.258, 0.042, 0.034],
          [0.019, 0.22, 0.047, 0.038],
          [0.012, 0.175, 0.066, 0.048],
          [0.003, 0.12, 0.09, 0.058],
          [-0.004, 0.04, 0.098, 0.064],
          [-0.004, -0.06, 0.087, 0.056],
          [0, -0.15, 0.07, 0.036],
          [0.001, -0.215, 0.055, 0.017],
          [0.001, -0.25, 0.03, 0.005],
        ],
        WHITE,
        [1, 1],
        18,
      ),
    ),
    plain(
      loft(
        [
          [0.015, 0.284, 0.024, 0.021],
          [0.017, 0.3, 0.0195, 0.02],
          [0.0165, 0.318, 0.015, 0.0165],
          [0.012, 0.336, 0.0105, 0.012],
          [0, 0.35, 0.005, 0.0065],
          [-0.012, 0.351, 0, 0],
        ],
        ({ z }) =>
          cere
            .clone()
            .lerp(horn, smoothstep(z, 0.313, 0.318))
            .lerp(beak, smoothstep(z, 0.32, 0.335)),
        undefined,
        8,
      ),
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

function flatShape(sheets: Sheet[], mirrored: boolean): BufferGeometry {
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

const PER_ROW = 4;
const PER_POINT = 4;

function compiled(sheets: Sheet[]) {
  const places = sheets.flatMap(({ rows }) => rows);
  const rowOf: number[] = [];
  const locals: number[] = [];
  let first = 0;
  for (const { down, across, rows, at } of sheets) {
    for (let i = 0; i <= down; i++) {
      for (let j = 0; j <= across; j++) {
        rowOf.push((first + (rows.length > 1 ? i : 0)) * PER_ROW);
        locals.push(...at(i / down, (j / across) * 2 - 1));
      }
    }
    first += rows.length;
  }
  const placed = new Float64Array(places.length * PER_ROW);
  return {
    count: rowOf.length,
    rowOf: new Uint16Array(rowOf),
    locals: new Float64Array(locals),
    placed,
    place() {
      for (let i = 0; i < places.length; i++) places[i]!(placed, i * PER_ROW);
    },
  };
}

function writeNormals(
  position: Float32Array,
  normal: Float32Array,
  index: ArrayLike<number>,
  from: number,
  to: number,
) {
  for (let i = from; i < to; i += 3) {
    const a = index[i]! * 3;
    const b = index[i + 1]! * 3;
    const c = index[i + 2]! * 3;
    const bx = position[b]!;
    const by = position[b + 1]!;
    const bz = position[b + 2]!;
    const ux = position[c]! - bx;
    const uy = position[c + 1]! - by;
    const uz = position[c + 2]! - bz;
    const vx = position[a]! - bx;
    const vy = position[a + 1]! - by;
    const vz = position[a + 2]! - bz;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) {
      const at = index[i + k]! * 3;
      normal[at] = normal[at]! + nx;
      normal[at + 1] = normal[at + 1]! + ny;
      normal[at + 2] = normal[at + 2]! + nz;
    }
  }
}

function evenOut(normal: Float32Array) {
  for (let i = 0; i < normal.length; i += 3) {
    const x = normal[i]!;
    const y = normal[i + 1]!;
    const z = normal[i + 2]!;
    const size = Math.sqrt(x * x + y * y + z * z) || 1;
    normal[i] = x / size;
    normal[i + 1] = y / size;
    normal[i + 2] = z / size;
  }
}

export function createEagleShape() {
  const wing: Wing = { plan: { ...GLIDE }, joints: new Float64Array(8) };
  const tailNow = { opened: 0 };
  const wingParts = wingSheets(wing);
  const tailParts = tailSheets(tailNow);
  const wings = compiled(wingParts);
  const tail = compiled(tailParts);
  const right = flatShape(wingParts, false);
  const body = bodyShape();
  const leg = plain(legShape());
  const inWing = right.index!.count;
  const shape = mergeGeometries([
    right,
    flatShape(wingParts, true),
    flatShape(tailParts, true),
    body,
    leg,
    leg.clone(),
  ]);
  const positions = shape.getAttribute('position') as BufferAttribute;
  const normals = shape.getAttribute('normal') as BufferAttribute;
  positions.setUsage(DynamicDrawUsage);
  normals.setUsage(DynamicDrawUsage);
  const position = positions.array as Float32Array;
  const normal = normals.array as Float32Array;
  const index = shape.index!.array;
  const stillBody = body.getAttribute('position').array;
  const stillLeg = leg.getAttribute('position').array;
  const bends = Float64Array.from({ length: stillBody.length / 3 }, (_, k) =>
    smoothstep(stillBody[k * 3 + 2]!, NECK.from, NECK.to),
  );
  const across = new Float64Array(BEND_STEPS + 1);
  const above = new Float64Array(BEND_STEPS + 1);

  function bendWings({ raised, hand, twist, curl }: EaglePose) {
    const size = BEND_REACH / BEND_STEPS;
    const wrist = wing.joints[4]!;
    for (let i = 0; i < BEND_STEPS; i++) {
      const x = (i + 0.5) * size;
      const slope = degToRad(
        raised * smoothstep(x, 0.03, 0.14) + hand * smoothstep(x, wrist - 0.1, wrist + 0.12),
      );
      across[i + 1] = across[i]! + Math.cos(slope) * size;
      above[i + 1] = above[i]! + Math.sin(slope) * size;
    }
    const { count, rowOf, locals, placed } = wings;
    for (let k = 0; k < count; k++) {
      const row = rowOf[k]!;
      const local = k * PER_POINT;
      const reach = locals[local]!;
      const aside = locals[local + 1]!;
      const height = locals[local + 2]! + locals[local + 3]! * curl;
      const x = placed[row]! + placed[row + 2]! * reach - placed[row + 3]! * aside;
      const z = placed[row + 1]! + placed[row + 3]! * reach + placed[row + 2]! * aside;
      const turned = degToRad(twist) * smoothstep(x, 0.05, 0.4);
      const turnedCos = Math.cos(turned);
      const turnedSin = Math.sin(turned);
      const behind = z - SHOULDER[1];
      const up = height * turnedCos + behind * turnedSin;
      const i = Math.min(Math.max(Math.floor(x / size), 0), BEND_STEPS - 1);
      const past = x - i * size;
      const cos = (across[i + 1]! - across[i]!) / size;
      const sin = (above[i + 1]! - above[i]!) / size;
      const to = k * 3;
      const other = to + count * 3;
      position[to] = across[i]! + past * cos - up * sin;
      position[to + 1] = above[i]! + past * sin + up * cos;
      position[to + 2] = SHOULDER[1] + behind * turnedCos - height * turnedSin;
      position[other] = -position[to]!;
      position[other + 1] = position[to + 1]!;
      position[other + 2] = position[to + 2]!;
    }
  }

  function spreadTail({ tailDown }: EaglePose, from: number) {
    const cos = Math.cos(degToRad(tailDown));
    const sin = Math.sin(degToRad(tailDown));
    const { count, rowOf, locals, placed } = tail;
    for (let k = 0; k < count; k++) {
      const row = rowOf[k]!;
      const reach = locals[k * PER_POINT]!;
      const aside = locals[k * PER_POINT + 1]!;
      const height = locals[k * PER_POINT + 2]!;
      const x = placed[row]! + placed[row + 2]! * reach - placed[row + 3]! * aside;
      const z = placed[row + 1]! + placed[row + 3]! * reach + placed[row + 2]! * aside;
      const to = from + k * 3;
      position[to] = x;
      position[to + 1] = height * cos + (z - TAIL.foot) * sin;
      position[to + 2] = TAIL.foot + (z - TAIL.foot) * cos - height * sin;
    }
  }

  function turnHead({ tilt, gaze }: EaglePose, from: number) {
    position.set(stillBody, from);
    for (let k = 0; k < bends.length; k++) {
      const share = bends[k]!;
      if (share === 0) continue;
      const x = stillBody[k * 3]!;
      const y = stillBody[k * 3 + 1]!;
      const z = stillBody[k * 3 + 2]! - NECK.pivot;
      const nod = degToRad(tilt * 0.75) * share;
      const turn = degToRad(gaze) * share;
      const ahead = z * Math.cos(nod) + y * Math.sin(nod);
      const to = from + k * 3;
      position[to] = x * Math.cos(turn) + ahead * Math.sin(turn);
      position[to + 1] = y * Math.cos(nod) - z * Math.sin(nod);
      position[to + 2] = NECK.pivot + ahead * Math.cos(turn) - x * Math.sin(turn);
    }
  }

  function swingLeg({ feet }: EaglePose, side: number, from: number) {
    const swing = degToRad(lerp(LEG.tucked, LEG.forward, feet));
    const size = lerp(0.6, 1.25, smoothstep(feet, 0, 0.4));
    const cos = Math.cos(swing) * size;
    const sin = Math.sin(swing) * size;
    for (let k = 0; k < stillLeg.length; k += 3) {
      const y = stillLeg[k + 1]!;
      const z = stillLeg[k + 2]!;
      position[from + k] = side * (HIP.x * size - y * 0.36 * feet) + stillLeg[k]! * size;
      position[from + k + 1] = HIP.y * size + y * cos - z * sin;
      position[from + k + 2] = HIP.z + HIP.ahead * feet + y * sin + z * cos;
    }
  }

  const tailFrom = wings.count * 6;
  const bodyFrom = tailFrom + tail.count * 3;
  const legsFrom = bodyFrom + stillBody.length;

  const ridge = Array.from(
    { length: MANTLE.rows + 1 },
    (_, i) => (wings.count - (i + 1) * (MANTLE.across + 1)) * 3,
  );

  function pose(now: EaglePose) {
    foldWing(wing, now.drawn);
    tailNow.opened = now.tail;
    wings.place();
    tail.place();
    bendWings(now);
    spreadTail(now, tailFrom);
    turnHead(now, bodyFrom);
    swingLeg(now, 1, legsFrom);
    swingLeg(now, -1, legsFrom + stillLeg.length);

    normal.fill(0);
    writeNormals(position, normal, index, 0, inWing);
    writeNormals(position, normal, index, inWing * 2, index.length);
    evenOut(normal);
    const half = wings.count * 3;
    for (let k = 0; k < half; k += 3) {
      normal[half + k] = -normal[k]!;
      normal[half + k + 1] = normal[k + 1]!;
      normal[half + k + 2] = normal[k + 2]!;
    }
    for (const k of ridge) {
      const [up, ahead] = [normal[k + 1]!, normal[k + 2]!];
      const size = Math.hypot(up, ahead) || 1;
      for (const at of [k, half + k]) {
        normal[at] = 0;
        normal[at + 1] = up / size;
        normal[at + 2] = ahead / size;
      }
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }

  pose(GLIDING);
  return { shape, pose };
}

export function eagleMaterial() {
  const map = plumage();
  return new MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.8,
    roughness: 1,
    emissive: 0x1a130d,
    side: DoubleSide,
  });
}
