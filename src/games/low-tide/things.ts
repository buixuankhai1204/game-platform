import type { GameObjects, Scene } from 'phaser';
import type { Kind, Point } from '../../logic/low-tide/beach';

export type Brush = GameObjects.Graphics;
export type Lying = 'free' | 'covered' | 'wished';

interface Shades {
  dark: number;
  light: number;
}

interface Look {
  colour: number;
  outline: Point[];
  decorate(brush: Brush, shades: Shades): void;
}

export const RIM = 6;
const TEXTURE_WIDTH = 152;
const SHADOW = { x: 4, y: 8, colour: 0x3a2a14, alpha: 0.35 };
const WHITE = 0xffffff;
const BLACK = 0x000000;
const GLOOM = 0x54493c;
const FULL_TURN = Math.PI * 2;

const along = (count: number, place: (part: number) => Point): Point[] =>
  Array.from({ length: count + 1 }, (_, step) => place(step / count));

const at = (part: number, width: number, height = width): Point => ({
  x: width * Math.cos(part * FULL_TURN),
  y: height * Math.sin(part * FULL_TURN),
});

const oval = (width: number, height = width) => along(48, (part) => at(part, width, height));

interface Corner extends Point {
  radius?: number;
}

export function rounded(corners: readonly Corner[], usual: number): Point[] {
  return along(72, (part) => {
    const out = at(part, 1);
    const reach = ({ x, y, radius = usual }: Corner) => x * out.x + y * out.y + radius;
    const corner = corners.reduce((best, next) => (reach(next) > reach(best) ? next : best));
    const { x, y, radius = usual } = corner;
    return { x: x + radius * out.x, y: y + radius * out.y };
  });
}

const turned = (points: Point[], turn: number): Point[] => {
  const { x: cos, y: sin } = at(turn, 1);
  return points.map(({ x, y }) => ({ x: x * cos - y * sin, y: x * sin + y * cos }));
};

const square = (half: number): Point[] => [
  { x: -half, y: -half },
  { x: half, y: -half },
  { x: half, y: half },
  { x: -half, y: half },
];

const SCALLOPS = 7;
const fanEdge = (part: number, width: number) => at(0.45 + part * 0.6, width);
const FAN_HINGE = [
  { x: 24, y: 45 },
  { x: 25, y: 56 },
  { x: -25, y: 56 },
  { x: -24, y: 45 },
];
const CONE_TURN = 0.09;
const whorl = (part: number) => at(0.08 - part * 2.4, 46 * Math.exp(-part * 2));

const LOOKS: Record<Kind, Look> = {
  0: {
    colour: 0xf47c5a,
    outline: [
      ...along(84, (part) => fanEdge(part, 55 + 6 * Math.abs(Math.sin(part * SCALLOPS * Math.PI)))),
      ...FAN_HINGE,
    ],
    decorate(brush, { dark, light }) {
      for (let rib = 0; rib < SCALLOPS; rib++) {
        brush.lineStyle(6, light);
        drawLine(brush, [{ x: 0, y: 44 }, fanEdge((rib + 0.5) / SCALLOPS, 48)]);
        brush.lineStyle(4, dark);
        if (rib > 0) drawLine(brush, [{ x: 0, y: 46 }, fanEdge(rib / SCALLOPS, 53)]);
      }
      brush.lineStyle(5, dark);
      drawLine(brush, [FAN_HINGE[0]!, FAN_HINGE[3]!]);
    },
  },
  1: {
    colour: 0x35ad72,
    outline: rounded([at(0.75, 31.9), at(1 / 12, 31.9), at(5 / 12, 31.9)], 30),
    decorate(brush, { light }) {
      brush.lineStyle(5, light, 0.8);
      drawShape(brush, rounded([at(0.75, 24), at(1 / 12, 24), at(5 / 12, 24)], 20), 'line');
      brush.lineStyle(9, WHITE, 0.75);
      drawLine(brush, [
        { x: -20, y: 8 },
        { x: -6, y: -18 },
      ]);
    },
  },
  2: {
    colour: 0xb67b46,
    outline: rounded(
      [
        { x: -36, y: -31 },
        { x: 36, y: -31 },
        { x: 30, y: 37 },
        { x: -30, y: 37 },
      ],
      14,
    ),
    decorate(brush, { dark, light }) {
      brush.fillStyle(light).fillEllipse(0, -28, 88, 27);
      brush.fillStyle(dark);
      for (let speck = 0; speck < 11; speck++) {
        const x = -34 + ((speck * 29) % 70);
        brush.fillEllipse(x, 2 + ((speck * 27) % 41), 5 + (speck % 3) * 4, 5);
      }
      brush.fillEllipse(-18, -29, 11, 4).fillEllipse(16, -24, 14, 4);
    },
  },
  3: {
    colour: 0xf3c02f,
    outline: oval(59),
    decorate(brush, { dark, light }) {
      brush.lineStyle(6, light);
      drawShape(brush, oval(48), 'line');
      brush.lineStyle(5, dark);
      drawShape(brush, oval(39), 'line');
      brush.fillStyle(dark).fillCircle(-15, 0, 9).fillCircle(15, 0, 9);
    },
  },
  4: {
    colour: 0xe08bbd,
    outline: along(72, (part) => at(0.08 + part, 46 + 15 * part)),
    decorate(brush, { dark, light }) {
      brush.lineStyle(12, light);
      drawLine(
        brush,
        along(40, (part) => at(0.1 + part * 0.96, 40 + 13 * part)),
      );
      brush.lineStyle(6, dark);
      drawLine(brush, along(90, whorl));
    },
  },
  5: {
    colour: 0x3b8fe0,
    outline: oval(61, 47),
    decorate(brush, { light }) {
      brush.lineStyle(5, light, 0.8);
      drawShape(brush, oval(48, 34), 'line');
      brush.lineStyle(9, WHITE, 0.75);
      drawLine(
        brush,
        along(12, (part) => at(0.56 + part * 0.14, 34, 21)),
      );
    },
  },
  6: {
    colour: 0x7f66d1,
    outline: rounded(square(37), 9),
    decorate(brush, { dark, light }) {
      brush.lineStyle(6, light);
      drawShape(brush, rounded(square(28), 7), 'line');
      brush.fillStyle(dark);
      for (const { x, y } of square(12)) brush.fillCircle(x, y, 7);
    },
  },
  7: {
    colour: 0xa33d47,
    outline: turned(
      rounded(
        [
          { x: -20, y: -25 },
          { x: 20, y: -25 },
          { x: 0, y: 49, radius: 12.5 },
        ],
        29,
      ),
      CONE_TURN,
    ),
    decorate(brush, { dark, light }) {
      const bands = [
        { y: -34, half: 36, bend: 6 },
        { y: -12, half: 34, bend: 8 },
        { y: 10, half: 24, bend: 8 },
        { y: 31, half: 14, bend: 6 },
      ];
      bands.forEach(({ y, half, bend }, band) => {
        const curve = along(12, (part) => ({
          x: half * (2 * part - 1),
          y: y + bend * Math.sin(part * Math.PI),
        }));
        brush.lineStyle(band === 0 ? 5 : 9, band === 0 ? dark : light);
        drawLine(brush, turned(curve, CONE_TURN));
      });
    },
  },
};

