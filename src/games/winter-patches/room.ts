import type { GameObjects, Scene } from 'phaser';
import { drawDashes, strokeAlong, type Box } from './cloth';

export const ROOM = 0x3a2115;
export const AROUND = { left: -1700, top: -460, width: 4150, height: 2260 };

const PLANK = { height: 148, colours: [0x46291a, 0x3f2417, 0x4b2d1c, 0x422618] };
const GAP = 0x1f100a;
const GRAIN_STEP = 52;
const GRAIN_STEPS = Math.ceil(AROUND.width / GRAIN_STEP) + 1;
const GRAIN = 0x2c180e;
const FIRELIGHT = 0xe8833a;
const FIRE = { x: -60, y: 1420, reach: 1500 };
const HEM = 0xe6d9ba;
const HEM_EDGE = 0x6f5a3e;
const HEM_WIDTH = 14;

export function drawTable(scene: Scene) {
  const pen = scene.add.graphics();
  const { left, top, width, height } = AROUND;
  for (let plank = 0; plank * PLANK.height < height; plank++) {
    const y = top + plank * PLANK.height;
    pen.fillStyle(PLANK.colours[plank % PLANK.colours.length]!);
    pen.fillRect(left, y, width, PLANK.height);
    pen.lineStyle(3, GRAIN, 0.55);
    for (let line = 1; line <= 4; line++) {
      const start = left + ((plank * 0.618 + line * 0.37) % 1) * 500;
      const grain = Array.from({ length: GRAIN_STEPS }, (_, step) => ({
        x: start + step * GRAIN_STEP,
        y: y + line * 29 + 7 * Math.sin(step * 0.45 + plank * 2 + line),
      }));
      strokeAlong(pen, grain);
    }
    pen.lineStyle(5, GAP).lineBetween(left, y, left + width, y);
  }
  pen.fillRadialGradient(FIRE.x, FIRE.y, 0, FIRE.reach, [
    { color: FIRELIGHT, alpha: 0.42 },
    { color: FIRELIGHT, alpha: 0 },
  ]);
  pen.fillRect(left, top, width, height);
}

export function drawHem(pen: GameObjects.Graphics, { left, right, top, bottom }: Box) {
  const rounded = (by: number, aside = 0) =>
    pen.fillRoundedRect(
      left - by,
      top - by + aside,
      right - left + 2 * by,
      bottom - top + 2 * by,
      8,
    );
  pen.fillStyle(0x000000, 0.35);
  rounded(HEM_WIDTH, 8);
  pen.fillStyle(HEM_EDGE);
  rounded(HEM_WIDTH);
  pen.fillStyle(HEM);
  rounded(HEM_WIDTH - 3);
  drawStitches(pen, { left, right, top, bottom }, -HEM_WIDTH / 2, HEM_EDGE);
}

export function drawPlate(scene: Scene, box: Box) {
  const pen = scene.add.graphics();
  const { left, right, top, bottom } = box;
  pen.fillStyle(HEM).fillRoundedRect(left, top, right - left, bottom - top, 14);
  pen
    .fillStyle(0x2a1710)
    .fillRoundedRect(left + 5, top + 5, right - left - 10, bottom - top - 10, 10);
  drawStitches(pen, box, 18, HEM);
  return pen;
}

function drawStitches(pen: GameObjects.Graphics, box: Box, by: number, colour: number) {
  const [left, right, top, bottom] = [box.left + by, box.right - by, box.top + by, box.bottom - by];
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  drawDashes(pen.lineStyle(4, colour), corners, 15, 10);
}
