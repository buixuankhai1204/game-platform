import type { GameObjects, Scene } from 'phaser';
import {
  LANTERN_RADIUS,
  MOTH_RADIUS,
  NOTCH_ANGLE,
  ringWidth,
} from '../../logic/lantern-moth/dragging';
import { lightReach, NOTCHES, type Lantern } from '../../logic/lantern-moth/lantern';
import { FLIGHT_MS, FULL_CANDLE_MS, type Round } from '../../logic/lantern-moth/round';

export const MIDDLE = { x: 375, y: 790 };

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Places {
  readonly rings: Box[];
  readonly wheels: Box[];
  readonly candle: Box[];
}

export interface LanternView {
  draw(round: Round, isHeld: boolean): void;
  places(round: Round): Places;
}

const NIGHT = 0x18212f;
const LIGHT = 0xffdf8a;
const PAPER = 0xb9793f;
const HELD_PAPER = 0xdc9a55;
const RIM = 0xfff6dc;
const EDGE = 0x4a2f1c;
const BRASS = 0xe0b13c;
const PAIR_PAPERS = [0x9c4f4a, 0x4a7a72];
const HELD_PAIR_PAPERS = [0xc46a62, 0x64a094];
const WAX = 0xf4ead2;
const WING = 0x8c7a68;
const BODY = 0x40342b;

const TOP = -Math.PI / 2;
const RIM_WIDTH = 7;
const LIGHT_RADIUS = LANTERN_RADIUS + 40;
const FLIGHT_LENGTH = LANTERN_RADIUS + 130;
const WHEEL_RADIUS = 17;
const MARK_EVERY_NOTCHES = 3;
const CANDLE = { left: 95, right: 655, top: 320, bottom: 364 };
const FLAME_RADIUS = 20;

export function createLanternView(scene: Scene): LanternView {
  const lanternArt = scene.add.graphics({ x: MIDDLE.x, y: MIDDLE.y });
  const candleArt = scene.add.graphics();
  const moth = scene.add.container(MIDDLE.x, MIDDLE.y, [
    scene.add.ellipse(-16, -8, 30, 24, WING),
    scene.add.ellipse(16, -8, 30, 24, WING),
    scene.add.ellipse(-12, 12, 22, 18, WING),
    scene.add.ellipse(12, 12, 22, 18, WING),
    scene.add.ellipse(0, 0, 10, 38, BODY),
  ]);
  return {
    draw(round, isHeld) {
      const isLit = round.phase === 'playing' || round.phase === 'paused';
      lanternArt.clear().setVisible(round.phase !== 'ready');
      candleArt.clear().setVisible(isLit);
      moth.setVisible(isLit);
      if (isLit) drawLight(lanternArt, round.lantern);
      drawRings(lanternArt, round, isHeld);
      drawWheels(lanternArt, round.lantern);
      if (round.phase !== 'playing') {
        lanternArt.fillStyle(NIGHT, isLit ? 0.6 : 0.8).fillCircle(0, 0, LIGHT_RADIUS + 5);
      }
      drawCandle(candleArt, round.candleMs / FULL_CANDLE_MS);
      placeMoth(moth, round);
    },
    places(round) {
      if (round.phase === 'ready') return { rings: [], wheels: [], candle: [] };
      const width = ringWidth(round.lantern.rings.length);
      return {
        rings: round.lantern.rings.map((_, ring) =>
          around(MIDDLE.x, MIDDLE.y, MOTH_RADIUS + (ring + 1) * width),
        ),
        wheels: wheelsOf(round.lantern).map((below) =>
          around(MIDDLE.x, MIDDLE.y + below, WHEEL_RADIUS),
        ),
        candle: candleArt.visible ? [CANDLE] : [],
      };
    },
  };
}

function drawLight(art: GameObjects.Graphics, lantern: Lantern) {
  const width = ringWidth(lantern.rings.length);
  art.fillStyle(LIGHT).fillCircle(0, 0, MOTH_RADIUS);
  lightReach(lantern).forEach((reach, notch) => {
    if (reach === 0) return;
    const isOut = reach === lantern.rings.length;
    const radius = isOut ? LIGHT_RADIUS : MOTH_RADIUS + reach * width;
    art.slice(0, 0, radius, angleAt(notch), angleAt(notch + 1.05)).fillPath();
  });
}

