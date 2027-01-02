import type { GameObjects, Scene } from 'phaser';
import { sizeOf, type Pattern, type Piece, type Place } from '../../logic/winter-patches/pieces';
import { SIDE, type Line } from '../../logic/winter-patches/quilt';
import type { Marks, Phase, Round } from '../../logic/winter-patches/round';
import type { OfferIndex } from '../../logic/winter-patches/turn';

export const WIDTH = 750;
export const HEIGHT = 1334;

export const SQUARE = 92;
export const QUILT = { x: (WIDTH - SIDE * SQUARE) / 2, y: 160, size: SIDE * SQUARE };
const OFFER_WIDTH = 220;
const OFFERS_LEFT = (WIDTH - 3 * OFFER_WIDTH) / 2;
const OFFERS = { y: 970, height: 220, square: 40 };
const LAST_OFFERS = { y: 824, height: 100, square: 20 };
const ABOVE_FINGER = 110;
const PLATE = { width: 600, height: 300 };
const PLATE_TOP = QUILT.y + (QUILT.size - PLATE.height) / 2;
export const PLATE_BOX: Box = {
  left: (WIDTH - PLATE.width) / 2,
  right: (WIDTH + PLATE.width) / 2,
  top: PLATE_TOP,
  bottom: PLATE_TOP + PLATE.height,
};
const DIMMED = 0.35;
const LAST_OFFERS_DIMMED = 0.6;
const MISFIT = 0.55;

const LINEN = 0x4a4438;
const SEAM = 0x6d6554;
const BRIGHT = 0xfff3c4;
const WOOL = 0x2a1a2e;
const WOOL_SHINE = 0x8d6f98;
const PLATE_COLOUR = 0x0e141d;
const CLOTHS = [
  { cloth: 0xa83232, stitch: 0xffffff },
  { cloth: 0xeedfb8, stitch: 0x3a2a20 },
  { cloth: 0x3f7d4e, stitch: 0xbfe3b4 },
] as const;

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Held {
  readonly offer: OfferIndex;
  readonly corner: Place;
}

export interface View {
  draw(round: Round, held: Held | null, marks: Marks | null): void;
}

const OFFER_INDICES: readonly OfferIndex[] = [0, 1, 2];

export function offerAt({ x, y }: Place): OfferIndex | null {
  return OFFER_INDICES.find((offer) => contains(offerBox(offer, 'playing'), x, y)) ?? null;
}

export function heldAbove(finger: Place, offer: OfferIndex, piece: Piece): Held {
  const { across, down } = sizeOf(piece);
  const corner = {
    x: finger.x - (across * SQUARE) / 2,
    y: finger.y - ABOVE_FINGER - down * SQUARE,
  };
  return { offer, corner };
}

export function standingOnQuilt({ chosen, mark }: Round): Held {
  const { left, top } = squareBox(mark);
  return { offer: chosen, corner: { x: left, y: top } };
}

export function inSquares({ x, y }: Place): Place {
  return { x: (x - QUILT.x) / SQUARE, y: (y - QUILT.y) / SQUARE };
}

export function squareBox({ x, y }: Place): Box {
  return boxOf(QUILT.x + x * SQUARE, QUILT.y + y * SQUARE, SQUARE);
}

export function offerBox(offer: OfferIndex, phase: Phase): Box {
  const { y, height } = offersIn(phase);
  const left = OFFERS_LEFT + offer * OFFER_WIDTH;
  return { left, right: left + OFFER_WIDTH, top: y, bottom: y + height };
}

export function pieceBoxes({ phase, table }: Round, offer: OfferIndex, held: Held | null): Box[] {
  const piece = table.offers[offer];
  const isHeld = held?.offer === offer;
  const square = isHeld ? SQUARE : offersIn(phase).square;
  const corner = isHeld ? held.corner : cornerInOffer(piece, offer, phase);
  return piece.cells.map(({ x, y }) => boxOf(corner.x + x * square, corner.y + y * square, square));
}

export function createView(scene: Scene): View {
  const quilt = scene.add.graphics();
  const pieces = scene.add.graphics();
  const plate = scene.add
    .rectangle(WIDTH / 2, QUILT.y + QUILT.size / 2, PLATE.width, PLATE.height, PLATE_COLOUR, 0.9)
    .setStrokeStyle(4, SEAM);
  return {
    draw(round, held, marks) {
      const { phase, table } = round;
      quilt.clear();
      pieces.clear();
      plate.setVisible(phase === 'paused');
      if (phase === 'ready') return;
      quilt.setAlpha(phase === 'paused' ? DIMMED : 1);
      pieces.setAlpha({ playing: 1, paused: DIMMED, over: LAST_OFFERS_DIMMED }[phase]);
      table.quilt.forEach((row, y) =>
        row.forEach((square, x) => {
          const box = squareBox({ x, y });
          drawEmpty(quilt, box);
          if (square === 'knot') drawKnot(quilt, box);
          else if (square !== null) drawCloth(quilt, box, square);
        }),
      );
      if (phase !== 'over') drawSign(quilt, squareBox(table.sign), table.piecesToKnot);
      const heldLast = [...OFFER_INDICES].sort(
        (one, other) => Number(one === held?.offer) - Number(other === held?.offer),
      );
      for (const offer of heldLast) {
        const { pattern } = table.offers[offer];
        const isMisfit = round.markShown && offer === held?.offer && !marks;
        for (const box of pieceBoxes(round, offer, held)) {
          drawCloth(pieces, box, pattern, isMisfit ? MISFIT : 1);
          if (isMisfit) drawMisfit(pieces, box);
        }
      }
      for (const square of marks?.squares ?? []) drawMark(pieces, squareBox(square));
      for (const line of marks?.lines ?? []) drawFinishing(pieces, line);
    },
  };
}

