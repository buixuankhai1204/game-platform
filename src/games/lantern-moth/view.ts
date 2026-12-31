import { Math as PhaserMath, type Scene } from 'phaser';
import {
  LANTERN_RADIUS,
  MOTH_RADIUS,
  NOTCH_ANGLE,
  ringWidth,
} from '../../logic/lantern-moth/dragging';
import { lightReach, NOTCHES, type Lantern } from '../../logic/lantern-moth/lantern';
import {
  FLIGHT_MS,
  FULL_CANDLE_MS,
  LAST_SECONDS_MS,
  type Round,
} from '../../logic/lantern-moth/round';
import { createMoth, type Moth } from './moth';
import {
  CANDLE,
  drawBeams,
  drawCandle,
  drawGlow,
  drawHanging,
  drawNight,
  drawRing,
  drawWheel,
  NIGHT,
  STRING_LENGTH,
  TASSEL_LENGTH,
  WHEEL_RADIUS,
  type Beam,
} from './paper';

export const MIDDLE = { x: 375, y: 790 };
const FULL_SIZE = { ...MIDDLE, scale: 1 };
const PICTURE = { x: 375, y: 1036, scale: 0.64 };
const PICTURED_LANTERN: Lantern = {
  gap: 5,
  rings: [22, 1, 15].map((gapStart) => ({ gapStart, partner: null })),
};

export const PICTURE_TOP = topOf(PICTURE);

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface HeldRing {
  readonly ring: number;
  readonly restAngle: number;
}

export interface Places {
  readonly picture: Box[];
  readonly moth: Box;
  readonly rings: Box[];
  readonly wheels: Box[];
  readonly candle: Box[];
  readonly drawnNotches: number[];
  readonly wingBeat: number;
  readonly litRings: number;
}

export interface LanternView {
  advance(round: Round, held: HeldRing | null, elapsedMs: number): void;
  draw(round: Round, isHeld: boolean): void;
  places(round: Round): Places;
}

const TOP = -Math.PI / 2;
const FLIGHT_LENGTH = LANTERN_RADIUS + 130;
const RING_SETTLES_MS = 35;
const GOES_OUT_MS = 400;
const DIMS_BY = 0.4;
const { Wrap } = PhaserMath.Angle;

export function createLanternView(scene: Scene): LanternView {
  drawNight(scene);
  const lanternArt = scene.add.graphics();
  const candleArt = scene.add.graphics();
  const moth = createMoth(scene, MIDDLE.x, MIDDLE.y);
  const shade = scene.add.rectangle(MIDDLE.x, MIDDLE.y, 4000, 4000, NIGHT);
  let drawnAngles: number[] = [];
  let wingBeat = 0;
  let flickerMs = 0;
  let wasFlying = false;

  const anglesOf = ({ rings }: Lantern) =>
    rings.map(({ gapStart }, ring) => drawnAngles[ring] ?? restingAngle(gapStart));

  return {
    advance(round, held, elapsedMs) {
      if (round.phase !== 'playing') return;
      const { lantern, candleMs, flightMs } = round;
      const share = 1 - Math.exp(-elapsedMs / RING_SETTLES_MS);
      drawnAngles = anglesOf(lantern).map((drawn, ring) => {
        const { gapStart, partner } = lantern.rings[ring]!;
        const lean =
          held?.ring === ring ? held.restAngle : held?.ring === partner ? -held!.restAngle : 0;
        return drawn + Wrap(restingAngle(gapStart) + lean - drawn) * share;
      });
      const beatsPerSecond = flightMs > 0 ? 9 : 8 - 6 * (candleMs / FULL_CANDLE_MS);
      wingBeat += (elapsedMs / 1000) * beatsPerSecond * 2 * Math.PI;
      flickerMs += elapsedMs;
    },
    draw(round, isHeld) {
      const { phase, chosen, candleMs, flightMs, overForMs } = round;
      const isReady = phase === 'ready';
      const lantern = isReady ? PICTURED_LANTERN : round.lantern;
      const { x, y, scale } = isReady ? PICTURE : FULL_SIZE;
      if (wasFlying && flightMs === 0) drawnAngles = [];
      wasFlying = flightMs > 0;
      const isOver = phase === 'over';
      const goneOut = isOver ? Math.min(1, overForMs / GOES_OUT_MS) : 0;
      const isPulsing = candleMs < LAST_SECONDS_MS && flightMs === 0;
      const pulse = isPulsing ? (candleMs % 1000) / 1000 : 1;
      const brightness = (0.5 + 0.5 * pulse) * (1 - goneOut);
      const angles = anglesOf(lantern);
      const width = ringWidth(lantern.rings.length);
      lanternArt.clear().setPosition(x, y).setScale(scale);
      drawGlow(lanternArt, brightness);
      if (!isOver) drawHanging(lanternArt);
      drawBeams(lanternArt, beamsOf(lantern, angles), lantern.rings.length, brightness);
      angles.forEach((angle, ring) =>
        drawRing(lanternArt, {
          inner: MOTH_RADIUS + ring * width,
          width,
          start: TOP + angle + lantern.gap * NOTCH_ANGLE,
          notches: NOTCHES - lantern.gap,
          pair: pairOf(lantern, ring),
          isChosen: !isReady && ring === chosen,
          isHeld: isHeld && ring === chosen,
        }),
      );
      wheelsOf(lantern).forEach(({ below, ring }) =>
        drawWheel(lanternArt, below, (angles[ring]! * below) / WHEEL_RADIUS),
      );
      lanternArt.fillStyle(NIGHT, DIMS_BY * (1 - pulse)).fillCircle(0, 0, LANTERN_RADIUS);
      candleArt.clear().setVisible(phase === 'playing' || phase === 'paused');
      const flicker = 5 * Math.sin(flickerMs / 130) + 2 * Math.sin(flickerMs / 47);
      drawCandle(candleArt, candleMs / FULL_CANDLE_MS, flicker, 0.7 + 0.3 * pulse);
      placeMoth(moth, round, wingBeat);
      if (isReady) moth.body.setPosition(x, y).setScale(scale);
      shade.setVisible(phase === 'paused' || isOver).setAlpha(isOver ? 0.75 * goneOut : 0.6);
    },
    places(round) {
      const { lantern, phase } = round;
      const { x, y, scale } = lanternArt;
      const { body } = moth;
      const shared = {
        moth: around(body.x, body.y, MOTH_RADIUS * body.scale),
        drawnNotches: anglesOf(lantern).map((angle) => angle / NOTCH_ANGLE),
        wingBeat,
        litRings: beamsOf(lantern, anglesOf(lantern)).length,
      };
      if (phase === 'ready') {
        const { left, right } = around(x, y, LANTERN_RADIUS * scale);
        const top = topOf(lanternArt);
        const bottom = y + (LANTERN_RADIUS + TASSEL_LENGTH) * scale;
        return {
          ...shared,
          picture: [{ left, right, top, bottom }],
          rings: [],
          wheels: [],
          candle: [],
        };
      }
      const width = ringWidth(lantern.rings.length);
      return {
        ...shared,
        picture: [],
        rings: lantern.rings.map((_, ring) =>
          around(x, y, (MOTH_RADIUS + (ring + 1) * width) * scale),
        ),
        wheels: wheelsOf(lantern).map(({ below }) =>
          around(MIDDLE.x, MIDDLE.y + below, WHEEL_RADIUS),
        ),
        candle: candleArt.visible ? [CANDLE] : [],
      };
    },
  };
}

