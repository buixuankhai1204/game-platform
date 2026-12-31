import type { GameObjects, Scene } from 'phaser';
import { ALL_KINDS, type Kind, type Point } from '../../logic/low-tide/beach';

export type Brush = GameObjects.Graphics;
export type Lying = 'free' | 'covered' | 'wished';

interface Shades {
  dark: number;
  light: number;
}

interface Look {
  colour: number;
  ink?: number;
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

const SPIRE_TIP = -60;
const SPIRE_END = 53.5;
const SEAMS = [SPIRE_TIP, -46, -29, -8, 16];
const LEAN = 0.11;
const spireHalf = (y: number) => 3 + (y - SPIRE_TIP) * 0.42;
const leaning = ({ x, y }: Point): Point => turned([{ x, y: y + x * 0.22 }], LEAN)[0]!;
const acrossSpire = (y: number) =>
  along(12, (part) =>
    leaning({
      x: spireHalf(y) * (2 * part - 1) * 0.94,
      y: y + spireHalf(y) * 0.2 * Math.sin(part * Math.PI),
    }),
  );
const bodyHalf = (part: number) =>
  (spireHalf(SEAMS.at(-1)!) * 0.92 + 9 * Math.sin(Math.min(1, part * 2.5) * (Math.PI / 2))) *
  Math.sqrt(1 - part ** 4);
const spireSide = (side: 1 | -1): Point[] => [
  ...SEAMS.slice(1).flatMap((seam, whorl) =>
    along(8, (part) => {
      const y = SEAMS[whorl]! + (seam - SEAMS[whorl]!) * part;
      return { x: side * spireHalf(y) * (0.92 + 0.16 * Math.sin(part * Math.PI)), y };
    }),
  ),
  ...along(16, (part) => {
    const y = SEAMS.at(-1)! + (SPIRE_END - SEAMS.at(-1)!) * part;
    return { x: side * bodyHalf(part), y };
  }),
];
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
    colour: 0xecc384,
    ink: 0x7a4322,
    outline: [...spireSide(1), ...spireSide(-1).reverse()].map(leaning),
    decorate(brush, { dark, light }) {
      SEAMS.slice(1).forEach((seam, whorl) => {
        const middle = (SEAMS[whorl]! + seam) / 2;
        brush.lineStyle(3 + whorl * 1.5, mix(dark, light, 0.5));
        drawLine(brush, acrossSpire(middle));
        brush.lineStyle(4, dark);
        drawLine(brush, acrossSpire(seam));
      });
      brush.lineStyle(9, mix(dark, light, 0.5));
      drawLine(brush, acrossSpire(27));
      const opening = turned(oval(12, 18), 0.06).map(({ x, y }) =>
        leaning({ x: x + 13, y: y + 32 }),
      );
      brush.fillStyle(dark);
      drawShape(brush, opening, 'fill');
      brush.lineStyle(5, light);
      drawShape(brush, opening, 'line');
    },
  },
};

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
  for (const kind of ALL_KINDS) {
    for (const lying of ['free', 'covered', 'wished'] as const) {
      const brush = scene.make.graphics({}, false);
      brush.translateCanvas(TEXTURE_WIDTH / 2, TEXTURE_WIDTH / 2);
      drawThing(brush, LOOKS[kind], lying);
      brush.generateTexture(textureOf(kind, lying), TEXTURE_WIDTH, TEXTURE_WIDTH);
      brush.destroy();
    }
  }
}

function drawThing(brush: Brush, { colour, ink, outline, decorate }: Look, lying: Lying) {
  const shade = (from: number, share: number) =>
    ink === undefined ? mix(from, BLACK, share) : mix(from, ink, Math.min(1, share * 2.5));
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
    brush.lineStyle(6, shade(colour, 0.25));
    drawShape(brush, outline, 'line');
    decorate(brush, { dark: shade(colour, 0.35), light: mix(colour, WHITE, 0.7) });
    return;
  }
  const flatness = lying === 'covered' ? 0.4 : 1;
  decorate(brush, {
    dark: shade(base, 0.45 * flatness),
    light: mix(base, WHITE, 0.5 * flatness),
  });
  if (lying === 'free') return;
  brush.lineStyle(4, mix(base, BLACK, 0.5));
  drawShape(brush, outline, 'line');
}
