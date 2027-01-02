import { Display, Geom, Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { leakOf, type Bell } from '../../logic/newt-bell/bell';
import type { Happening, Round } from '../../logic/newt-bell/round';
import {
  BUBBLE_STARTS_BELOW,
  PUSH_MS,
  SIGN_MS,
  UNITS_PER_METRE,
  type Current,
} from '../../logic/newt-bell/water';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const GARDEN = '#12281c';
export const INK = '#f1f5e4';

const { Vector2, DegToRad } = PhaserMath;
const colour = (hex: string) => Display.Color.HexStringToColor(hex);

const INK_COLOUR = 0xf1f5e4;
const SHALLOW = colour('#2c6449');
const DEEP = colour('#0a241c');
const DARKEST_AT = 250;
const GARDEN_COLOUR = colour(GARDEN).color;
const STONE_COLOUR = 0x2b4534;
const GRASS_COLOUR = 0x4e8a4a;
const LAMP_COLOUR = 0xffdf8a;
const BRASS_COLOUR = 0xc79a45;
const PRESS_COLOUR = 0x1a1f1c;
const NEWT_COLOUR = 0xd9742c;
const BELL_WATER_COLOUR = 0x3f8f78;

const FAR = 6000;
const MIDDLE_Y = HEIGHT / 2;
const RIM_Y = 470;
const BANKS = { left: 30, right: 720 };
const STONE_TILE = 120;
const STONES = 'newt-bell-stones';
const AIR_BAR = { x: WIDTH / 2 - 150, y: 140, width: 300, height: 26 };
const GLASS = [-130, 0, -122, -110, -96, -185, -45, -228, 45, -228, 96, -185, 122, -110, 130, 0];
const RIM = 130;
const RAIL_Y = -246;
const PRESS_WAY = 112;
const PRESS_RADIUS = 18;
const NEWT_Y = -130;
const BUBBLE_RADIUS = 27;
const GULP_MS = 600;
const SINKS_IN_MS = 500;
const SINKS_BY = 1200;
const ARROWS = 3;
const ARROW_Y = 620;

export interface Place {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const around = (x: number, y: number, width: number, height = width): Place => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

const glassPoints = Array.from(
  { length: GLASS.length / 2 },
  (_, nth) => new Vector2(GLASS[nth * 2], GLASS[nth * 2 + 1]),
);

function onBell({ x, lean }: Bell, aside: number, up: number, sunkBy = 0) {
  return new Vector2(aside, up).rotate(DegToRad(lean)).add(new Vector2(x, RIM_Y + sunkBy));
}

function waterInside(corners: readonly PhaserMath.Vector2[], line: number) {
  return corners.flatMap((corner, nth) => {
    const next = corners[(nth + 1) % corners.length]!;
    const inside = corner.y >= line ? [corner] : [];
    if (corner.y >= line === next.y >= line) return inside;
    return [...inside, corner.clone().lerp(next, (line - corner.y) / (next.y - corner.y))];
  });
}

export type View = ReturnType<typeof createView>;

export function createView(scene: Scene) {
  const water = scene.add.rectangle(WIDTH / 2, MIDDLE_Y, FAR, FAR);
  const halo = [330, 220].map((radius) =>
    scene.add.circle(0, 0, radius, GRASS_COLOUR, 0.16).setScale(1, 0.8),
  );
  const shore = addShore(scene);
  const banks = [addBank(scene, BANKS.left, 1), addBank(scene, BANKS.right, 0)];
  const pen = scene.add.graphics();
  const glass = addGlass(scene);
  const newt = addNewt(scene);
  const bar = scene.add.graphics();
  const veil = scene.add.rectangle(WIDTH / 2, MIDDLE_Y, FAR, FAR, GARDEN_COLOUR, 0.75);

  let shownForMs = 0;
  let gulpLeftMs = 0;
  let drawn: Round;

  const sunkBy = () => (SINKS_BY * drawn.overForMs) / SINKS_IN_MS;
  const isSunk = () => drawn.overForMs >= SINKS_IN_MS;
  const surfaceY = () => RIM_Y - drawn.bell.depth * UNITS_PER_METRE;
  const leakDots = () =>
    drawn.phase === 'over' ? 0 : Math.ceil(Math.min(0.2, leakOf(drawn.bell, drawn.hold)) * 40);

  function drawBell() {
    const { bell, hold } = drawn;
    glass.whole.setVisible(!isSunk()).setPosition(bell.x, RIM_Y + sunkBy());
    glass.whole.setRotation(DegToRad(bell.lean));
    glass.press
      .setPosition(bell.press * PRESS_WAY, RAIL_Y - PRESS_RADIUS - (hold ? 2 : 14))
      .setFillStyle(PRESS_COLOUR, hold ? 1 : 0);
    const head = drawn.phase === 'over' ? { ...bell, lean: 0 } : bell;
    newt.setPosition(onBell(head, 0, NEWT_Y).x, onBell(head, 0, NEWT_Y).y);
    newt.setRotation(DegToRad(head.lean));
    if (isSunk()) return;
    const corners = glassPoints.map(({ x, y }) => onBell(bell, x, y, sunkBy()));
    const rim = RIM_Y + sunkBy();
    const top = Math.min(...corners.map(({ y }) => y));
    pen.fillStyle(BELL_WATER_COLOUR, 0.9);
    pen.fillPoints(waterInside(corners, top + (rim - top) * bell.air), true);
  }

  function drawLeavingAir() {
    const { bell } = drawn;
    pen.fillStyle(INK_COLOUR, 0.9);
    const dots = leakDots();
    const raised = onBell(bell, -Math.sign(bell.lean) * RIM, 0);
    for (let dot = 0; dot < dots; dot++) {
      const risen = (shownForMs / 700 + dot / dots) % 1;
      const aside = -Math.sign(bell.lean) * (8 + 14 * (dot % 2));
      pen.fillCircle(raised.x + aside, raised.y - risen * 190, 4 + dots / 2);
    }
    if (gulpLeftMs <= 0) return;
    const gone = 1 - gulpLeftMs / GULP_MS;
    for (let dot = -5; dot <= 5; dot++)
      pen.fillCircle(
        bell.x + dot * (26 + 14 * gone),
        RIM_Y + 24 - gone * (210 + 20 * (dot % 3)),
        (22 - Math.abs(dot)) * (1 - gone * 0.7),
      );
  }

  function drawBubbles() {
    for (const { x, below } of drawn.water.bubbles) {
      const radius = BUBBLE_RADIUS * Math.min(1, (BUBBLE_STARTS_BELOW - below) / 100);
      pen.lineStyle(8, INK_COLOUR).strokeCircle(x, RIM_Y + below, radius);
      pen.fillStyle(INK_COLOUR).fillCircle(x - radius * 0.3, RIM_Y + below - radius * 0.3, 5);
    }
  }

  const arrowsOf = ({ from, ms }: Current) => {
    const way = from === 'left' ? 1 : -1;
    const bank = from === 'left' ? BANKS.left : BANKS.right;
    const runs = Math.max(0, (ms - SIGN_MS) / PUSH_MS) * (BANKS.right - BANKS.left - 220);
    return Array.from({ length: ARROWS }, (_, nth) => ({
      x: bank + way * (40 + nth * 60 + runs),
      way,
      isFull: ms >= (nth * SIGN_MS) / ARROWS,
    }));
  };

  function drawCurrent({ water: { current } }: Round) {
    if (!current) return;
    pen.fillStyle(LAMP_COLOUR).lineStyle(6, LAMP_COLOUR);
    for (const { x, way, isFull } of arrowsOf(current)) {
      const head = new Geom.Triangle(
        ...[x - way * 20, ARROW_Y - 38, x - way * 20, ARROW_Y + 38, x + way * 20, ARROW_Y],
      );
      if (isFull) pen.fillTriangleShape(head);
      pen.strokeTriangleShape(head);
    }
  }

  function drawBar() {
    const { x, y, width, height } = AIR_BAR;
    bar.clear();
    if (drawn.phase === 'ready' || drawn.phase === 'over') return;
    bar.fillStyle(PRESS_COLOUR, 0.6).fillRect(x, y, width, height);
    bar.fillStyle(INK_COLOUR).fillRect(x, y, width * drawn.bell.air, height);
    bar.lineStyle(4, INK_COLOUR).strokeRect(x, y, width, height);
  }

  return {
    react(happened: readonly Happening[]) {
      if (happened.includes('gulp')) gulpLeftMs = GULP_MS;
    },

    draw(round: Round, elapsedMs: number) {
      drawn = round;
      if (round.phase !== 'paused') {
        shownForMs += elapsedMs;
        gulpLeftMs = Math.max(0, gulpLeftMs - elapsedMs);
      }
      const darker = Math.min(1, round.bell.depth / DARKEST_AT) * 100;
      const { r, g, b } = Display.Color.Interpolate.ColorWithColor(SHALLOW, DEEP, 100, darker);
      water.setFillStyle(Display.Color.GetColor(r, g, b));
      for (const light of halo) light.setPosition(round.bell.x, RIM_Y + NEWT_Y);
      shore.setY(surfaceY());
      for (const bank of banks) {
        bank.setY(Math.max(surfaceY(), MIDDLE_Y - FAR / 2));
        bank.setTilePosition(0, (bank.y - surfaceY()) % STONE_TILE);
      }
      pen.clear();
      drawBell();
      if (round.phase !== 'over') {
        drawCurrent(round);
        drawBubbles();
      }
      drawLeavingAir();
      drawBar();
      veil.setVisible(round.phase === 'paused');
    },

    places() {
      const { bell, water: inWater } = drawn;
      const corners = [
        ...glassPoints,
        new Vector2(-RIM, RAIL_Y - 2 * PRESS_RADIUS - 14),
        new Vector2(RIM, RAIL_Y - 2 * PRESS_RADIUS - 14),
      ].map(({ x, y }) => onBell(bell, x, y, sunkBy()));
      const xs = corners.map(({ x }) => x);
      const ys = corners.map(({ y }) => y);
      const arrows = inWater.current ? arrowsOf(inWater.current).map(({ x }) => x) : [];
      return {
        bell: isSunk()
          ? null
          : {
              left: Math.min(...xs),
              right: Math.max(...xs),
              top: Math.min(...ys),
              bottom: Math.max(...ys),
            },
        newt: around(newt.x, newt.y, 130, 90),
        bubbles: inWater.bubbles.map(({ x, below }) =>
          around(x, RIM_Y + below, 2 * BUBBLE_RADIUS + 8),
        ),
        arrows: arrows.map((x) => around(x, ARROW_Y, 46, 82)),
        pond: { ...BANKS, top: surfaceY(), bottom: MIDDLE_Y + FAR / 2 },
        garden: { ...around(WIDTH / 2, 0, FAR), top: surfaceY() - FAR, bottom: surfaceY() },
        gulping: gulpLeftMs > 0,
        leaking: leakDots(),
      };
    },
  };
}

function addShore(scene: Scene) {
  const garden = scene.add.rectangle(0, 0, FAR, FAR, GARDEN_COLOUR).setOrigin(0.5, 1);
  const grass = scene.add.rectangle(0, 0, FAR, 14, GRASS_COLOUR).setOrigin(0.5, 1);
  const post = scene.add.rectangle(-290, 0, 10, 190, BRASS_COLOUR).setOrigin(0.5, 1);
  const glow = scene.add.circle(-290, -200, 70, LAMP_COLOUR, 0.25);
  const lamp = scene.add.circle(-290, -200, 26, LAMP_COLOUR);
  return scene.add.container(WIDTH / 2, 0, [garden, grass, post, glow, lamp]);
}

function addBank(scene: Scene, x: number, originX: number): GameObjects.TileSprite {
  if (!scene.textures.exists(STONES)) {
    const stones = scene.make.graphics({}, false);
    stones.fillStyle(GARDEN_COLOUR).fillRect(0, 0, STONE_TILE, STONE_TILE);
    stones.fillStyle(STONE_COLOUR).fillEllipse(36, 32, 62, 48).fillEllipse(88, 88, 56, 44);
    stones.generateTexture(STONES, STONE_TILE, STONE_TILE).destroy();
  }
  return scene.add.tileSprite(x, 0, FAR, FAR * 1.5, STONES).setOrigin(originX, 0);
}

function addGlass(scene: Scene) {
  const glass = scene.add.graphics();
  glass.fillStyle(INK_COLOUR, 0.14).fillPoints(glassPoints, true);
  glass.lineStyle(6, INK_COLOUR, 0.9).strokePoints(glassPoints);
  glass.lineStyle(12, BRASS_COLOUR).lineBetween(-RIM, 0, RIM, 0);
  glass.lineBetween(-RIM, RAIL_Y, RIM, RAIL_Y).lineBetween(0, RAIL_Y, 0, -228);
  glass.fillStyle(LAMP_COLOUR).fillCircle(52, -175, 13);
  const press = scene.add.circle(0, 0, PRESS_RADIUS).setStrokeStyle(5, INK_COLOUR);
  return { press, whole: scene.add.container(0, 0, [glass, press]) };
}

function addNewt(scene: Scene) {
  const newt = scene.add.graphics().fillStyle(NEWT_COLOUR);
  newt.fillEllipse(0, 0, 76, 34).fillCircle(42, -8, 21);
  newt.fillTriangle(-30, -12, -30, 12, -64, 26);
  newt.fillStyle(PRESS_COLOUR).fillCircle(48, -14, 5);
  return newt;
}
