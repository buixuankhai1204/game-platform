import { Math as PhaserMath, type Scene } from 'phaser';
import {
  BALL_RADIUS,
  LEAST_SHARE,
  shareLeft,
  strike,
  wholeBall,
  type Beam,
} from '../../logic/before-noon/ball';
import { rolledAt, sunAt } from '../../logic/before-noon/morning';
import { BALL_Y, type Happening, type Round } from '../../logic/before-noon/round';
import { createLight } from './light';
import { createSnow } from './snow';
import { createWood, DEPTHS, FAR, MIDDLE_Y } from './wood';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const WOOD = '#2c4438';
export const INK = '#1d3144';

const INK_COLOUR = 0x1d3144;
const PALE_COLOUR = 0xd9e6f2;
const BALL_COLOUR = 0xffffff;
const SPENT_COLOUR = 0x86a3bf;
const SUN_COLOUR = 0xffb000;
const RIM_COLOUR = 0x8f5200;
const STRIKE_SHOWN_MS = 150;
const STRIKE_FADES_MS = 60;
const PALE_IN_MS = 250;
const ARC = { x: WIDTH / 2, y: 270, width: 190, height: 100 };
const PLATE_MARGIN = 40;
const SUN_RADIUS = 22;
const SNOW_BAR = { x: WIDTH / 2 - 90, y: 250, width: 180, height: 24 };
const PICTURE = { left: 125, right: 625, top: 860, bottom: 1060 };
const PICTURE_HEAP = { x: 215, y: 960 };
const PICTURE_BEAM: Beam = { x: 535, angle: 0.3, halfWidth: 24 };
const PICTURE_SNOW = strike(wholeBall(), WIDTH / 2, [{ ...PICTURE_BEAM, x: 430 }]);

const onTheArc = (climbed: number) =>
  new PhaserMath.Vector2(
    ARC.x - ARC.width * Math.cos(climbed),
    ARC.y - ARC.height * Math.sin(climbed),
  );

const around = (x: number, y: number, width: number, height = width): Place => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

