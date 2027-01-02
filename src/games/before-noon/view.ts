import { Math as PhaserMath, type Scene } from 'phaser';
import {
  BALL_RADIUS,
  CELL_SIZE,
  CELLS,
  PATCH_REACH,
  shareLeft,
} from '../../logic/before-noon/ball';
import type { Beam, Snow } from '../../logic/before-noon/ball';
import { LEFTMOST, RIGHTMOST } from '../../logic/before-noon/beams';
import { rolledAt, sunAt } from '../../logic/before-noon/morning';
import {
  BALL_Y,
  PATCH_STARTS_AT_Y,
  type Happening,
  type Round,
} from '../../logic/before-noon/round';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const WOOD = '#2c4438';
export const INK = '#1d3144';

const INK_COLOUR = 0x1d3144;
const SLOPE_COLOUR = 0xbfd4e8;
const TRACK_COLOUR = 0xa3bdd6;
const OLD_SNOW_COLOUR = 0x6f8ba6;
const BALL_COLOUR = 0xffffff;
const SUN_COLOUR = 0xffb000;
const STRIKE_COLOUR = 0xfff1a8;
const FAR = 5000;
const TRACKS = { count: 14, every: 136, width: 12, height: 60 };
const MOST_BEAMS = 3;
const STRIKE_SHOWN_MS = 150;
const ARC = { x: WIDTH / 2, y: 270, width: 190, height: 100 };
const PLATE_MARGIN = 40;
const SUN_RADIUS = 22;
const SNOW_BAR = { x: WIDTH / 2 - 90, y: 250, width: 180, height: 24 };

const onTheArc = (climbed: number) =>
  new PhaserMath.Vector2(
    ARC.x - ARC.width * Math.cos(climbed),
    ARC.y - ARC.height * Math.sin(climbed),
  );

