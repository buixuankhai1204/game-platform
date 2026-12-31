import { Math as PhaserMath, type Scene } from 'phaser';
import { THING_WIDTH, type Point } from '../../logic/low-tide/beach';
import { drawLine, drawShape, mix, rounded, type Brush } from './things';

export const INK = 0x1d3144;
export const PAPER = 0xfffaec;
const JAR_SIZE = { width: 204, height: 200 };
const POCKET_SIZE = { width: 148, height: 148 };
export const EDGE_HEIGHT = 48;
export const WATERS = {
  wet: { colour: 0xb99763, rim: 0xb99763, above: 44 },
  shallow: { colour: 0x63b9bd, rim: 0xffffff, above: 0 },
  deep: { colour: 0x3a93a8, rim: 0x63b9bd, above: -150 },
};
const SAND = 0xf1ddb0;
const GLASS = 0x5b8f98;
const CLOTH = 0xf3e4c3;
const STITCH = 0xa66a3c;
const RED = 0xd4202f;
const TILE = 240;
const FULL_TURN = Math.PI * 2;

type Water = keyof typeof WATERS;

export const edgeTexture = (water: Water) => `low-tide-edge-${water}`;

export function drawScenery(scene: Scene) {
  const draw = (key: string, width: number, height: number, paint: (brush: Brush) => void) => {
    const brush = scene.make.graphics({}, false);
    paint(brush);
    brush.generateTexture(key, width, height);
    brush.destroy();
  };
  draw('low-tide-sand', TILE, TILE, drawSand);
  for (const water of ['wet', 'shallow', 'deep'] as const) {
    draw(edgeTexture(water), TILE, EDGE_HEIGHT, (brush) => drawEdge(brush, water));
  }
  draw('low-tide-jar', JAR_SIZE.width, JAR_SIZE.height, drawJar);
  draw('low-tide-pocket', POCKET_SIZE.width, POCKET_SIZE.height, drawPocket);
  const ringWidth = THING_WIDTH + 40;
  draw('low-tide-mark', ringWidth, ringWidth, (brush) => drawRing(brush, ringWidth / 2, INK));
  draw('low-tide-lost', ringWidth, ringWidth, (brush) => drawRing(brush, ringWidth / 2, RED));
}

function drawSand(brush: Brush) {
  const grains = new PhaserMath.RandomDataGenerator(['sand']);
  for (let grain = 0; grain < 60; grain++) {
    const x = grains.between(4, TILE - 4);
    const y = grains.between(4, TILE - 4);
    brush.fillStyle(grain % 3 === 0 ? PAPER : mix(SAND, STITCH, 0.4), 0.8);
    brush.fillCircle(x, y, grain % 13 === 0 ? 4 : 2);
  }
}

function drawEdge(brush: Brush, water: Water) {
  const { colour, rim } = WATERS[water];
  const edge = Array.from({ length: 41 }, (_, step) => ({
    x: (step / 40) * TILE,
    y: 22 + 10 * Math.sin((step / 40) * FULL_TURN) + 4 * Math.sin((step / 40) * 3 * FULL_TURN),
  }));
  brush.fillStyle(colour);
  drawShape(brush, [{ x: 0, y: EDGE_HEIGHT }, ...edge, { x: TILE, y: EDGE_HEIGHT }], 'fill');
  brush.lineStyle(8, rim);
  drawLine(brush, edge);
}

function drawJar(brush: Brush) {
  const { width, height } = JAR_SIZE;
  brush.fillStyle(PAPER, 0.7).fillRoundedRect(4, 14, width - 8, height - 18, 34);
  brush.lineStyle(6, GLASS).strokeRoundedRect(4, 14, width - 8, height - 18, 34);
  brush.fillStyle(GLASS).fillRoundedRect(28, 2, width - 56, 20, 8);
}

function drawPocket(brush: Brush) {
  const { width, height } = POCKET_SIZE;
  brush.translateCanvas(width / 2, height / 2);
  const corners = [
    { x: -60, y: -60 },
    { x: 60, y: -60 },
    { x: 60, y: 36 },
    { x: 0, y: 60 },
    { x: -60, y: 36 },
  ];
  brush.fillStyle(CLOTH);
  drawShape(brush, rounded(corners, 12), 'fill');
  brush.lineStyle(4, STITCH);
  drawShape(brush, rounded(corners, 12), 'line');
  corners.forEach((corner, side) => drawStitches(brush, corner, corners[(side + 1) % 5]!));
}

function drawStitches(brush: Brush, from: Point, to: Point) {
  const stitches = Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 16);
  const between = (part: number) => ({
    x: from.x + (to.x - from.x) * part,
    y: from.y + (to.y - from.y) * part,
  });
  for (let stitch = 0; stitch < stitches; stitch++) {
    drawLine(brush, [between((stitch + 0.2) / stitches), between((stitch + 0.8) / stitches)]);
  }
}

function drawRing(brush: Brush, middle: number, colour: number) {
  brush.lineStyle(18, 0xffffff).strokeCircle(middle, middle, THING_WIDTH / 2 + 5);
  brush.lineStyle(9, colour).strokeCircle(middle, middle, THING_WIDTH / 2 + 5);
}