export interface Place {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Board {
  react(happened: readonly Happening[], round: Round): void;
  draw(round: Round, elapsedMs: number): void;
  layPlate(words: Place | null): void;
  parts(): {
    ball: Place;
    slope: Place;
    wood: Place;
    patch: Place | null;
    plate: Place | null;
    dial: Place | null;
    picture: Place | null;
    announced: Place[];
    striking: Place[];
    moving: { steam: number; clumps: number; puddle: number };
  };
}

function addPicture(scene: Scene) {
  const { left, right, top, bottom } = PICTURE;
  const picture = scene.add.graphics().setDepth(DEPTHS.pale);
  const edgeAt = (aside: number, y: number) =>
    new PhaserMath.Vector2(
      PICTURE_BEAM.x +
        aside / Math.cos(PICTURE_BEAM.angle) +
        (y - BALL_Y) * Math.tan(PICTURE_BEAM.angle),
      y,
    );
  const strip = (from: number, to: number) =>
    picture.fillPoints(
      [edgeAt(from, top), edgeAt(to, top), edgeAt(to, bottom), edgeAt(from, bottom)],
      true,
    );
  const { halfWidth } = PICTURE_BEAM;
  picture.fillStyle(PALE_COLOUR).fillRect(left, top, right - left, bottom - top);
  picture.fillStyle(RIM_COLOUR);
  strip(-halfWidth - 5, halfWidth + 5);
  picture.fillStyle(0xffe08a);
  strip(-halfWidth, halfWidth);
  picture.lineStyle(5, INK_COLOUR).strokeRect(left, top, right - left, bottom - top);
  return picture;
}

export function createBoard(scene: Scene): Board {
  const wood = createWood(scene);
  const pale = scene.add
    .rectangle(WIDTH / 2, MIDDLE_Y, wood.slope.width, FAR, PALE_COLOUR)
    .setDepth(DEPTHS.pale);
  const picture = addPicture(scene);
  const snow = createSnow(scene);
  const light = createLight(scene);
  const veil = scene.add.rectangle(WIDTH / 2, MIDDLE_Y, FAR, FAR, PALE_COLOUR, 0.7);
  const plate = scene.add.rectangle(0, 0, 1, 1, BALL_COLOUR).setStrokeStyle(4, INK_COLOUR);

  const arc = scene.add.graphics().lineStyle(4, INK_COLOUR, 0.5);
  arc.strokePoints(Array.from({ length: 33 }, (_, nth) => onTheArc((nth / 32) * Math.PI)));
  const sun = scene.add
    .star(0, 0, 12, SUN_RADIUS * 0.72, SUN_RADIUS, SUN_COLOUR)
    .setStrokeStyle(4, INK_COLOUR);
  const bar = scene.add
    .rectangle(SNOW_BAR.x, SNOW_BAR.y, SNOW_BAR.width, SNOW_BAR.height, SPENT_COLOUR)
    .setStrokeStyle(4, INK_COLOUR);
  const left = scene.add.rectangle(SNOW_BAR.x, SNOW_BAR.y, 0, SNOW_BAR.height, BALL_COLOUR);
  const least = scene.add.rectangle(
    SNOW_BAR.x + SNOW_BAR.width * LEAST_SHARE,
    SNOW_BAR.y,
    4,
    SNOW_BAR.height,
    INK_COLOUR,
  );
  for (const shape of [bar, left]) shape.setOrigin(0, 0.5);
  const dial = [arc, sun, bar, left, least];

  let drawn: Round | null = null;
  let announced: readonly Beam[] = [];
  let struck: readonly Beam[] = [];
  let struckForMs = 0;

  const onTheLine = (beams: readonly Beam[]): Place[] =>
    beams.map(({ x, angle, halfWidth }) => around(x, BALL_Y, (2 * halfWidth) / Math.cos(angle), 0));

  return {
    react(happened, round) {
      const before = drawn?.snow ?? round.snow;
      for (const happening of happened) {
        if (happening.kind === 'patch') snow.gatherHeap();
        if (happening.kind !== 'struck') continue;
        struck = happening.beams;
        struckForMs = STRIKE_SHOWN_MS;
        if (happening.lost > 0) snow.steamFrom(before, round.snow, round.x);
      }
    },
    draw(round, elapsedMs) {
      drawn = round;
      const { phase, playedMs, overForMs, patch } = round;
      const isReady = phase === 'ready';
      const isOver = phase === 'over';
      if (phase !== 'paused') {
        struckForMs -= elapsedMs;
        snow.pass(elapsedMs);
      }
      const rolled = rolledAt(playedMs);
      wood.draw(rolled, sunAt(playedMs));
      pale.setVisible(isOver).setAlpha(0.6 + 0.4 * Math.min(1, overForMs / PALE_IN_MS));
      picture.setVisible(isReady);
      snow.drawHeap(isReady ? PICTURE_HEAP : isOver ? null : patch);
      snow.drawBall(round.x, isReady ? PICTURE_SNOW : round.snow, rolled, overForMs);

      const { beams, leftMs, totalMs } = round.announced ?? { beams: [], leftMs: 0, totalMs: 1 };
      announced = beams;
      if (struckForMs <= 0 || isOver) struck = [];
      light.draw(
        announced,
        1 - leftMs / totalMs,
        struck,
        Math.min(1, struckForMs / STRIKE_FADES_MS),
      );
      veil.setVisible(phase === 'paused');

      const { x, y } = onTheArc((sunAt(playedMs) * Math.PI) / 2);
      sun.setPosition(x, y);
      left.setSize(SNOW_BAR.width * shareLeft(round.snow), SNOW_BAR.height);
      for (const shape of dial) shape.setVisible(!isReady);
    },
    layPlate(words) {
      plate.setVisible(words !== null);
      if (!words) return;
      const { left, right, top, bottom } = words;
      plate.setPosition((left + right) / 2, (top + bottom) / 2);
      plate.setSize(right - left + 2 * PLATE_MARGIN, bottom - top + 2 * PLATE_MARGIN);
    },
    parts: () => ({
      ball: around(drawn?.x ?? 0, BALL_Y, 2 * BALL_RADIUS),
      slope: wood.slope.getBounds(),
      wood: { left: wood.left, right: wood.right, top: 0, bottom: HEIGHT },
      patch: picture.visible ? null : snow.heap(),
      plate: plate.visible ? plate.getBounds() : null,
      dial: arc.visible
        ? {
            left: ARC.x - ARC.width - SUN_RADIUS,
            right: ARC.x + ARC.width + SUN_RADIUS,
            top: ARC.y - ARC.height - SUN_RADIUS,
            bottom: ARC.y + SUN_RADIUS,
          }
        : null,
      picture: picture.visible ? PICTURE : null,
      announced: onTheLine(announced),
      striking: onTheLine(struck),
      moving: snow.moving(),
    }),
  };
}
