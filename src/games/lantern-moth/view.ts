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
  WHEEL_RADIUS,
  type Beam,
} from './paper';

export const MIDDLE = { x: 375, y: 790 };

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
  readonly rings: Box[];
  readonly wheels: Box[];
  readonly candle: Box[];
  readonly drawnNotches: number[];
  readonly wingBeat: number;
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
const { Wrap } = PhaserMath.Angle;

export function createLanternView(scene: Scene): LanternView {
  drawNight(scene);
  const lanternArt = scene.add.graphics({ x: MIDDLE.x, y: MIDDLE.y });
  const candleArt = scene.add.graphics();
  const moth = createMoth(scene, MIDDLE.x, MIDDLE.y);
  const shade = scene.add.rectangle(MIDDLE.x, MIDDLE.y, 4000, 4000, NIGHT);
  let drawnAngles: number[] = [];
  let wingBeat = 0;
  let flickerMs = 0;

  const anglesOf = ({ rings }: Lantern) =>
    rings.map(({ gapStart }, ring) => drawnAngles[ring] ?? gapStart * NOTCH_ANGLE);

  return {
    advance(round, held, elapsedMs) {
      if (round.phase !== 'playing') return;
      const { lantern, candleMs, flightMs } = round;
      const share = 1 - Math.exp(-elapsedMs / RING_SETTLES_MS);
      drawnAngles = anglesOf(lantern).map((drawn, ring) => {
        const { gapStart, partner } = lantern.rings[ring]!;
        const lean =
          held?.ring === ring ? held.restAngle : held?.ring === partner ? -held!.restAngle : 0;
        return drawn + Wrap(gapStart * NOTCH_ANGLE + lean - drawn) * share;
      });
      const beatsPerSecond = flightMs > 0 ? 9 : 8 - 6 * (candleMs / FULL_CANDLE_MS);
      wingBeat += (elapsedMs / 1000) * beatsPerSecond * 2 * Math.PI;
      flickerMs += elapsedMs;
    },
    draw(round, isHeld) {
      const { phase, lantern, chosen, candleMs, overForMs } = round;
      const isOver = phase === 'over';
      const goneOut = isOver ? Math.min(1, overForMs / GOES_OUT_MS) : 0;
      const pulse = candleMs < LAST_SECONDS_MS ? (candleMs % 1000) / 1000 : 1;
      const brightness = (0.5 + 0.5 * pulse) * (1 - goneOut);
      const angles = anglesOf(lantern);
      const width = ringWidth(lantern.rings.length);
      lanternArt.clear().setVisible(phase !== 'ready');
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
          isChosen: ring === chosen,
          isHeld: isHeld && ring === chosen,
        }),
      );
      wheelsOf(lantern).forEach(({ below, ring }) =>
        drawWheel(lanternArt, below, (angles[ring]! * below) / WHEEL_RADIUS),
      );
      candleArt.clear().setVisible(phase === 'playing' || phase === 'paused');
      const flicker = 5 * Math.sin(flickerMs / 130) + 2 * Math.sin(flickerMs / 47);
      drawCandle(candleArt, candleMs / FULL_CANDLE_MS, flicker, 0.7 + 0.3 * pulse);
      placeMoth(moth, round, wingBeat);
      shade.setVisible(phase === 'paused' || isOver).setAlpha(isOver ? 0.75 * goneOut : 0.6);
    },
    places(round) {
      const { lantern, phase } = round;
      const shared = {
        drawnNotches: anglesOf(lantern).map((angle) => angle / NOTCH_ANGLE),
        wingBeat,
      };
      if (phase === 'ready') return { ...shared, rings: [], wheels: [], candle: [] };
      const width = ringWidth(lantern.rings.length);
      return {
        ...shared,
        rings: lantern.rings.map((_, ring) =>
          around(MIDDLE.x, MIDDLE.y, MOTH_RADIUS + (ring + 1) * width),
        ),
        wheels: wheelsOf(lantern).map(({ below }) =>
          around(MIDDLE.x, MIDDLE.y + below, WHEEL_RADIUS),
        ),
        candle: candleArt.visible ? [CANDLE] : [],
      };
    },
  };
}

function beamsOf({ gap }: Lantern, angles: number[]): Beam[] {
  const beams: Beam[] = [];
  const wide = gap * NOTCH_ANGLE;
  let start = angles[0]!;
  let end = start + wide;
  for (const angle of angles) {
    const gapStart = start + Wrap(angle - start);
    start = Math.max(start, gapStart);
    end = Math.min(end, gapStart + wide);
    if (end <= start) break;
    beams.push({ start: TOP + start, end: TOP + end });
  }
  return beams;
}

function placeMoth({ body, beat }: Moth, { phase, lantern, flightMs }: Round, wingBeat: number) {
  const flown = flightMs > 0 ? 1 - flightMs / FLIGHT_MS : 0;
  const way = flightMs > 0 ? wayOut(lantern) : TOP;
  const far = flown ** 1.4 * FLIGHT_LENGTH;
  const sway = Math.sin(flown * 3 * Math.PI) * 14;
  body
    .setPosition(
      MIDDLE.x + Math.cos(way) * far - Math.sin(way) * sway,
      MIDDLE.y + Math.sin(way) * far + Math.cos(way) * sway,
    )
    .setRotation(Wrap(way - TOP) * Math.min(1, flown * 5))
    .setScale(1 + 0.4 * flown)
    .setVisible(phase !== 'ready');
  beat(wingBeat);
}

function wayOut(lantern: Lantern): number {
  let x = 0;
  let y = 0;
  lightReach(lantern).forEach((reach, notch) => {
    if (reach < lantern.rings.length) return;
    x += Math.cos(TOP + (notch + 0.5) * NOTCH_ANGLE);
    y += Math.sin(TOP + (notch + 0.5) * NOTCH_ANGLE);
  });
  return Math.atan2(y, x);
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
