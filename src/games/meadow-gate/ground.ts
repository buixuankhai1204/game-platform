import type { Geom } from 'phaser';
import { INK, PALE_GRASS, PAPER, type Brush } from './brush';

const GRASS = 0xb9e193;
const MOWN = 0x98ca6c;
const HEDGE = 0x3f7d3a;
const HEDGE_LIGHT = 0x5c9b4c;
const WOOD = 0xb98550;
const WOOD_DARK = 0x6f4a28;
const WOOD_LIGHT = 0xe9cd9d;
const PICKET = 46;
const LEAF = 26;

type Box = Geom.Rectangle;

export function drawMeadow(brush: Brush, meadow: Box, column: number) {
  for (let x = meadow.left, nth = 0; x < meadow.right; x += column, nth++) {
    brush.fillStyle(nth % 2 === 0 ? GRASS : MOWN).fillRect(x, meadow.top, column, meadow.height);
  }
}

export function drawGate(brush: Brush, gate: Box, places: readonly Box[]) {
  brush.fillStyle(WOOD_DARK).fillRoundedRect(gate.x, gate.y, gate.width, gate.height, 14);
  const pickets = Math.floor((gate.width - 12) / PICKET);
  const first = gate.centerX - (pickets * PICKET) / 2;
  brush.fillStyle(WOOD);
  for (let nth = 0; nth < pickets; nth++) {
    brush.fillRoundedRect(first + nth * PICKET + 3, gate.y + 6, PICKET - 6, gate.height - 12, 8);
  }
  for (const { x, y, width, height } of places) {
    brush.fillStyle(WOOD_DARK).fillRoundedRect(x, y, width, height, 24);
    brush.fillStyle(WOOD_LIGHT).fillRoundedRect(x + 5, y + 5, width - 10, height - 10, 19);
  }
}

export function drawNextRow(brush: Brush, band: Box, hedgeTop: number, hedgeBottom: number) {
  brush.fillStyle(PALE_GRASS).fillRoundedRect(band.x, band.y, band.width, band.height, 12);
  const middle = (hedgeTop + hedgeBottom) / 2;
  for (let x = band.left + LEAF / 2; x < band.right; x += LEAF) {
    brush.fillStyle(HEDGE).fillEllipse(x, middle, LEAF + 8, hedgeBottom - hedgeTop);
    brush.fillStyle(HEDGE_LIGHT).fillEllipse(x - 3, middle - 3, LEAF - 12, 6);
  }
}

export function drawBoards(brush: Brush, boards: readonly Box[]) {
  for (const { x, y, width, height } of boards) {
    brush.fillStyle(WOOD_DARK).fillRoundedRect(x, y, width, height, 20);
    brush.fillStyle(WOOD_LIGHT).fillRoundedRect(x + 5, y + 5, width - 10, height - 10, 16);
  }
}

export function drawChosen(brush: Brush, width: number, height: number) {
  brush.fillStyle(0xffffff).fillRoundedRect(0, 0, width, height, 20);
  brush.fillStyle(INK).fillRoundedRect(5, 5, width - 10, height - 10, 16);
  brush.fillStyle(PAPER).fillRoundedRect(14, 14, width - 28, height - 28, 10);
}
