import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { henPose } from '../logic/hens/gait';
import { MOST_HENS } from '../logic/hens/rules';

export type Ring = [y: number, z: number, wide: number, tall: number, x?: number];
type Paint = (point: Vector3) => Color;

export interface HenLook {
  x: number;
  z: number;
  heading: number;
  walked: number;
  effort: number;
  dip: number;
  sincePick?: number;
  alarm?: number;
}

export function paint(geometry: BufferGeometry, color: Color | Paint, uvs = false) {
  const at = geometry.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const point = new Vector3();
  for (let i = 0; i < at.count; i++) {
    point.fromBufferAttribute(at, i);
    (color instanceof Color ? color : color(point)).toArray(colors, i * 3);
  }
  if (!uvs) geometry.getAttribute('uv').array.fill(0);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
}

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

const BETWEEN_RINGS = 3;

export function loft(rings: Ring[], color: Color | Paint, tile?: [number, number], around = 16) {
  const value = (i: number, k: number) =>
    rings[Math.max(0, Math.min(i, rings.length - 1))]![k] ?? 0;
  const spine: number[][] = [];
  const steps = (rings.length - 1) * BETWEEN_RINGS;
  for (let s = 0; s <= steps; s++) {
    const i = Math.min(Math.floor(s / BETWEEN_RINGS), rings.length - 2);
    spine.push(
      [0, 1, 2, 3, 4].map((k) =>
        curve(
          value(i - 1, k),
          value(i, k),
          value(i + 1, k),
          value(i + 2, k),
          s / BETWEEN_RINGS - i,
        ),
      ),
    );
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let length = 0;
  spine.forEach(([y = 0, z = 0, wide = 0, tall = 0, x = 0], i) => {
    const [before, after] = [spine[Math.max(i - 1, 0)]!, spine[Math.min(i + 1, steps)]!];
    const [dy, dz] = [after[0]! - before[0]!, after[1]! - before[1]!];
    const size = Math.hypot(dy, dz) || 1;
    if (i > 0) length += Math.hypot(y - spine[i - 1]![0]!, z - spine[i - 1]![1]!);
    for (let j = 0; j <= around; j++) {
      const angle = (j / around) * Math.PI * 2;
      const up = Math.sin(angle) * Math.max(tall, 0);
      positions.push(
        x + Math.cos(angle) * Math.max(wide, 0),
        y + (up * dz) / size,
        z - (up * dy) / size,
      );
      uvs.push((j / around) * (tile?.[0] ?? 0), length * (tile?.[1] ?? 0));
      if (i < steps && j < around) {
        const a = i * (around + 1) + j;
        const b = a + around + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });
  const geometry = new BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute('normal');
  const seam = new Vector3();
  for (let i = 0; i <= steps; i++) {
    const [first, last] = [i * (around + 1), i * (around + 1) + around];
    seam.fromBufferAttribute(normal, first).add(new Vector3().fromBufferAttribute(normal, last));
    seam.normalize();
    normal.setXYZ(first, seam.x, seam.y, seam.z);
    normal.setXYZ(last, seam.x, seam.y, seam.z);
  }
  return paint(geometry, color, true);
}

export function ball(
  [x, y, z]: [number, number, number],
  [wide, tall, long]: [number, number, number],
  color: Color | Paint,
) {
  const largest = Math.max(wide, tall, long);
  const [around, down] = largest < 0.02 ? [6, 4] : largest < 0.06 ? [10, 6] : [16, 10];
  return paint(
    new SphereGeometry(1, around, down).scale(wide, tall, long).translate(x, y, z),
    color,
  );
}

export function pattern(size: number, texel: (u: number, v: number) => number[]) {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) data.set(texel(x / size, y / size), (y * size + x) * 4);
  }
  for (const corner of [0, size - 1, size * (size - 1), size * size - 1]) {
    data.fill(255, corner * 4, corner * 4 + 4);
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const grain = (u: number, v: number) => {
  const value = Math.sin(u * 127.1 + v * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

function feather(u: number, v: number) {
  const scale = (row: number) => {
    const across = u * 6 + (row & 1) / 2;
    const x = (across - Math.floor(across) - 0.5) * 2;
    return { x, y: v * 8 - row - 0.9 * (1 - x * x) };
  };
  const row = Math.floor(v * 8);
  const own = scale(row);
  const { x, y } = own.y >= 0 ? own : scale(row - 1);
  const barb = 0.05 * Math.sin((Math.abs(x) * 9 + y * 14) * 2);
  const tone = 0.72 + 0.28 * Math.min(y, 1) + barb + (Math.abs(x) < 0.08 ? 0.12 : 0);
  const shade = Math.min(255, 255 * (tone + 0.08 * (grain(u, v) - 0.5)));
  return [shade, shade, shade];
}

const BROWN = new Color(0xcc7a38);
const GOLD = new Color(0xf8d8a4);
const RUSSET = new Color(0x82320f);
const DARK = new Color(0x17100e);
const RED = new Color(0xc4161c);
const YELLOW = new Color(0xe3a61f);
const HORN = new Color(0xd9a441);
const NECK = new Color(0x7a2d10);

const blend = (from: Color, to: Color, start: number, end: number, value: number) =>
  from.clone().lerp(to, Math.min(Math.max((value - start) / (end - start), 0), 1));

const coat: Paint = ({ x, y, z }) =>
  blend(
    blend(BROWN, GOLD, -0.08, 0.14, z - (y - 0.36) * 0.9),
    RUSSET,
    0.4,
    0.52,
    y + Math.abs(x) * 0.3 - z * 0.2,
  );

const hackles: Paint = ({ y }) => blend(RUSSET, NECK, 0.42, 0.52, y);

function tailFeather(side: number, rise: number, reach: number) {
  return loft(
    [
      [0.38, -0.14, 0.02, 0.03, side * 0.02],
      [0.42 + rise * 0.4, -0.24, 0.016, 0.05, side * 0.045],
      [0.42 + rise, -0.24 - reach * 0.7, 0.01, 0.045, side * 0.07],
      [0.4 + rise, -0.24 - reach, 0, 0, side * 0.08],
    ],
    ({ z }) => blend(DARK, RUSSET, -0.3, -0.18, z),
    [2, 8],
    8,
  );
}

const SHOULDER = new Vector3(0.14, 0.45, 0.1);

function wing(side: number) {
  const layer = (out: number, drop: number, reach: number) =>
    loft(
      [
        [0.4 - drop, 0.13, 0, 0, side * 0.125],
        [0.38 - drop, 0.06, 0.03, 0.085, side * (0.158 + out)],
        [0.37 - drop, -0.08, 0.025, 0.07, side * (0.163 + out)],
        [0.41 - drop, -reach, 0, 0, side * (0.1 + out)],
      ],
      ({ z }) => blend(DARK, RUSSET, -reach, -0.09, z),
      [3, 9],
      10,
    );
  return mergeGeometries([layer(0, 0, 0.23), layer(0.014, 0.035, 0.19)]).translate(
    -side * SHOULDER.x,
    -SHOULDER.y,
    -SHOULDER.z,
  );
}

const bodyShape = () =>
  mergeGeometries([
    loft(
      [
        [0.43, -0.26, 0, 0],
        [0.41, -0.22, 0.07, 0.07],
        [0.37, -0.12, 0.162, 0.128],
        [0.35, 0.02, 0.19, 0.152],
        [0.36, 0.13, 0.162, 0.142],
        [0.39, 0.21, 0.1, 0.097],
        [0.41, 0.245, 0, 0],
      ],
      coat,
      [4, 3.6],
      20,
    ),
    ...[-1, 0, 1].flatMap((side) => [
      tailFeather(side, 0.2 - Math.abs(side) * 0.05, 0.13),
      tailFeather(side * 0.6, 0.12, 0.16),
    ]),
  ]);

const PIVOT = new Vector3(0, 0.42, 0.14);

function neckShape() {
  const eye = (side: number) => [
    ball([side * 0.052, 0.665, 0.29], [0.012, 0.018, 0.018], new Color(0xf29a1a)),
    ball([side * 0.061, 0.666, 0.292], [0.006, 0.009, 0.009], new Color(0x0b0503)),
  ];
  const comb = [
    [0.724, 0.332, 0.03],
    [0.744, 0.298, 0.04],
    [0.74, 0.26, 0.035],
    [0.715, 0.235, 0.022],
  ].map(([y = 0, z = 0, size = 0]) => ball([0, y, z], [0.012, size, size * 0.75], RED));
  return mergeGeometries([
    loft(
      [
        [0.35, 0.07, 0, 0],
        [0.405, 0.115, 0.11, 0.102],
        [0.505, 0.2, 0.068, 0.073],
        [0.61, 0.25, 0.05, 0.052],
        [0.665, 0.275, 0.063, 0.062],
        [0.675, 0.325, 0.045, 0.048],
        [0.665, 0.355, 0, 0],
      ],
      hackles,
      [4, 5],
    ),
    paint(new ConeGeometry(0.026, 0.075, 8).rotateX(1.75).translate(0, 0.655, 0.377), HORN),
    ...comb,
    ...[-1, 1].flatMap((side) => [
      ball([side * 0.022, 0.605, 0.325], [0.016, 0.04, 0.022], RED),
      ball([side * 0.048, 0.655, 0.303], [0.014, 0.027, 0.033], RED),
      ...eye(side),
    ]),
  ]).translate(-PIVOT.x, -PIVOT.y, -PIVOT.z);
}

const HIP = new Vector3(0.085, 0.25, 0);

const legShape = () =>
  mergeGeometries([
    loft(
      [
        [0.08, 0, 0, 0],
        [0.04, 0.005, 0.055, 0.065],
        [-0.05, -0.012, 0.033, 0.038],
        [-0.11, -0.022, 0, 0],
      ],
      BROWN,
      [3, 9],
      8,
    ),
    loft(
      [
        [-0.07, -0.02, 0.018, 0.018],
        [-0.16, -0.012, 0.014, 0.015],
        [-0.25, 0, 0.017, 0.017],
      ],
      YELLOW,
      undefined,
      6,
    ),
  ]);

const footShape = () =>
  mergeGeometries(
    [0, 0.55, -0.55, Math.PI].map((turn) => {
      const long = turn === Math.PI ? 0.045 : 0.09;
      return loft(
        [
          [0.018, 0, 0.016, 0.016],
          [0.014, long * 0.6, 0.012, 0.011],
          [0.003, long, 0, 0],
        ],
        YELLOW,
        undefined,
        5,
      ).rotateY(turn);
    }),
  );

export function createHenFlock() {
  const plumage = pattern(128, feather);
  const material = new MeshStandardMaterial({
    vertexColors: true,
    map: plumage,
    bumpMap: plumage,
    bumpScale: 0.6,
    roughness: 0.9,
  });
  const part = (shape: BufferGeometry, each: number) => {
    const mesh = new InstancedMesh(shape, material, MOST_HENS * each);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  };
  const bodies = part(bodyShape(), 1);
  const necks = part(neckShape(), 1);
  const legs = part(legShape(), 2);
  const feet = part(footShape(), 2);
  const wings = [1, -1].map((side) => ({ side, mesh: part(wing(side), 1) }));
  const meshes = [bodies, necks, legs, feet, ...wings.map(({ mesh }) => mesh)];
  const root = new Matrix4();
  const body = new Matrix4();
  const limb = new Matrix4();
  const step = new Matrix4();
  const move = (to: Matrix4, x: number, y: number, z: number) =>
    to.multiply(step.makeTranslation(x, y, z));
  const pitch = (to: Matrix4, angle: number) => to.multiply(step.makeRotationX(angle));
  const spread = (to: Matrix4, back: number, out: number) =>
    to.multiply(step.makeRotationY(-back)).multiply(step.makeRotationZ(out));
  const stretch = (to: Matrix4, y: number, z: number) => to.multiply(step.makeScale(1, y, z));

  return {
    object: new Group().add(...meshes),
    show(hens: readonly HenLook[]) {
      hens.forEach(({ x, z, heading, walked, effort, dip, sincePick, alarm }, i) => {
        const pose = henPose(walked, effort, dip, sincePick, alarm);
        root.makeRotationY(heading).setPosition(x, pose.hop, z);
        move(body.copy(root), 0, HIP.y + pose.bob, 0);
        move(pitch(body, pose.tilt), 0, -HIP.y, 0);
        bodies.setMatrixAt(i, body);
        for (const { side, mesh } of wings) {
          move(limb.copy(body), side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
          mesh.setMatrixAt(i, spread(limb, side * pose.wings.back, side * pose.wings.out));
        }
        move(limb.copy(body), PIVOT.x, PIVOT.y, PIVOT.z + pose.thrust);
        necks.setMatrixAt(i, stretch(pitch(limb, pose.neck), pose.stretch, pose.stretch));
        pose.feet.forEach(({ forward, lift }, side) => {
          const out = side === 0 ? HIP.x : -HIP.x;
          const drop = HIP.y + pose.bob - lift;
          move(limb.copy(root), out, HIP.y + pose.bob, 0);
          pitch(limb, -Math.atan2(forward, drop));
          legs.setMatrixAt(i * 2 + side, stretch(limb, Math.hypot(forward, drop) / HIP.y, 1));
          move(limb.copy(root), out, lift, forward);
          feet.setMatrixAt(i * 2 + side, pitch(limb, lift * 8));
        });
      });
      meshes.forEach((mesh) => {
        mesh.count = hens.length * (mesh === legs || mesh === feet ? 2 : 1);
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}
