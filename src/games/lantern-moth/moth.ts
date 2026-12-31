import { Curves, type GameObjects, type Scene } from 'phaser';
import { fillShape } from './paper';

const FOREWING = [5, -8, 14, -27, 33, -36, 45, -30, 38, -12, 20, 2, 5, -1];
const HINDWING = [4, 0, 22, 1, 33, 12, 28, 27, 16, 31, 7, 18];
const WING = 0x94806b;
const WING_EDGE = 0x5d4d40;
const PALE = 0xcdbb9e;
const FUR = 0x6b5746;
const BODY = 0x3d3029;

export interface Moth {
  readonly body: GameObjects.Container;
  beat(turned: number): void;
}

export function createMoth(scene: Scene, x: number, y: number): Moth {
  const wings = [-1, 1].map((side) => {
    const art = scene.add.graphics().setScale(side, 1);
    drawWing(art, HINDWING, [22, 16]);
    drawWing(art, FOREWING, [30, -20]);
    return art;
  });
  const middle = scene.add.graphics();
  for (const side of [-1, 1]) {
    middle
      .lineStyle(2, BODY)
      .beginPath()
      .moveTo(side * 2, -17);
    middle
      .lineTo(side * 7, -29)
      .lineTo(side * 15, -37)
      .strokePath();
  }
  middle.fillStyle(BODY).fillEllipse(0, 7, 9, 36);
  middle.lineStyle(1.5, PALE, 0.7);
  for (const stripe of [6, 12, 18]) middle.lineBetween(-3, stripe, 3, stripe);
  middle.fillStyle(FUR).fillEllipse(0, -7, 15, 20);
  middle.fillStyle(BODY).fillCircle(0, -18, 5);
  return {
    body: scene.add.container(x, y, [...wings, middle]),
    beat(turned) {
      const spread = 0.68 + 0.32 * Math.cos(turned);
      wings.forEach((wing, side) => wing.setScale(side === 0 ? -spread : spread, 1));
    },
  };
}

function drawWing(art: GameObjects.Graphics, corners: number[], [x, y]: [number, number]) {
  const outline = new Curves.Spline([...corners, corners[0]!, corners[1]!])
    .getPoints(24)
    .map((point) => [point.x, point.y] as const);
  const shrunk = (by: number) =>
    outline.map(([left, top]) => [x + (left - x) * by, y + (top - y) * by] as const);
  fillShape(art.fillStyle(WING_EDGE), outline);
  fillShape(art.fillStyle(PALE), shrunk(0.88));
  fillShape(art.fillStyle(WING), shrunk(0.74));
  art.fillStyle(PALE).fillCircle(x, y, 5);
  art.fillStyle(BODY).fillCircle(x, y, 3);
}
