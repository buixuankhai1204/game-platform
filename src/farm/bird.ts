import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crossingPlace } from '../logic/hens/crossings';
import { ball, loft } from './hen-model';
import { createSpot } from './spots';
import type { SurprisePart } from './surprises';

interface Feather {
  foot: [x: number, y: number, z: number];
  turn: number;
  long: number;
  wide: number;
  base: Color;
  tip: Color;
  bars?: number;
}

interface WingBend {
  shoulder: number;
  wrist: number;
  sweep: number;
}

export interface BirdPose {
  raised: number;
  lowered: number;
  folded: number;
  roll: number;
}

const { clamp, degToRad, smoothstep } = MathUtils;

const COLOURS = {
  back: new Color(0x4d3220),
  coverts: new Color(0x634229),
  edge: new Color(0xb08c62),
  secondary: new Color(0x472d1c),
  primary: new Color(0x3b2618),
  dark: new Color(0x180f0a),
  tail: new Color(0x8c6844),
  head: new Color(0xd0ad78),
  beak: new Color(0xd9a93a),
};

const FEATHER_PARTS = 6;
const RIB = 0.12;
const DARK_BAR = 0.5;
const PRIMARIES = [
  { x: 0.4, z: 0.15, turn: 80, long: 0.27 },
  { x: 0.4, z: 0.12, turn: 94, long: 0.3 },
  { x: 0.39, z: 0.085, turn: 109, long: 0.29 },
  { x: 0.37, z: 0.05, turn: 125, long: 0.26 },
  { x: 0.35, z: 0.02, turn: 142, long: 0.23 },
];
const SECONDARIES = { count: 7, from: 0.06, to: 0.37 };
const COVERTS = { count: 7, behind: [0.055, 0] };
const TAIL = { count: 7, spread: 21 };

const SHOULDER = 0.05;
const WRIST = 0.33;
const GLIDE: WingBend = { shoulder: 7, wrist: 5, sweep: 0 };
const BENDS: WingBend[] = [
  { shoulder: 42, wrist: 8, sweep: 0 },
  { shoulder: -26, wrist: -20, sweep: 0 },
  { shoulder: 7, wrist: -6, sweep: 38 },
];

const BEATS = { first: 0.7, every: 2.4, count: 2, seconds: 0.42, easing: 0.12 };
const FOLDS = 0.6;
const ROLL = { most: degToRad(7), perSecond: 1.9 };

const SPOTS = [
  { wide: 1.5, long: 0.5 },
  { wide: 0.42, long: 1.05 },
];

function feather({ foot, turn, long, wide, base, tip, bars = 0 }: Feather): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new Color();
  const [ahead, aside] = [Math.cos(degToRad(turn)), Math.sin(degToRad(turn))];
  const corner = (step: number, side: number) => {
    const along = step / FEATHER_PARTS;
    const across = ((side * wide) / 2) * Math.min(0.45 + along * 2, Math.sqrt(1 - along ** 4));
    positions.push(
      foot[0] + aside * along * long + ahead * across,
      foot[1] + wide * RIB * (1 - Math.abs(side) - along),
      foot[2] + ahead * along * long - aside * across,
    );
    const bar = Math.floor(along * bars * 2) % 2 === 1 ? DARK_BAR : 0;
    color.lerpColors(base, tip, Math.max(bar, smoothstep(along, 0.45, 0.95)));
    colors.push(...color.toArray());
  };
  const face = (...corners: (readonly [step: number, side: number])[]) => {
    for (const [step, side] of [...corners, ...[...corners].reverse()]) corner(step, side);
  };
  for (const side of [-1, 1]) {
    for (let step = 0; step < FEATHER_PARTS; step++) {
      face([step, 0], [step, side], [step + 1, 0]);
      face([step + 1, 0], [step, side], [step + 1, side]);
    }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 3));
}

const leadingEdge = (x: number) => 0.13 + 0.07 * Math.sin(Math.min(x / WRIST, 1.2) * (Math.PI / 2));

function wingFeathers(): BufferGeometry {
  const { back, coverts, edge, secondary, primary, dark } = COLOURS;
  const { count, from, to } = SECONDARIES;
  const spread = (i: number) => from + ((to - from) * i) / (count - 1);
  return mergeGeometries([
    ...PRIMARIES.map(({ x, z, turn, long }, i) =>
      feather({ foot: [x, -0.002 * i, z], turn, long, wide: 0.066, base: primary, tip: dark }),
    ),
    ...Array.from({ length: count }, (_, i) =>
      feather({
        foot: [spread(i), 0.004 - 0.001 * i, leadingEdge(spread(i)) - 0.1],
        turn: 180 - 24 * (i / (count - 1)) ** 2,
        long: 0.27,
        wide: 0.078,
        base: secondary,
        tip: dark,
        bars: 2,
      }),
    ),
    ...COVERTS.behind.flatMap((behind, row) =>
      Array.from({ length: COVERTS.count }, (_, i) =>
        feather({
          foot: [spread(i) + 0.02 * row, 0.012 + 0.008 * row, leadingEdge(spread(i)) - behind],
          turn: 180 - 35 * (i / (COVERTS.count - 1)) ** 2,
          long: 0.12,
          wide: 0.07,
          base: row === 0 ? back : coverts,
          tip: edge,
        }),
      ),
    ),
    feather({ foot: [0, 0.03, 0.12], turn: 82, long: 0.5, wide: 0.07, base: back, tip: coverts }),
  ]);
}

