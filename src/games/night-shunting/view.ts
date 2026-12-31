import { Geom, Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import type { Round } from '../../logic/night-shunting/round';
import {
  groupAtOpenEnd,
  PLACES,
  SIDINGS,
  type Colour,
  type Siding,
} from '../../logic/night-shunting/yard';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };

const YARD = { left: 50, top: 580, sidingWidth: 130, sidingHeight: 680 };
const PLACE_HEIGHT = 132;
const WAGON = { width: 92, height: 116 };
const NEXT_WAGON_Y = 498;
const TOUCH_TOP = NEXT_WAGON_Y - WAGON.height / 2;
const SIGNAL = { radius: 34, fromWagon: 96 };
const LIFTED_BY = 18;
const DIMMED = 0.3;

const TRACK_COLOUR = 0x26334a;
const BUFFER_COLOUR = 0x5a6a86;
const SIGN_COLOUR = 0x10182a;
const CHOSEN_COLOUR = 0xffffff;
const MARK_COLOUR = 0xffffff;
const FULL_COLOUR = 0xff9f1c;
const SIGNAL_COLOURS = { go: 0x1f7a4d, last: 0xc2303a };
const BAND_COLOUR = 0x0b1120;

const LIVERIES = [
  { colour: 0xf0616d, sign: 'ring' },
  { colour: 0xffd166, sign: 'triangle' },
  { colour: 0x5aa2ff, sign: 'square' },
  { colour: 0x4cc38a, sign: 'cross' },
  { colour: 0xf4f1e8, sign: 'star' },
  { colour: 0xb58aff, sign: 'bar' },
] as const;

type Sign = (typeof LIVERIES)[Colour]['sign'];

interface WagonShown {
  readonly colour: Colour;
  readonly sign: Sign;
  readonly isLifted: boolean;
  readonly place: Geom.Rectangle;
}

interface SidingShown {
  readonly place: Geom.Rectangle;
  readonly wagons: readonly WagonShown[];
}

interface YardShown {
  readonly sidings: readonly SidingShown[];
  readonly next: WagonShown | null;
  readonly signal: Geom.Rectangle | null;
  readonly mark: Geom.Rectangle | null;
}

export interface Board {
  draw(round: Round): void;
}

export function sidingAt(x: number, y: number): number | null {
  const siding = sidingPlaces().findIndex(
    ({ left, right, bottom }) => x >= left && x < right && y >= TOUCH_TOP && y < bottom,
  );
  return siding < 0 ? null : siding;
}

export function layOut({ phase, yard, mark }: Round): YardShown {
  if (phase === 'ready') return { sidings: [], next: null, signal: null, mark: null };
  const { siding, colour } = yard.next;
  const places = sidingPlaces();
  const nextX = places[siding]!.centerX;
  const signalX = nextX + (siding < SIDINGS / 2 ? SIGNAL.fromWagon : -SIGNAL.fromWagon);
  return {
    sidings: places.map((place, index) => ({
      place,
      wagons: wagonsOn(place, yard.sidings[index] ?? [], yard.chosen === index),
    })),
    next: wagonAt(nextX, NEXT_WAGON_Y, colour),
    signal:
      phase === 'over'
        ? null
        : centred(signalX, NEXT_WAGON_Y, SIGNAL.radius * 2, SIGNAL.radius * 2),
    mark: mark.isShown && phase !== 'over' ? frameAround(places[mark.siding]!) : null,
  };
}

export function createBoard(scene: Scene): Board {
  const pen = scene.add.graphics();
  const movesLeft = scene.add
    .text(0, 0, '', { ...FONT, fontSize: 48, fontStyle: 'bold' })
    .setOrigin(0.5);
  const yardMiddle = YARD.top + YARD.sidingHeight / 2;
  const band = scene.add.rectangle(WIDTH / 2, yardMiddle, WIDTH, 260, BAND_COLOUR, 0.9);
  let drawn: Round | undefined;
  return {
    draw(round) {
      const isDrawn =
        round.yard === drawn?.yard && round.phase === drawn.phase && round.mark === drawn.mark;
      if (isDrawn) return;
      drawn = round;
      const { next } = round.yard;
      const isOver = round.phase === 'over';
      const isPaused = round.phase === 'paused';
      const shown = layOut(round);
      pen.clear();
      shown.sidings.forEach(({ place, wagons }, index) => {
        drawTrack(pen, place);
        for (const wagon of wagons) {
          drawWagon(pen, wagon);
          if (wagon.isLifted) outline(pen, wagon.place, CHOSEN_COLOUR);
        }
        if (isOver && index === next.siding) outline(pen, trackIn(place), FULL_COLOUR);
      });
      if (shown.mark) outline(pen, shown.mark, MARK_COLOUR);
      if (shown.next) drawWagon(pen, shown.next);
      if (shown.next && isOver) outline(pen, shown.next.place, FULL_COLOUR);
      if (shown.signal) {
        const { centerX, centerY } = shown.signal;
        pen.fillStyle(next.movesLeft > 1 ? SIGNAL_COLOURS.go : SIGNAL_COLOURS.last);
        pen.fillCircle(centerX, centerY, SIGNAL.radius);
        movesLeft.setPosition(centerX, centerY);
      }
      movesLeft.setText(shown.signal ? `${next.movesLeft}` : '');
      band.setVisible(isPaused);
      for (const part of [pen, movesLeft]) part.setAlpha(isPaused ? DIMMED : 1);
    },
  };
}

