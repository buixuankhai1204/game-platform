import { Geom, type GameObjects, type Scene } from 'phaser';
import type { Round } from '../../logic/night-shunting/round';
import {
  groupAtOpenEnd,
  PLACES,
  SIDINGS,
  type Colour,
  type Siding,
} from '../../logic/night-shunting/yard';
import {
  drawTextures,
  LIGHT_RADIUS,
  LIVERIES,
  NIGHT,
  SIGNAL_RADIUS,
  WAGON,
  wagonTexture,
  type Sign,
} from './wagons';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };

const YARD = { left: 50, top: 580, sidingWidth: 130, sidingHeight: 680 };
const TRACK_BOTTOM = 1290;
const PLACE_HEIGHT = 132;
const NEXT_WAGON_Y = 498;
const SIGNAL_Y = 398;
const TOUCH_TOP = SIGNAL_Y - SIGNAL_RADIUS;
const LIFTED_BY = 18;
const SHADED = 0.72;
const LAMPS = [
  { x: 180, y: 690 },
  { x: 570, y: 900 },
  { x: 180, y: 1130 },
];

const CHOSEN_COLOUR = 0xffffff;
const MARK_COLOUR = 0xffffff;
const FULL_COLOUR = 0xff9f1c;
const BAND_COLOUR = 0x0b1120;
const POINTER = { width: 36, height: 24, gap: 12 };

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
  const places = sidingPlaces();
  const nextX = places[yard.next.siding]!.centerX;
  return {
    sidings: places.map((place, index) => ({
      place,
      wagons: wagonsOn(place, yard.sidings[index] ?? [], yard.chosen === index),
    })),
    next: wagonAt(nextX, NEXT_WAGON_Y, yard.next.colour),
    signal:
      phase === 'over' ? null : centred(nextX, SIGNAL_Y, SIGNAL_RADIUS * 2, SIGNAL_RADIUS * 2),
    mark: mark.isShown && phase !== 'over' ? frameAround(places[mark.siding]!) : null,
  };
}

export function createBoard(scene: Scene): Board {
  drawTextures(scene);
  for (const { x, y } of LAMPS) scene.add.image(x, y, 'light');
  const scenery = [
    ...sidingPlaces().map(({ centerX }) =>
      scene.add.image(centerX, TRACK_BOTTOM, 'track').setOrigin(0.5, 1),
    ),
    ...LAMPS.map(({ x, y }) => scene.add.image(x, y, 'lamp')),
  ];
  const wagons = Array.from({ length: SIDINGS * PLACES + 1 }, () =>
    scene.add.image(0, 0, wagonTexture(0)),
  );
  const signal = scene.add.image(0, 0, 'signal-go');
  const movesLeft = scene.add
    .text(0, 0, '', { ...FONT, fontSize: 48, fontStyle: 'bold' })
    .setOrigin(0.5);
  const pen = scene.add.graphics();
  const shade = scene.add.rectangle(
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH + LIGHT_RADIUS * 2,
    HEIGHT + LIGHT_RADIUS * 2,
    NIGHT,
    SHADED,
  );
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

      for (const part of scenery) part.setVisible(round.phase !== 'ready');
      const inYard = shown.sidings.flatMap((siding) => siding.wagons);
      const all = shown.next ? [...inYard, shown.next] : inYard;
      wagons.forEach((image, index) => {
        const wagon = all[index];
        image.setVisible(wagon !== undefined);
        if (!wagon) return;
        image.setTexture(wagonTexture(wagon.colour));
        image.setPosition(wagon.place.centerX, wagon.place.centerY);
      });

      pen.clear();
      if (shown.mark) drawMark(pen, shown.mark);
      const chosen = inYard.filter(({ isLifted }) => isLifted).map(({ place }) => place);
      if (chosen.length > 0) outline(pen, frameOf(chosen), CHOSEN_COLOUR);
      if (isOver && shown.next) {
        outline(pen, trackIn(shown.sidings[next.siding]!.place), FULL_COLOUR);
        outline(pen, frameOf([shown.next.place]), FULL_COLOUR);
      }

      signal.setVisible(shown.signal !== null);
      movesLeft.setText(shown.signal ? `${next.movesLeft}` : '');
      if (shown.signal) {
        signal.setTexture(next.movesLeft > 1 ? 'signal-go' : 'signal-last');
        for (const part of [signal, movesLeft]) {
          part.setPosition(shown.signal.centerX, shown.signal.centerY);
        }
      }
      shade.setVisible(isPaused);
      band.setVisible(isPaused);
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
    const y = placeY(place, index) - (isLifted ? LIFTED_BY : 0);
    return wagonAt(place.centerX, y, colour, isLifted);
  });
}

function placeY(siding: Geom.Rectangle, index: number): number {
  return siding.bottom - (index + 0.5) * PLACE_HEIGHT;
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

function frameOf(places: readonly Geom.Rectangle[]): Geom.Rectangle {
  const around = places.reduce((all, place) => Geom.Rectangle.Union(all, place));
  return Geom.Rectangle.Inflate(around, 9, 7);
}

function outline(pen: GameObjects.Graphics, place: Geom.Rectangle, colour: number) {
  const { x, y, width, height } = place;
  pen.lineStyle(14, BAND_COLOUR).strokeRoundedRect(x, y, width, height, 14);
  pen.lineStyle(7, colour).strokeRoundedRect(x - 2, y - 2, width + 4, height + 4, 16);
}

function drawMark(
  pen: GameObjects.Graphics,
  { x, y, width, height, centerX, bottom }: Geom.Rectangle,
) {
  const top = bottom + POINTER.gap;
  const { width: wide, height: high } = POINTER;
  pen.lineStyle(6, MARK_COLOUR).strokeRoundedRect(x, y, width, height, 14);
  pen.fillStyle(MARK_COLOUR);
  pen.fillTriangle(centerX, top, centerX + wide / 2, top + high, centerX - wide / 2, top + high);
}
