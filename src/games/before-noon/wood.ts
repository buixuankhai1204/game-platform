import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { BALL_RADIUS } from '../../logic/before-noon/ball';
import { LEFTMOST, RIGHTMOST } from '../../logic/before-noon/beams';

const SNOW_COLOUR = 0xbfd4e8;
export const FAR = 5000;
export const MIDDLE_Y = 667;
export const DEPTHS = { ground: -6, pale: -5, firs: -4, snow: -3, light: -2, flying: -1 };

const SLOPE = { left: LEFTMOST - BALL_RADIUS, right: RIGHTMOST + BALL_RADIUS };
const TILE_HEIGHT = 620;
const WOOD_WIDTH = 190;
const WOOD_REACHES = 7 * WOOD_WIDTH;
const OTHER_SIDE_STARTS_AT = 250;
const OVERHANG = 26;
const SHADOW_WIDTH = 300;
const SHADOW_SHOWN = SHADOW_WIDTH - 2;
const TURN_OF_A_HOP = (Math.PI * 2) / 5;
const SHORTEST_SHADOW = 0.25;
const TEXTURES = { snow: 'noon-snow', firs: 'noon-firs', shadows: 'noon-shadows' };
const FIR_SHADES = [0x1c3328, 0x315443, 0x46705a];
const TRACK_COLOUR = 0x9ab6d1;
const DRIFT_COLOUR = 0xd3e3f2;
const SHADOW_COLOUR = 0x7f9fbe;
const FIRS = [
  { x: 128, y: 70, radius: 60 },
  { x: 52, y: 150, radius: 50 },
  { x: 134, y: 218, radius: 54 },
  { x: 58, y: 300, radius: 56 },
  { x: 126, y: 385, radius: 62 },
  { x: 50, y: 440, radius: 46 },
  { x: 136, y: 530, radius: 52 },
  { x: 60, y: 560, radius: 54 },
];

type Brush = GameObjects.Graphics;

export interface Wood {
  readonly slope: GameObjects.TileSprite;
  readonly left: number;
  readonly right: number;
  draw(rolled: number, sun: number): void;
}

export function paintTexture(
  scene: Scene,
  key: string,
  { width, height }: { width: number; height: number },
  paint: (brush: Brush) => void,
) {
  if (scene.textures.exists(key)) return;
  const brush = scene.make.graphics({}, false);
  paint(brush);
  brush.generateTexture(key, width, height);
  brush.destroy();
}

function paintSnow(brush: Brush) {
  const random = new PhaserMath.RandomDataGenerator(['spring morning']);
  const width = SLOPE.right - SLOPE.left;
  brush.fillStyle(SNOW_COLOUR).fillRect(0, 0, width, TILE_HEIGHT);
  for (let drift = 0; drift < 16; drift++) {
    const [x, y] = [random.between(50, width - 50), random.between(12, TILE_HEIGHT - 12)];
    brush.fillStyle(DRIFT_COLOUR).fillEllipse(x, y, random.between(40, 90), 14);
    brush.fillStyle(SNOW_COLOUR).fillEllipse(x + 4, y + 5, 90, 11);
  }
  brush.fillStyle(TRACK_COLOUR, 0.8);
  for (let hop = 0; hop < 5; hop++) {
    const y = 40 + hop * 124;
    const x = 175 + 26 * Math.sin(hop * TURN_OF_A_HOP);
    brush.fillEllipse(x, y, 9, 22).fillEllipse(x + 22, y, 9, 22);
    brush.fillEllipse(x + 8, y + 32, 9, 12).fillEllipse(x + 15, y + 48, 9, 12);
    const beside = 540 + 20 * Math.cos(hop * TURN_OF_A_HOP);
    brush.fillEllipse(beside, y + 20, 10, 16).fillEllipse(beside + 22, y + 74, 10, 16);
  }
}

function paintFir(brush: Brush, { x, y, radius }: (typeof FIRS)[number]) {
  FIR_SHADES.forEach((shade, layer) => {
    const points = 22 - 4 * layer;
    const outer = radius * (1 - 0.3 * layer);
    const star = Array.from({ length: points }, (_, nth) => {
      const far = nth % 2 ? outer * 0.68 : outer;
      const angle = (nth / points) * Math.PI * 2 + layer * 0.4;
      return new PhaserMath.Vector2(x + far * Math.cos(angle), y + far * Math.sin(angle));
    });
    brush.fillStyle(shade).fillPoints(star, true);
  });
  brush.fillStyle(0xe6f0f8);
  brush.fillEllipse(x - radius * 0.25, y - radius * 0.3, radius * 0.5, radius * 0.24);
  brush.fillCircle(x + radius * 0.35, y + radius * 0.1, radius * 0.11);
}

function paintShadows(brush: Brush) {
  brush.fillStyle(SHADOW_COLOUR);
  FIRS.filter(({ x }) => x > WOOD_WIDTH / 2).forEach(({ y, radius }, nth) => {
    const tip = SHADOW_WIDTH - nth * 24;
    brush.fillTriangle(0, y - radius * 0.7, 0, y + radius * 0.7, tip * 0.6, y + 26);
    brush.fillTriangle(tip * 0.25, y - radius * 0.45, tip * 0.25, y + radius * 0.8, tip, y + 40);
  });
}

export function createWood(scene: Scene): Wood {
  const width = SLOPE.right - SLOPE.left;
  const size = (across: number) => ({ width: across, height: TILE_HEIGHT });
  paintTexture(scene, TEXTURES.snow, size(width), paintSnow);
  paintTexture(scene, TEXTURES.firs, size(WOOD_WIDTH), (brush) =>
    FIRS.forEach((fir) => paintFir(brush, fir)),
  );
  paintTexture(scene, TEXTURES.shadows, size(SHADOW_WIDTH), paintShadows);

  const middle = (SLOPE.left + SLOPE.right) / 2;
  const snow = scene.add
    .tileSprite(middle, MIDDLE_Y, width, FAR, TEXTURES.snow)
    .setDepth(DEPTHS.ground);
  const shadows = scene.add
    .tileSprite(SLOPE.left, MIDDLE_Y, SHADOW_SHOWN, FAR, TEXTURES.shadows)
    .setOrigin(0, 0.5)
    .setAlpha(0.3)
    .setDepth(DEPTHS.ground);
  const firs = [
    scene.add.tileSprite(SLOPE.left + OVERHANG, MIDDLE_Y, WOOD_REACHES, FAR, TEXTURES.firs),
    scene.add
      .tileSprite(SLOPE.right - OVERHANG, MIDDLE_Y, WOOD_REACHES, FAR, TEXTURES.firs)
      .setFlipX(true),
  ];
  firs.forEach((side, nth) => side.setOrigin(1 - nth, 0.5).setDepth(DEPTHS.firs));
  return {
    slope: snow,
    left: firs[0]!.getBounds().left,
    right: firs[1]!.getBounds().right,
    draw(rolled, sun) {
      for (const tile of [snow, shadows, firs[0]!]) tile.setTilePosition(0, -rolled);
      firs[1]!.setTilePosition(0, OTHER_SIDE_STARTS_AT - rolled);
      shadows.setScale(1 - (1 - SHORTEST_SHADOW) * sun, 1);
    },
  };
}