export const KINDS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export const outlineOf = (kind: Kind): readonly Point[] => LOOKS[kind].outline;
export const textureOf = (kind: Kind, lying: Lying) => `low-tide-${kind}-${lying}`;

const trace = (brush: Brush, points: readonly Point[]) => {
  brush.beginPath();
  points.forEach(({ x, y }, step) => (step === 0 ? brush.moveTo(x, y) : brush.lineTo(x, y)));
  return brush;
};

export function drawLine(brush: Brush, points: readonly Point[]) {
  trace(brush, points).strokePath();
}

export function drawShape(brush: Brush, points: readonly Point[], how: 'fill' | 'line') {
  trace(brush, points).closePath();
  if (how === 'fill') brush.fillPath();
  else brush.strokePath();
}

export function mix(colour: number, other: number, share: number): number {
  const part = (shift: number) => {
    const from = (colour >> shift) & 255;
    const to = (other >> shift) & 255;
    return Math.round(from + (to - from) * share) << shift;
  };
  return part(16) | part(8) | part(0);
}

export function drawThings(scene: Scene) {
  for (const kind of KINDS) {
    for (const lying of ['free', 'covered', 'wished'] as const) {
      const brush = scene.make.graphics({}, false);
      brush.translateCanvas(TEXTURE_WIDTH / 2, TEXTURE_WIDTH / 2);
      drawThing(brush, LOOKS[kind], lying);
      brush.generateTexture(textureOf(kind, lying), TEXTURE_WIDTH, TEXTURE_WIDTH);
      brush.destroy();
    }
  }
}

function drawThing(brush: Brush, { colour, outline, decorate }: Look, lying: Lying) {
  if (lying === 'free') {
    const shadow = outline.map(({ x, y }) => ({ x: x * 1.08 + SHADOW.x, y: y * 1.08 + SHADOW.y }));
    brush.fillStyle(SHADOW.colour, SHADOW.alpha);
    drawShape(brush, shadow, 'fill');
    brush.lineStyle(RIM * 2, WHITE);
    drawShape(brush, outline, 'line');
  }
  const base = lying === 'covered' ? mix(colour, GLOOM, 0.6) : colour;
  brush.fillStyle(base, lying === 'wished' ? 0.25 : 1);
  drawShape(brush, outline, 'fill');
  if (lying === 'wished') {
    brush.lineStyle(6, mix(colour, BLACK, 0.25));
    drawShape(brush, outline, 'line');
    decorate(brush, { dark: mix(colour, GLOOM, 0.35), light: mix(colour, WHITE, 0.7) });
    return;
  }
  const flatness = lying === 'covered' ? 0.4 : 1;
  decorate(brush, {
    dark: mix(base, BLACK, 0.45 * flatness),
    light: mix(base, WHITE, 0.5 * flatness),
  });
  if (lying === 'free') return;
  brush.lineStyle(4, mix(base, BLACK, 0.5));
  drawShape(brush, outline, 'line');
}