function bent(flat: BufferGeometry, side: number, by: WingBend): BufferGeometry {
  const shape = flat.clone();
  const position = shape.getAttribute('position');
  const [shoulder, wrist, sweep] = [by.shoulder, by.shoulder + by.wrist, by.sweep].map(degToRad);
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const hand = Math.max(at.x - WRIST, 0);
    const arm = clamp(at.x - SHOULDER, 0, WRIST - SHOULDER);
    const swept = hand * Math.cos(sweep!);
    const x = Math.min(at.x, SHOULDER) + arm * Math.cos(shoulder!) + swept * Math.cos(wrist!);
    const y = at.y + arm * Math.sin(shoulder!) + swept * Math.sin(wrist!);
    position.setXYZ(i, side * x, y, at.z - hand * Math.sin(sweep!));
  }
  shape.computeVertexNormals();
  return shape;
}

function body(): BufferGeometry[] {
  const { back, coverts, dark, tail, head, beak } = COLOURS;
  const feathered = (at: Vector3) =>
    new Color().lerpColors(back, at.z > 0 ? head : coverts, smoothstep(Math.abs(at.z), 0.13, 0.2));
  const solid = [
    loft(
      [
        [0, -0.24, 0.02, 0.012],
        [0, -0.16, 0.05, 0.035],
        [0, 0, 0.08, 0.065],
        [0, 0.11, 0.09, 0.07],
        [0.01, 0.19, 0.064, 0.055],
        [0.015, 0.24, 0.062, 0.052],
        [0.01, 0.29, 0.034, 0.034],
        [0.005, 0.31, 0.004, 0.004],
      ],
      feathered,
    ),
    ball([0, 0.004, 0.308], [0.016, 0.018, 0.034], beak),
    ...[-1, 1].map((side) => ball([side * 0.046, 0.035, 0.262], [0.009, 0.009, 0.012], dark)),
  ].map((part) => {
    part.deleteAttribute('uv');
    return part.toNonIndexed();
  });
  const fan = Array.from({ length: TAIL.count }, (_, i) => {
    const aside = (i / (TAIL.count - 1)) * 2 - 1;
    const base = tail;
    const foot: Feather['foot'] = [0.02 * aside, 0.002 - 0.006 * Math.abs(aside), -0.18];
    const turn = 180 - TAIL.spread * aside;
    return feather({ foot, turn, long: 0.3, wide: 0.075, base, tip: dark, bars: 3 });
  });
  for (const part of fan) part.computeVertexNormals();
  return [...solid, ...fan];
}

function birdShape() {
  const flat = wingFeathers();
  const still = body();
  const posed = (by: WingBend) =>
    mergeGeometries([bent(flat, -1, by), bent(flat, 1, by), ...still]);
  const shape = posed(GLIDE);
  const bends = BENDS.map(posed);
  const inWings = 2 * flat.getAttribute('position').count * 3;
  const moving = (['position', 'normal'] as const).map((name) => {
    const attribute = shape.getAttribute(name) as BufferAttribute;
    attribute.setUsage(DynamicDrawUsage);
    const glide = attribute.array.slice(0, inWings);
    const moves = bends.map((by) => {
      const { array } = by.getAttribute(name);
      return glide.map((value, i) => array[i]! - value);
    });
    return { attribute, glide, moves };
  });
  const drawn = [0, 0, 0];
  return {
    shape,
    pose(...shares: [raised: number, lowered: number, folded: number]) {
      if (shares.every((share, i) => share === drawn[i])) return;
      shares.forEach((share, i) => (drawn[i] = share));
      const [raised, lowered, folded] = shares;
      for (const { attribute, glide, moves } of moving) {
        const { array } = attribute;
        const [up, down, fold] = moves;
        for (let i = 0; i < inWings; i++) {
          array[i] = glide[i]! + raised * up![i]! + lowered * down![i]! + folded * fold![i]!;
        }
        attribute.needsUpdate = true;
      }
    },
  };
}

export function birdPose(seconds: number): BirdPose {
  const { first, every, count, seconds: beat, easing } = BEATS;
  const since = seconds < first ? Infinity : (seconds - first) % every;
  const left = count * beat - since;
  const force = left > 0 ? Math.min(smoothstep(since, 0, easing), smoothstep(left, 0, easing)) : 0;
  const turn = force > 0 ? (since / beat) * 2 * Math.PI : 0;
  const stroke = force * Math.sin(turn);
  return {
    raised: Math.max(stroke, 0),
    lowered: Math.max(-stroke, 0),
    folded: FOLDS * force * Math.max(Math.cos(turn), 0),
    roll: ROLL.most * Math.sin(seconds * ROLL.perSecond) * (1 - force),
  };
}

export function createBird(): SurprisePart {
  const { shape, pose } = birdShape();
  const flyer = new Mesh(
    shape,
    new MeshStandardMaterial({
      vertexColors: true,
      emissive: 0x17130f,
      roughness: 0.85,
    }),
  );
  flyer.castShadow = true;
  const below = SPOTS.map(({ wide, long }) => {
    const spot = createSpot(wide);
    spot.scale.z = long;
    return { spot, rise: spot.position.y };
  });
  const object = new Group();
  object.add(flyer, ...below.map(({ spot }) => spot));
  object.visible = false;

  return {
    object,
    show(surprise, picture) {
      object.visible = surprise?.kind === 'bird';
      if (!surprise || !object.visible) return;
      const { raised, lowered, folded, roll } = birdPose(surprise.seconds);
      pose(raised, lowered, folded);
      flyer.rotation.z = roll;
      object.position.copy(crossingPlace(surprise));
      object.rotation.y = surprise.way;
      for (const { spot, rise } of below) {
        spot.visible = picture === 'lighter';
        spot.position.y = rise - object.position.y;
      }
    },
  };
}
