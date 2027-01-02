import type { Scene } from 'phaser';
import { bake, INK, onCanvas, oval, PAPER } from './brush';

const TEXTURE = 200;
const MIDDLE = TEXTURE / 2;
const SIGN = 120;
const PIP = 48;
const YELLOW = 0xffc42e;
const GOLD = 0xd07400;
const WING = 0xf4fbff;
const LOST = 0xe3221c;

export const LOST_RING = { width: 212, height: 84 };

export function drawBees(scene: Scene) {
  bake(scene, 'wings', TEXTURE, TEXTURE, (brush) => {
    for (const side of [-1, 1]) {
      for (const [y, long, wide, turned] of [
        [-0.2, 0.4, 0.24, -0.35],
        [0.24, 0.3, 0.19, 0.4],
      ] as const) {
        const wing = onCanvas(oval(side * 0.58, y, long, wide, side * turned), MIDDLE, MIDDLE);
        brush.fillStyle(WING, 0.92).fillPoints(wing, true, true);
        brush.lineStyle(6, INK).strokePoints(wing, true, true);
      }
    }
  });
  bake(scene, 'bee', TEXTURE, TEXTURE, (brush) => {
    brush.lineStyle(7, INK);
    for (const side of [-1, 1]) {
      const feeler = onCanvas(
        [
          [side * 0.1, -0.72],
          [side * 0.18, -0.9],
          [side * 0.34, -0.94],
        ],
        MIDDLE,
        MIDDLE,
      );
      brush.strokePoints(feeler);
    }
    brush.fillStyle(INK).fillCircle(MIDDLE, MIDDLE - 64, 28);
    brush.fillTriangle(MIDDLE - 14, 176, MIDDLE + 14, 176, MIDDLE, 198);
    const [across, down, y] = [46, 72, MIDDLE + 12];
    brush.fillEllipse(MIDDLE, y, across * 2 + 12, down * 2 + 12);
    brush.fillStyle(YELLOW).fillEllipse(MIDDLE, y, across * 2, down * 2);
    brush.fillStyle(INK);
    for (const stripe of [-50, -14, 22, 54]) {
      const half = across * Math.sqrt(1 - (stripe / down) ** 2);
      brush.fillRoundedRect(MIDDLE - half, y + stripe - 7, half * 2, 14, 5);
    }
  });
  bake(scene, 'sign', SIGN, SIGN, (brush) => {
    const middle = SIGN / 2;
    brush.fillStyle(INK).fillCircle(middle, middle, middle);
    brush.fillStyle(PAPER).fillCircle(middle, middle, middle - 6);
  });
  for (const [key, inside] of [
    ['pip-wanted', PAPER],
    ['pip-filled', GOLD],
  ] as const) {
    bake(scene, key, PIP, PIP, (brush) => {
      brush.fillStyle(INK).fillCircle(PIP / 2, PIP / 2, PIP / 2);
      brush.fillStyle(inside).fillCircle(PIP / 2, PIP / 2, PIP / 2 - 7);
    });
  }
  bake(scene, 'lost-ring', LOST_RING.width, LOST_RING.height, (brush) => {
    const { width, height } = LOST_RING;
    brush.fillStyle(LOST).fillRoundedRect(0, 0, width, height, height / 2);
    brush.fillStyle(PAPER).fillRoundedRect(8, 8, width - 16, height - 16, height / 2 - 8);
  });
}