export interface Place {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Board {
  react(happened: readonly Happening[]): void;
  draw(round: Round, elapsedMs: number): void;
  layPlate(words: Place | null): void;
  parts(): {
    ball: Place;
    slope: Place;
    patch: Place | null;
    plate: Place | null;
    dial: Place | null;
    announced: Place[];
    striking: Place[];
  };
}

export function createBoard(scene: Scene): Board {
  const slopeWidth = RIGHTMOST - LEFTMOST + 2 * BALL_RADIUS;
  const slope = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, slopeWidth, FAR, SLOPE_COLOUR);
  const tracks = Array.from({ length: TRACKS.count }, (_, nth) =>
    scene.add.rectangle(70 + ((nth * 227) % 610), 0, TRACKS.width, TRACKS.height, TRACK_COLOUR),
  );
  const patch = scene.add
    .ellipse(0, 0, 2 * PATCH_REACH, PATCH_REACH, OLD_SNOW_COLOUR)
    .setStrokeStyle(5, INK_COLOUR, 0.5);
  const ball = scene.add.graphics({ y: BALL_Y });
  const addBeams = () =>
    Array.from({ length: MOST_BEAMS }, () => scene.add.rectangle(0, BALL_Y, 1, FAR));
  const announced = addBeams().map((beam) => beam.setStrokeStyle(4, 0xa86400));
  const striking = addBeams().map((beam) => beam.setStrokeStyle(4, SUN_COLOUR));
  const veil = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, FAR, FAR, SLOPE_COLOUR, 0.7);
  const plate = scene.add.rectangle(0, 0, 1, 1, BALL_COLOUR).setStrokeStyle(4, INK_COLOUR);

  const arc = scene.add.graphics().lineStyle(4, INK_COLOUR, 0.35);
  arc.strokePoints(Array.from({ length: 33 }, (_, nth) => onTheArc((nth / 32) * Math.PI)));
  const sun = scene.add.circle(0, 0, SUN_RADIUS, SUN_COLOUR).setStrokeStyle(4, INK_COLOUR);
  const bar = scene.add
    .rectangle(SNOW_BAR.x, SNOW_BAR.y, SNOW_BAR.width, SNOW_BAR.height, TRACK_COLOUR)
    .setStrokeStyle(4, INK_COLOUR);
  const left = scene.add.rectangle(SNOW_BAR.x, SNOW_BAR.y, 0, SNOW_BAR.height, BALL_COLOUR);
  for (const shape of [bar, left]) shape.setOrigin(0, 0.5);

  let drawn: Snow | null = null;
  let struck: readonly Beam[] = [];
  let struckForMs = 0;

  const place = (shapes: typeof announced, beams: readonly Beam[], colour: number, alpha: number) =>
    shapes.forEach((shape, nth) => {
      const beam = beams[nth];
      shape.setVisible(beam !== undefined);
      if (!beam) return;
      shape.setSize(2 * beam.halfWidth, FAR).setPosition(beam.x, BALL_Y);
      shape.setRotation(-beam.angle).setFillStyle(colour, alpha);
    });

  const drawSnow = (snow: Snow) => {
    if (snow === drawn) return;
    drawn = snow;
    ball.clear().lineStyle(4, INK_COLOUR, 0.45).strokeCircle(0, 0, BALL_RADIUS);
    ball.fillStyle(BALL_COLOUR);
    CELLS.forEach(({ x, y }, index) => {
      if (snow[index]) ball.fillRect(x - CELL_SIZE / 2, y - CELL_SIZE / 2, CELL_SIZE, CELL_SIZE);
    });
  };

  const onTheLine = (shapes: typeof announced): Place[] =>
    shapes
      .filter(({ visible }) => visible)
      .map(({ x, width, rotation }) => {
        const half = width / 2 / Math.cos(rotation);
        return { left: x - half, right: x + half, top: BALL_Y, bottom: BALL_Y };
      });

  return {
    react(happened) {
      for (const happening of happened) {
        if (happening.kind !== 'struck') continue;
        struck = happening.beams;
        struckForMs = STRIKE_SHOWN_MS;
      }
    },
    draw(round, elapsedMs) {
      const isOn = round.phase === 'playing' || round.phase === 'paused';
      const rolled = rolledAt(round.playedMs);
      tracks.forEach((track, nth) => {
        const along = (nth * TRACKS.every + rolled) % (TRACKS.count * TRACKS.every);
        track.setY(PATCH_STARTS_AT_Y + along).setVisible(round.phase !== 'over');
      });
      patch.setVisible(isOn && round.patch !== null);
      if (round.patch) patch.setPosition(round.patch.x, round.patch.y);
      ball.setX(round.x);
      drawSnow(round.snow);
      const { beams, leftMs, totalMs } = round.announced ?? { beams: [], leftMs: 0, totalMs: 1 };
      place(announced, beams, SUN_COLOUR, 0.15 + 0.4 * (1 - leftMs / totalMs));
      place(striking, struckForMs > 0 ? struck : [], STRIKE_COLOUR, 1);
      if (round.phase !== 'paused') struckForMs -= elapsedMs;
      veil.setVisible(round.phase === 'paused');

      const { x, y } = onTheArc((sunAt(round.playedMs) * Math.PI) / 2);
      sun.setPosition(x, y);
      left.setSize(SNOW_BAR.width * shareLeft(round.snow), SNOW_BAR.height);
      for (const shape of [arc, sun, bar, left]) shape.setVisible(round.phase !== 'ready');
    },
    layPlate(words) {
      plate.setVisible(words !== null);
      if (!words) return;
      const { left, right, top, bottom } = words;
      plate.setPosition((left + right) / 2, (top + bottom) / 2);
      plate.setSize(right - left + 2 * PLATE_MARGIN, bottom - top + 2 * PLATE_MARGIN);
    },
    parts: () => ({
      ball: {
        left: ball.x - BALL_RADIUS,
        right: ball.x + BALL_RADIUS,
        top: ball.y - BALL_RADIUS,
        bottom: ball.y + BALL_RADIUS,
      },
      slope: slope.getBounds(),
      patch: patch.visible ? patch.getBounds() : null,
      plate: plate.visible ? plate.getBounds() : null,
      dial: arc.visible
        ? {
            left: ARC.x - ARC.width - SUN_RADIUS,
            right: ARC.x + ARC.width + SUN_RADIUS,
            top: ARC.y - ARC.height - SUN_RADIUS,
            bottom: ARC.y + SUN_RADIUS,
          }
        : null,
      announced: onTheLine(announced),
      striking: onTheLine(striking),
    }),
  };
}