function sidingPlaces(): Geom.Rectangle[] {
  const { left, top, sidingWidth, sidingHeight } = YARD;
  return Array.from(
    { length: SIDINGS },
    (_, siding) => new Geom.Rectangle(left + siding * sidingWidth, top, sidingWidth, sidingHeight),
  );
}

function wagonsOn(place: Geom.Rectangle, wagons: Siding, isChosen: boolean): WagonShown[] {
  const firstLifted = isChosen ? wagons.length - groupAtOpenEnd(wagons) : PLACES;
  return wagons.map((colour, index) => {
    const isLifted = index >= firstLifted;
    const y = place.bottom - (index + 0.5) * PLACE_HEIGHT - (isLifted ? LIFTED_BY : 0);
    return wagonAt(place.centerX, y, colour, isLifted);
  });
}

function wagonAt(x: number, y: number, colour: Colour, isLifted = false): WagonShown {
  const place = centred(x, y, WAGON.width, WAGON.height);
  return { colour, sign: LIVERIES[colour].sign, isLifted, place };
}

function centred(x: number, y: number, width: number, height: number): Geom.Rectangle {
  return new Geom.Rectangle(x - width / 2, y - height / 2, width, height);
}

function trackIn(place: Geom.Rectangle): Geom.Rectangle {
  return centred(place.centerX, place.centerY, place.width - 14, place.height);
}

function frameAround(place: Geom.Rectangle): Geom.Rectangle {
  return centred(place.centerX, place.centerY, place.width - 8, place.height + 8);
}

function outline(pen: GameObjects.Graphics, place: Geom.Rectangle, colour: number) {
  pen.lineStyle(8, colour).strokeRoundedRect(place.x, place.y, place.width, place.height, 14);
}

function drawTrack(pen: GameObjects.Graphics, place: Geom.Rectangle) {
  const { x, y, width, height, bottom } = trackIn(place);
  pen.fillStyle(TRACK_COLOUR).fillRoundedRect(x, y, width, height, 14);
  pen.fillStyle(BUFFER_COLOUR).fillRect(x + 12, bottom - 8, width - 24, 8);
}

function drawWagon(pen: GameObjects.Graphics, { colour, sign, place }: WagonShown) {
  pen.fillStyle(LIVERIES[colour].colour);
  pen.fillRoundedRect(place.x, place.y, place.width, place.height, 14);
  pen.fillStyle(SIGN_COLOUR).lineStyle(12, SIGN_COLOUR);
  drawSign[sign](pen, place.centerX, place.centerY);
}

const drawSign: Record<Sign, (pen: GameObjects.Graphics, x: number, y: number) => void> = {
  ring: (pen, x, y) => pen.strokeCircle(x, y, 22),
  triangle: (pen, x, y) => pen.fillTriangle(x, y - 30, x + 32, y + 24, x - 32, y + 24),
  square: (pen, x, y) => pen.fillRect(x - 24, y - 24, 48, 48),
  cross: (pen, x, y) => pen.fillRect(x - 8, y - 32, 16, 64).fillRect(x - 32, y - 8, 64, 16),
  star: (pen, x, y) => pen.fillPoints(starAround(x, y), true),
  bar: (pen, x, y) => pen.fillRect(x - 34, y - 9, 68, 18),
};

function starAround(x: number, y: number): PhaserMath.Vector2[] {
  return Array.from({ length: 10 }, (_, corner) => {
    const angle = (corner / 10) * PhaserMath.TAU - PhaserMath.PI_OVER_2;
    const reach = corner % 2 === 0 ? 36 : 15;
    return new PhaserMath.Vector2(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  });
}
