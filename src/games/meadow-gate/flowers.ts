import { Math as PhaserMath, type Scene } from 'phaser';
import type { Kind } from '../../logic/meadow-gate/meadow';
import { bake, onCanvas, oval, PALE_GRASS, type Brush, type Corner } from './brush';

const TEXTURE = 128;
const MIDDLE = TEXTURE / 2;
const RADIUS = MIDDLE - 7;
const RIM = 12;
const VEIN = 4;

interface Flower {
  readonly colour: number;
  readonly rim: number;
  readonly petals: readonly (readonly Corner[])[];
  readonly heart: (brush: Brush) => void;
}

const around = (count: number, petal: (angle: number) => readonly Corner[]) =>
  Array.from({ length: count }, (_, nth) =>
    petal((nth / count) * PhaserMath.TAU - PhaserMath.PI_OVER_2),
  );

const onRay = (angle: number, far: number): Corner => [
  Math.cos(angle) * far,
  Math.sin(angle) * far,
];

const ovalOnRay = (angle: number, far: number, along: number, across: number) =>
  oval(...onRay(angle, far), along, across, angle);

const dot = (brush: Brush, colour: number, size: number, [x, y]: Corner = [0, 0]) =>
  brush.fillStyle(colour).fillCircle(MIDDLE + x * RADIUS, MIDDLE + y * RADIUS, size * RADIUS);

const line = (brush: Brush, corners: readonly Corner[]) =>
  brush.strokePoints(onCanvas(corners, MIDDLE, RADIUS));

const FLORETS = 9;
const moved = (corners: readonly Corner[], [dx, dy]: Corner) =>
  corners.map(([x, y]): Corner => [x + dx, y + dy]);
const floretHead = (middle: Corner) =>
  moved(
    around(FLORETS, (angle) => [onRay(angle, 0.47), onRay(angle + Math.PI / FLORETS, 0.35)]).flat(),
    middle,
  );

const POINTED = PhaserMath.TAU / 10;
const RAGGED = PhaserMath.TAU / 8;

const FLOWERS: Record<Kind, Flower> = {
  0: {
    colour: 0xffffff,
    rim: 0x5c6b52,
    petals: around(12, (angle) => ovalOnRay(angle, 0.66, 0.34, 0.14)),
    heart: (brush) => dot(dot(brush, 0x8a5a00, 0.35), 0xffb81c, 0.28),
  },
  1: {
    colour: 0xe5322d,
    rim: 0x6b0f12,
    petals: around(4, (angle) => ovalOnRay(angle + PhaserMath.TAU / 8, 0.5, 0.5, 0.53)),
    heart: (brush) => dot(brush, 0x24090c, 0.27),
  },
  2: {
    colour: 0x7fccff,
    rim: 0x123f73,
    petals: [around(5, (angle) => [onRay(angle, 0.96), onRay(angle + POINTED, 0.46)]).flat()],
    heart: (brush) => {
      brush.lineStyle(6, 0x123f73);
      for (const ray of around(5, (angle) => [onRay(angle, 0.2), onRay(angle, 0.66)])) {
        line(brush, ray);
      }
      dot(brush, 0xffffff, 0.2);
    },
  },
  3: {
    colour: 0xff86be,
    rim: 0x8b1d5c,
    petals: [
      [
        [-0.82, -0.92],
        [-0.4, -0.3],
        [0, -1],
        [0.4, -0.3],
        [0.82, -0.92],
        [0.84, 0.2],
        [0.62, 0.68],
        [0.24, 0.94],
        [-0.24, 0.94],
        [-0.62, 0.68],
        [-0.84, 0.2],
      ],
    ],
    heart: (brush) => {
      brush.lineStyle(6, 0x8b1d5c);
      for (const side of [-1, 1]) {
        line(brush, [
          [side * 0.4, -0.3],
          [side * 0.36, 0.2],
          [side * 0.16, 0.62],
        ]);
      }
    },
  },
  4: {
    colour: 0x1a2690,
    rim: 0x070d38,
    petals: around(8, (angle) => [
      onRay(angle - 0.1, 0.2),
      onRay(angle - RAGGED * 0.36, 0.94),
      onRay(angle - RAGGED * 0.16, 0.76),
      onRay(angle, 0.98),
      onRay(angle + RAGGED * 0.16, 0.76),
      onRay(angle + RAGGED * 0.36, 0.94),
      onRay(angle + 0.1, 0.2),
    ]),
    heart: (brush) => dot(dot(brush, 0x070d38, 0.36), 0xc9b6ff, 0.24),
  },
  5: {
    colour: 0xb565d8,
    rim: 0x47155f,
    petals: around(3, (angle) => floretHead(onRay(angle, 0.5))),
    heart: (brush) => {
      brush.lineStyle(5, 0xffe3ff);
      for (const middle of around(3, (angle) => [onRay(angle, 0.5)]).flat()) {
        for (const floret of around(FLORETS, (angle) => [onRay(angle, 0.13), onRay(angle, 0.3)])) {
          line(brush, moved(floret, middle));
        }
      }
    },
  },
  6: {
    colour: 0xffe640,
    rim: 0x7a5200,
    petals: around(5, (angle) => ovalOnRay(angle, 0.58, 0.42, 0.4)),
    heart: (brush) => {
      dot(brush, 0xffe640, 0.5);
      brush.lineStyle(9, 0x9a5f00).strokeCircle(MIDDLE, MIDDLE, RADIUS * 0.38);
    },
  },
};

const ALL_FLOWERS = Object.entries(FLOWERS);

export function drawFlowers(scene: Scene) {
  for (const [kind, { colour, rim, petals, heart }] of ALL_FLOWERS) {
    const shapes = petals.map((petal) => onCanvas(petal, MIDDLE, RADIUS));
    const draw = (brush: Brush, inside: number) => {
      brush.lineStyle(RIM, rim);
      for (const shape of shapes) brush.strokePoints(shape, true, true);
      brush.fillStyle(inside);
      for (const shape of shapes) brush.fillPoints(shape, true, true);
    };
    bake(scene, `flower-${kind}`, TEXTURE, TEXTURE, (brush) => {
      draw(brush, colour);
      brush.lineStyle(VEIN, rim, 0.7);
      for (const shape of shapes) brush.strokePoints(shape, true, true);
      heart(brush);
    });
    bake(scene, `outline-${kind}`, TEXTURE, TEXTURE, (brush) => draw(brush, PALE_GRASS));
  }
}
