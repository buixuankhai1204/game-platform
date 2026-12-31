import type { GameObjects, Scene } from 'phaser';
import {
  LANTERN_RADIUS,
  MOTH_RADIUS,
  NOTCH_ANGLE,
  ringWidth,
} from '../../logic/lantern-moth/dragging';

export const NIGHT = 0x101a30;
const LIGHT = 0xffcb68;
const LIGHT_RADIUS = LANTERN_RADIUS + 90;
export const WHEEL_RADIUS = 20;
export const STRING_LENGTH = 78;
export const TASSEL_LENGTH = 62;
export const CANDLE = { left: 95, right: 655, top: 292, bottom: 372 };

type Art = GameObjects.Graphics;
type Point = readonly [x: number, y: number];

export interface PaperRing {
  readonly inner: number;
  readonly width: number;
  readonly start: number;
  readonly notches: number;
  readonly pair: number | null;
  readonly isChosen: boolean;
  readonly isHeld: boolean;
}

export interface Beam {
  readonly start: number;
  readonly end: number;
}

const GLOW = 0xd9682a;
const STRING = 0x8a6a4c;
const RIM = 0xfffae6;
const EDGE = 0x3b2116;
const BRASS = 0xd9a93a;
const HELD = 0xffb84d;
const STAR = 0x9fb2d8;
const PLAIN_PAPER = [0xe09a52, 0xb06c35];
const PAIR_PAPERS = [
  [0xa04a35, 0x74301f],
  [0xf2cf8c, 0xd0a458],
];
const PAIR_MARKS = [0xffe9b8, 0x39502b];
const MARK_EVERY_NOTCHES = 3;
const STARS = 90;
const SKY = { left: -900, top: -300, width: 2550, height: 1950 };

export function drawNight(scene: Scene) {
  const art = scene.add.graphics();
  for (let star = 1; star <= STARS; star++) {
    const x = SKY.left + ((star * 0.618034) % 1) * SKY.width;
    const y = SKY.top + ((star * 0.754878) % 1) * SKY.height;
    art.fillStyle(STAR, 0.25 + (star % 4) * 0.12).fillCircle(x, y, 1.5 + (star % 3));
  }
}

export function drawHanging(art: Art) {
  const top = -LANTERN_RADIUS;
  art.lineStyle(4, STRING).lineBetween(0, top - STRING_LENGTH, 0, top + 20);
  art.fillStyle(BRASS).fillCircle(0, top - 12, 9);
  for (const strand of [-2, -1, 0, 1, 2]) {
    art.lineStyle(4, 0xa8452f).lineBetween(strand * 2, -top + 14, strand * 6, -top + TASSEL_LENGTH);
  }
  art.fillStyle(BRASS).fillCircle(0, -top + 12, 9);
}

export function drawGlow(art: Art, brightness: number) {
  art.fillRadialGradient(0, 0, MOTH_RADIUS, LIGHT_RADIUS + 120, [
    { color: GLOW, alpha: 0.38 * brightness },
    { color: GLOW, alpha: 0 },
  ]);
  art.fillCircle(0, 0, LIGHT_RADIUS + 120);
}

export function drawBeams(art: Art, beams: Beam[], rings: number, brightness: number) {
  const softly = (spread: number, strength: number) => {
    art.fillRadialGradient(0, 0, 0, LIGHT_RADIUS, [
      { color: 0xffefb4, alpha: strength },
      { color: LIGHT, alpha: strength, offset: 0.7 },
      { color: LIGHT, alpha: 0 },
    ]);
    beams.forEach(({ start, end }, ring) => {
      const isOut = ring === rings - 1;
      const radius = isOut ? LIGHT_RADIUS : MOTH_RADIUS + (ring + 1) * ringWidth(rings);
      art.slice(0, 0, radius, start - spread, end + spread).fillPath();
    });
  };
  softly(0.05, 0.4 * brightness);
  softly(0, 0.9 * brightness);
  art.fillStyle(0xfff2c2, brightness).fillCircle(0, 0, MOTH_RADIUS);
}