function topOf({ y, scale }: { y: number; scale: number }): number {
  return y - (LANTERN_RADIUS + STRING_LENGTH) * scale;
}

function restingAngle(gapStart: number): number {
  return gapStart * NOTCH_ANGLE;
}

function beamsOf(lantern: Lantern, angles: number[]): Beam[] {
  const beams: Beam[] = [];
  const wide = lantern.gap * NOTCH_ANGLE;
  let start = angles[0]!;
  let end = start + wide;
  for (const angle of angles.slice(0, Math.max(...lightReach(lantern)))) {
    const gapStart = start + Wrap(angle - start);
    start = Math.max(start, gapStart);
    end = Math.min(end, gapStart + wide);
    if (end <= start) break;
    beams.push({ start: TOP + start, end: TOP + end });
  }
  return beams;
}

function placeMoth({ body, beat }: Moth, { lantern, flightMs }: Round, wingBeat: number) {
  const flown = flightMs > 0 ? 1 - flightMs / FLIGHT_MS : 0;
  const own = lantern.rings.map(({ gapStart }) => restingAngle(gapStart));
  const { start, end } = beamsOf(lantern, own).at(-1)!;
  const way = flightMs > 0 ? (start + end) / 2 : TOP;
  const far = flown ** 1.4 * FLIGHT_LENGTH;
  const sway = Math.sin(flown * 3 * Math.PI) * 14;
  body
    .setPosition(
      MIDDLE.x + Math.cos(way) * far - Math.sin(way) * sway,
      MIDDLE.y + Math.sin(way) * far + Math.cos(way) * sway,
    )
    .setRotation(Wrap(way - TOP) * Math.min(1, flown * 5))
    .setScale(1 + 0.4 * flown);
  beat(wingBeat);
}

function firstsOfPairs({ rings }: Lantern): number[] {
  return rings.flatMap(({ partner }, ring) => (partner !== null && partner > ring ? [ring] : []));
}

function pairOf(lantern: Lantern, ring: number): number | null {
  const pair = firstsOfPairs(lantern).findIndex((first) => ring === first || ring === first + 1);
  return pair === -1 ? null : pair;
}

function wheelsOf(lantern: Lantern) {
  const width = ringWidth(lantern.rings.length);
  return firstsOfPairs(lantern).map((ring) => ({ ring, below: MOTH_RADIUS + (ring + 1) * width }));
}

function around(x: number, y: number, radius: number): Box {
  return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
}