function boxOf(left: number, top: number, size: number): Box {
  return { left, right: left + size, top, bottom: top + size };
}

function contains({ left, right, top, bottom }: Box, x: number, y: number): boolean {
  return x >= left && x < right && y >= top && y < bottom;
}

function offersIn(phase: Phase) {
  return phase === 'over' ? LAST_OFFERS : OFFERS;
}

function cornerInOffer(piece: Piece, offer: OfferIndex, phase: Phase): Place {
  const { across, down } = sizeOf(piece);
  const { left, right, top, bottom } = offerBox(offer, phase);
  const { square } = offersIn(phase);
  return {
    x: (left + right - across * square) / 2,
    y: (top + bottom - down * square) / 2,
  };
}

function drawEmpty(pen: GameObjects.Graphics, { left, top }: Box) {
  pen.fillStyle(LINEN).fillRect(left, top, SQUARE, SQUARE);
  pen.lineStyle(2, SEAM).strokeRect(left, top, SQUARE, SQUARE);
}

function drawCloth(
  pen: GameObjects.Graphics,
  { left, right, top }: Box,
  pattern: Pattern,
  alpha = 1,
) {
  const { cloth, stitch } = CLOTHS[pattern];
  const size = right - left;
  const at = (share: number) => share * size;
  pen.fillStyle(cloth, alpha).fillRect(left + 1, top + 1, size - 2, size - 2);
  pen.fillStyle(stitch, alpha).lineStyle(at(0.07), stitch, alpha);
  if (pattern === 0) {
    for (const x of [0.25, 0.5, 0.75])
      pen.lineBetween(left + at(x), top + 1, left + at(x), top + size - 1);
  } else if (pattern === 1) {
    for (const x of [0.28, 0.72])
      for (const y of [0.28, 0.72]) pen.fillCircle(left + at(x), top + at(y), at(0.09));
  } else {
    pen.lineBetween(left + at(0.25), top + at(0.25), left + at(0.75), top + at(0.75));
    pen.lineBetween(left + at(0.75), top + at(0.25), left + at(0.25), top + at(0.75));
  }
}

function drawKnot(pen: GameObjects.Graphics, { left, top }: Box) {
  const [x, y] = [left + SQUARE / 2, top + SQUARE / 2];
  pen.fillStyle(WOOL).fillCircle(x, y, 38);
  pen.lineStyle(5, WOOL_SHINE).strokeCircle(x, y, 28).strokeCircle(x, y, 12);
}

function drawSign(pen: GameObjects.Graphics, { left, top }: Box, piecesToKnot: number) {
  const [x, y] = [left + SQUARE / 2, top + SQUARE / 2];
  pen.lineStyle(5, WOOL).strokeCircle(x, y, 38);
  pen.fillStyle(BRIGHT);
  for (let loop = 0; loop < piecesToKnot; loop++) {
    const angle = (loop / piecesToKnot) * 2 * Math.PI - Math.PI / 2;
    pen.fillCircle(x + 22 * Math.cos(angle), y + 22 * Math.sin(angle), 7);
  }
}

function drawMark(pen: GameObjects.Graphics, { left, top }: Box) {
  pen.lineStyle(14, WOOL).strokeRect(left + 8, top + 8, SQUARE - 16, SQUARE - 16);
  pen.lineStyle(6, BRIGHT).strokeRect(left + 8, top + 8, SQUARE - 16, SQUARE - 16);
}

function drawMisfit(pen: GameObjects.Graphics, { left, top }: Box) {
  pen.lineStyle(5, WOOL).strokeRect(left + 4, top + 4, SQUARE - 8, SQUARE - 8);
}

function drawFinishing(pen: GameObjects.Graphics, { along, index }: Line) {
  const [x, y] = along === 'row' ? [0, index] : [index, 0];
  const [across, down] = along === 'row' ? [SIDE, 1] : [1, SIDE];
  const { left, top } = squareBox({ x, y });
  pen.lineStyle(8, BRIGHT).strokeRect(left, top, across * SQUARE, down * SQUARE);
}