function drawRings(art: GameObjects.Graphics, { lantern, chosen }: Round, isHeld: boolean) {
  const { rings, gap } = lantern;
  const width = ringWidth(rings.length);
  rings.forEach(({ gapStart, partner }, ring) => {
    const radius = MOTH_RADIUS + (ring + 0.5) * width;
    const rimAngle = RIM_WIDTH / radius;
    const start = angleAt(gapStart + gap);
    const end = angleAt(gapStart + NOTCHES);
    const pair = partner === null ? null : pairOf(lantern, ring);
    const isLitUp = isHeld && ring === chosen;
    const pairPapers = isLitUp ? HELD_PAIR_PAPERS : PAIR_PAPERS;
    const paper = pair === null ? (isLitUp ? HELD_PAPER : PAPER) : pairPapers[pair]!;
    strokeArc(art, radius, start, end, width, ring === chosen ? RIM : EDGE);
    strokeArc(art, radius, start + rimAngle, end - rimAngle, width - 2 * RIM_WIDTH, paper);
    if (pair !== null) drawMarks(art, radius, gapStart + gap, gapStart + NOTCHES, pair);
  });
}

function strokeArc(
  art: GameObjects.Graphics,
  radius: number,
  start: number,
  end: number,
  width: number,
  colour: number,
) {
  art.lineStyle(width, colour).beginPath().arc(0, 0, radius, start, end).strokePath();
}

function drawMarks(
  art: GameObjects.Graphics,
  radius: number,
  from: number,
  to: number,
  pair: number,
) {
  art.fillStyle(RIM);
  for (let notch = from + 1.5; notch < to - 1; notch += MARK_EVERY_NOTCHES) {
    const x = radius * Math.cos(angleAt(notch));
    const y = radius * Math.sin(angleAt(notch));
    if (pair === 0) art.fillCircle(x, y, 8);
    else art.fillTriangle(x, y - 12, x - 11, y + 8, x + 11, y + 8);
  }
}

function drawWheels(art: GameObjects.Graphics, lantern: Lantern) {
  for (const below of wheelsOf(lantern)) {
    art.fillStyle(EDGE).fillCircle(0, below, WHEEL_RADIUS);
    art.fillStyle(BRASS).fillCircle(0, below, WHEEL_RADIUS - 4);
    art.fillStyle(EDGE).fillCircle(0, below, 4);
  }
}

function drawCandle(art: GameObjects.Graphics, left: number) {
  const { left: x, right, top, bottom } = CANDLE;
  const length = (right - x - FLAME_RADIUS) * left;
  art.fillStyle(0x33425a).fillRect(x, top + 8, right - x, bottom - top - 16);
  art.fillStyle(WAX).fillRect(x, top + 8, length, bottom - top - 16);
  art.fillStyle(LIGHT).fillCircle(x + length, (top + bottom) / 2, FLAME_RADIUS);
}

function placeMoth(moth: GameObjects.Container, { lantern, flightMs }: Round) {
  const flown = flightMs > 0 ? 1 - flightMs / FLIGHT_MS : 0;
  const way = flightMs > 0 ? wayOut(lantern) : TOP;
  moth.setPosition(
    MIDDLE.x + Math.cos(way) * flown * FLIGHT_LENGTH,
    MIDDLE.y + Math.sin(way) * flown * FLIGHT_LENGTH,
  );
  moth.setRotation(way - TOP);
}

function wayOut(lantern: Lantern): number {
  let x = 0;
  let y = 0;
  lightReach(lantern).forEach((reach, notch) => {
    if (reach < lantern.rings.length) return;
    x += Math.cos(angleAt(notch + 0.5));
    y += Math.sin(angleAt(notch + 0.5));
  });
  return Math.atan2(y, x);
}

function firstsOfPairs({ rings }: Lantern): number[] {
  return rings.flatMap(({ partner }, ring) => (partner !== null && partner > ring ? [ring] : []));
}

function pairOf(lantern: Lantern, ring: number): number {
  return firstsOfPairs(lantern).findIndex((first) => ring === first || ring === first + 1);
}

function wheelsOf(lantern: Lantern): number[] {
  const width = ringWidth(lantern.rings.length);
  return firstsOfPairs(lantern).map((first) => MOTH_RADIUS + (first + 1) * width);
}

function angleAt(notch: number): number {
  return TOP + notch * NOTCH_ANGLE;
}

function around(x: number, y: number, radius: number): Box {
  return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
}
