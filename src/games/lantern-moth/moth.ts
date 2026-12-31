import { Curves, type GameObjects, type Scene } from 'phaser';
import { fillShape } from './paper';

const FOREWING = [4, -14, 20, -20, 36, -11, 47, 9, 42, 14, 24, 9, 5, 2];
const HINDWING = [4, 2, 22, 6, 33, 17, 27, 29, 15, 29, 6, 17];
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
    drawWing(art, HINDWING, [20, 20]);
    drawWing(art, FOREWING, [27, -5]);
    return art;
  });
  const middle = scene.add.graphics();
  for (const side of [-1, 1]) drawAntenna(middle, side);
  middle.fillStyle(BODY).fillEllipse(0, 9, 15, 36);
  middle.lineStyle(2, FUR);
  for (const stripe of [8, 13, 18, 23]) middle.lineBetween(-5, stripe, 5, stripe);
  middle.fillStyle(FUR).fillEllipse(0, -7, 23, 24);
  middle.fillStyle(PALE, 0.6).fillEllipse(0, -11, 17, 8);
  middle.fillStyle(BODY).fillCircle(0, -19, 6);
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

function drawAntenna(art: GameObjects.Graphics, side: number) {
  art.lineStyle(2, BODY).lineBetween(side * 3, -21, side * 17, -37);
  for (const along of [0.25, 0.4, 0.55, 0.7, 0.85]) {
    const [x, y] = [3 + 14 * along, -21 - 16 * along];
    const barb = 8 * (1.1 - along);
    art.lineBetween(side * (x - barb), y - barb / 3, side * x, y);
    art.lineBetween(side * x, y, side * (x + barb), y + barb / 3);
  }
}