export function drawRing(art: Art, ring: PaperRing) {
  const { inner, width, start, notches, pair, isChosen, isHeld } = ring;
  const middle = inner + width / 2;
  const outer = inner + width;
  const end = start + notches * NOTCH_ANGLE;
  const rim = isChosen ? 7 : 3;
  const [lit, shaded] = pair === null ? PLAIN_PAPER : PAIR_PAPERS[pair]!;
  strokeArc(art.lineStyle(width, isChosen ? RIM : EDGE), middle, start, end);
  art.lineRadialGradient(width - 2 * rim, 0, 0, inner, outer, [lit!, shaded!]);
  strokeArc(art, middle, start + rim / middle, end - rim / middle);
  if (isHeld) {
    art.lineStyle(width - 2 * rim, HELD, 0.35);
    strokeArc(art, middle, start + rim / middle, end - rim / middle);
  }
  for (let notch = 1; notch < notches; notch++) {
    const angle = start + notch * NOTCH_ANGLE;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    art.lineStyle(2, EDGE, 0.35);
    art.lineBetween(x * (inner + rim), y * (inner + rim), x * (outer - rim), y * (outer - rim));
  }
  if (pair === null) return;
  for (let notch = 1.5; notch < notches - 1; notch += MARK_EVERY_NOTCHES) {
    drawMark(art, pair, middle, start + notch * NOTCH_ANGLE);
  }
}

export function drawWheel(art: Art, below: number, turned: number) {
  const teeth = 9;
  const corners = Array.from({ length: teeth * 4 }, (_, corner): Point => {
    const angle = turned + (corner / (teeth * 4)) * 2 * Math.PI;
    const radius = corner % 4 < 2 ? WHEEL_RADIUS - 2 : WHEEL_RADIUS - 7;
    return [radius * Math.cos(angle), below + radius * Math.sin(angle)];
  });
  art.fillStyle(EDGE).fillCircle(0, below, WHEEL_RADIUS);
  fillShape(art.fillStyle(BRASS), corners);
  art.fillStyle(EDGE).fillCircle(0, below, 4);
}

export function drawCandle(art: Art, left: number, flicker: number, size: number) {
  const { left: x, right, bottom } = CANDLE;
  const top = bottom - 30;
  const end = x + 24 + (right - x - 48) * left;
  art.fillStyle(0x2a3754).fillRoundedRect(x + 12, top + 8, right - x - 24, 14, 7);
  art.fillLinearGradient(0, top, 0, bottom, [0xfff6df, 0xd9c49a]);
  art.fillRoundedRect(x + 8, top, end - x - 8, 26, 6);
  art.fillStyle(BRASS).fillRoundedRect(x, top - 6, 18, 38, 5);
  art.lineStyle(4, EDGE).lineBetween(end - 8, top + 4, end - 8, top - 6);
  const flame = (scale: number, colour: number) => {
    const at = (across: number, up: number): Point => [
      end - 8 + across * scale * size + (flicker * up) / 40,
      top - 2 - up * scale * size,
    ];
    const outline = [at(0, 0), at(-11, 8), at(-10, 20), at(0, 44), at(10, 20), at(11, 8)];
    fillShape(art.fillStyle(colour), outline);
  };
  flame(1, 0xf59a3a);
  flame(0.6, 0xfff0b0);
}

export function fillShape(art: Art, corners: readonly Point[]) {
  art.beginPath();
  corners.forEach(([x, y], corner) => (corner === 0 ? art.moveTo(x, y) : art.lineTo(x, y)));
  art.closePath().fillPath();
}

function strokeArc(art: Art, radius: number, start: number, end: number) {
  art.beginPath().arc(0, 0, radius, start, end).strokePath();
}

function drawMark(art: Art, pair: number, radius: number, angle: number) {
  const along = Array.from({ length: 13 }, (_, step) => (step / 12) * Math.PI);
  const moon = [
    ...along.map((turn): Point => [16 * Math.sin(turn), -16 * Math.cos(turn)]),
    ...along.map((turn): Point => [6 * Math.sin(turn), 16 * Math.cos(turn)]),
  ];
  const leaf = [
    ...along.map((turn): Point => [9 * Math.sin(turn), -19 * Math.cos(turn)]),
    ...along.map((turn): Point => [-9 * Math.sin(turn), 19 * Math.cos(turn)]),
  ];
  art.save();
  art.translateCanvas(radius * Math.cos(angle), radius * Math.sin(angle));
  art.rotateCanvas(angle + (pair === 0 ? 0 : Math.PI / 4));
  fillShape(art.fillStyle(PAIR_MARKS[pair]!), pair === 0 ? moon : leaf);
  if (pair === 1) art.lineStyle(2, PAIR_PAPERS[1]![0]!).lineBetween(0, -12, 0, 24);
  art.restore();
}
