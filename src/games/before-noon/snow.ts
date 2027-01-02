import { Display, Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { BALL_RADIUS, CELL_SIZE, CELLS, type Place, type Snow } from '../../logic/before-noon/ball';
import { BALL_Y } from '../../logic/before-noon/round';
import { DEPTHS, paintTexture } from './wood';

const EDGE_COLOUR = 0x557a9c;
const LIT_COLOUR = 0xffffff;
const SHADED_COLOUR = 0xb9d0e6;
const LUMP_COLOUR = 0xa9c4de;
const HEAP_COLOURS = { edge: 0x557a9c, shade: 0xc6d9ea, lit: 0xffffff, twig: 0x6b4a2f };
const PUDDLE_COLOUR = 0x86b3d8;
const HEAP = { key: 'noon-heap', width: 76, height: 68 };
const STEAM = { ms: 700, most: 18, rise: 70, grows: 20, densest: 0.4 };
const CLUMP = { ms: 380, count: 16 };
const END_MS = 900;
const SMALL = 0.72;

const LUMPS = Array.from({ length: 22 }, (_, nth) => {
  const height = -0.86 + (1.72 * ((nth * 8) % 22)) / 21;
  return { across: height * BALL_RADIUS, around: nth * 2.4, size: 5 + (nth % 3) * 2 };
});

interface Flying {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  ms: number;
}

export interface SnowInPlay {
  steamFrom(before: Snow, after: Snow, ballX: number): void;
  gatherHeap(): void;
  pass(elapsedMs: number): void;
  drawHeap(heap: Place | null): void;
  drawBall(x: number, snow: Snow, rolled: number, overForMs: number): void;
  heap(): { left: number; right: number; top: number; bottom: number } | null;
  moving(): { steam: number; clumps: number; puddle: number };
}

const isSnowAt = (snow: Snow, x: number, y: number) =>
  CELLS.some(
    (cell, index) =>
      snow[index] && Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y)) <= CELL_SIZE / 2,
  );

function paintLumps(brush: GameObjects.Graphics, places: readonly Place[], radius: number) {
  const lumps = places.map(({ x, y }) => {
    const unlike = Math.sin(x * 12.9898 + y * 78.233);
    const shade = PhaserMath.Clamp(((x + y) / radius + 0.1) * 0.75, 0, 1);
    return {
      x: x + 1.5 * unlike,
      y: y + 1.5 * Math.cos(x * 4.1 + y),
      size: CELL_SIZE * (0.82 + 0.16 * unlike),
      colour: mix(LIT_COLOUR, SHADED_COLOUR, shade),
    };
  });
  brush.fillStyle(EDGE_COLOUR);
  for (const { x, y, size } of lumps) brush.fillCircle(x + 1, y + 2, size + 2.5);
  for (const { x, y, size, colour } of lumps) brush.fillStyle(colour).fillCircle(x, y, size);
}

const mix = (from: number, to: number, share: number) => {
  const { r, g, b } = Display.Color.Interpolate.ColorWithColor(
    Display.Color.ValueToColor(from),
    Display.Color.ValueToColor(to),
    1,
    share,
  );
  return Display.Color.GetColor(r, g, b);
};

function paintHeap(brush: GameObjects.Graphics) {
  const { edge, shade, lit, twig } = HEAP_COLOURS;
  const mound = (colour: number, grown: number) => {
    const wide = 2 * grown;
    brush.fillStyle(colour).fillEllipse(0, 15, 62 + wide, 26 + wide);
    brush.fillEllipse(-1, 5, 56 + wide, 38 + wide).fillEllipse(-5, -8, 36 + wide, 32 + wide);
  };
  brush.save().translateCanvas(HEAP.width / 2, HEAP.height / 2);
  mound(edge, 3);
  mound(shade, 0);
  brush.fillStyle(lit).fillEllipse(-8, -8, 28, 24).fillEllipse(-9, 5, 38, 24);
  brush.fillEllipse(-10, 15, 40, 15);
  brush.lineStyle(4, twig).lineBetween(10, 12, 27, -18);
  brush.lineStyle(3, twig).lineBetween(18, -2, 14, -17).lineBetween(21, -8, 33, -8);
  brush.restore();
}

export function createSnow(scene: Scene): SnowInPlay {
  paintTexture(scene, HEAP.key, HEAP, paintHeap);
  const puddle = scene.add
    .ellipse(0, BALL_Y + 20, 2.6 * BALL_RADIUS, 1.7 * BALL_RADIUS, PUDDLE_COLOUR)
    .setDepth(DEPTHS.snow);
  const heap = scene.add.image(0, 0, HEAP.key).setDepth(DEPTHS.snow);
  const ball = scene.add.graphics({ y: BALL_Y }).setDepth(DEPTHS.snow);
  const lumps = scene.add.graphics({ y: BALL_Y }).setDepth(DEPTHS.snow);
  const air = scene.add.graphics().setDepth(DEPTHS.flying);
  let drawn: Snow | null = null;
  let steam: Flying[] = [];
  let clumps: Flying[] = [];

  const drawCells = (snow: Snow) => {
    if (snow === drawn) return;
    drawn = snow;
    ball.clear();
    paintLumps(
      ball,
      CELLS.filter((_, index) => snow[index]),
      BALL_RADIUS,
    );
  };
  const drawLumps = (snow: Snow, rolled: number) => {
    lumps.clear().fillStyle(LUMP_COLOUR);
    for (const { across, around, size } of LUMPS) {
      const angle = around + rolled / BALL_RADIUS;
      const facing = Math.cos(angle);
      const y = -Math.sqrt(BALL_RADIUS ** 2 - across ** 2) * Math.sin(angle);
      const isOnSnow = [-size, 0, size].every((aside) => isSnowAt(snow, across + aside, y));
      if (facing > 0.15 && isOnSnow) lumps.fillEllipse(across, y, 2 * size, 2 * size * facing);
    }
  };

  return {
    steamFrom(before, after, ballX) {
      const lost = CELLS.filter((_, index) => before[index] && !after[index]);
      const each = Math.ceil(lost.length / STEAM.most);
      steam = lost
        .filter((_, nth) => nth % each === 0)
        .map(({ x, y }, nth) => ({ x: ballX + x, y: BALL_Y + y, size: 5 + (nth % 4) * 2, ms: 0 }));
    },
    gatherHeap() {
      clumps = Array.from({ length: CLUMP.count }, (_, nth) => ({
        x: heap.x + 28 * Math.sin(nth * 5.3),
        y: BALL_Y + 20 * Math.cos(nth * 2.9),
        size: 6 + (nth % 4) * 3,
        ms: -nth * 12,
      }));
    },
    pass(elapsedMs) {
      for (const flying of [...steam, ...clumps]) flying.ms += elapsedMs;
      steam = steam.filter(({ ms }) => ms < STEAM.ms);
      clumps = clumps.filter(({ ms }) => ms < CLUMP.ms);
    },
    drawHeap(place) {
      heap.setVisible(place !== null);
      if (place) heap.setPosition(place.x, place.y);
    },
    drawBall(x, snow, rolled, overForMs) {
      drawCells(snow);
      drawLumps(snow, rolled);
      const ended = Math.min(1, overForMs / END_MS);
      const swollen = clumps.length > 0 ? 1.06 : 1;
      for (const layer of [ball, lumps]) layer.setX(x).setScale(swollen - (1 - SMALL) * ended);
      puddle
        .setPosition(x, puddle.y)
        .setScale(ended)
        .setVisible(ended > 0);

      air.clear();
      for (const puff of steam) {
        const gone = puff.ms / STEAM.ms;
        const sway = 20 * Math.sin(puff.x + 5 * gone) * gone;
        const at = { x: puff.x + sway, y: puff.y - STEAM.rise * gone };
        air.fillStyle(
          LIT_COLOUR,
          STEAM.densest * Math.sin(Math.PI * Math.sqrt(0.06 + 0.94 * gone)),
        );
        air.fillCircle(at.x, at.y, puff.size + STEAM.grows * gone);
      }
      for (const clump of clumps) {
        const way = PhaserMath.Clamp(clump.ms / CLUMP.ms, 0, 1) ** 2;
        const at = { x: clump.x + (x - clump.x) * way, y: clump.y + (BALL_Y - clump.y) * way };
        air.fillStyle(EDGE_COLOUR, 0.6).fillCircle(at.x + 1, at.y + 2, clump.size + 1.5);
        air.fillStyle(LIT_COLOUR).fillCircle(at.x, at.y, clump.size);
      }
    },
    heap: () => (heap.visible ? heap.getBounds() : null),
    moving: () => ({
      steam: steam.length,
      clumps: clumps.length,
      puddle: puddle.visible ? puddle.scale : 0,
    }),
  };
}
