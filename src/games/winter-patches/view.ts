import type { Scene } from 'phaser';
import { outlineOf } from '../../logic/winter-patches/outline';
import { sizeOf, type Piece, type Place } from '../../logic/winter-patches/pieces';
import { SIDE, type Square } from '../../logic/winter-patches/quilt';
import type { Laid, Marks, Phase, Round } from '../../logic/winter-patches/round';
import { cutFree, placesIn, type CutFree } from '../../logic/winter-patches/strips';
import type { Happening, OfferIndex } from '../../logic/winter-patches/turn';
import {
  bakeCloths,
  clothKey,
  drawFinishing,
  drawKnot,
  drawMark,
  drawMisfit,
  drawSeam,
  drawShadow,
  drawSign,
  drawStrand,
  isCloth,
  linenKey,
  sizeFor,
  type Box,
} from './cloth';
import { createLayer, type Layer } from './layer';
import { AROUND, drawHem, drawPlate, drawTable } from './room';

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
const QUILT_BOX: Box = {
  left: QUILT.x,
  right: QUILT.x + QUILT.size,
  top: QUILT.y,
  bottom: QUILT.y + QUILT.size,
};
const VEIL = 0x120804;
const VEILED = 0.62;
const LAST_OFFERS_DIMMED = 0.75;
const MISFIT = 0.55;

const MOVING_MS = 400;
const LAYING = [0, 150] as const;
const COUNTING = [0, 220] as const;
const OFFERING = [100, 300] as const;
const GOING_BACK = [0, 220] as const;
const SLIDING = [70, MOVING_MS] as const;
const LOOSENING = [120, MOVING_MS] as const;
const TYING = [100, MOVING_MS] as const;
const SHOWING_SIGN = [200, MOVING_MS] as const;
const ENDING = [0, MOVING_MS] as const;

const PICTURE = { x: 123, y: 1030, square: 72 } as const;
const PICTURE_SQUARES = ['s..00..', '222..22', '.1k..11'];
const PICTURE_LETTERS: Record<string, Square> = {
  '0': 0,
  '1': 1,
  '2': 2,
  k: 'knot',
  '.': null,
  s: null,
};

export interface Held {
  readonly offer: OfferIndex;
  readonly corner: Place;
}

export interface Drawn {
  readonly picture: Box | null;
  readonly patches: Box | null;
  readonly strips: Box | null;
  readonly offers: Box | null;
  readonly held: Box | null;
  readonly offersAlpha: number;
  readonly veil: number;
  readonly woolOnQuilt: number;
  readonly woolPulled: number;
  readonly moving: readonly string[];
}

export interface View {
  draw(round: Round, held: Held | null, marks: Marks | null): void;
  follow(before: Round, laid: Laid, from: Held | null): void;
  step(elapsedMs: number): boolean;
  isEnding(): boolean;
  drawn(): Drawn;
}

interface Standing {
  readonly corner: Place;
  readonly square: number;
}

interface Movement {
  readonly happened: readonly Happening[];
  readonly cut: CutFree;
  readonly from: Held | null;
  readonly isLast: boolean;
  ageMs: number;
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
  const { corner, square } = isHeld
    ? { corner: held.corner, square: SQUARE }
    : placeInOffer(piece, offer, phase);
  return piece.cells.map(({ x, y }) => boxOf(corner.x + x * square, corner.y + y * square, square));
}

export function createView(scene: Scene): View {
  bakeCloths(scene);
  drawTable(scene);
  const picture = drawPicture(scene);
  const hem = scene.add.graphics();
  drawHem(hem, QUILT_BOX);
  const linen = scene.add
    .tileSprite(QUILT.x, QUILT.y, QUILT.size, QUILT.size, linenKey(SQUARE))
    .setOrigin(0);
  const quilt = createLayer(scene);
  const offers = createLayer(scene);
  const strips = createLayer(scene);
  const lifted = createLayer(scene);
  const veil = scene.add
    .rectangle(AROUND.left, AROUND.top, AROUND.width, AROUND.height, VEIL, VEILED)
    .setOrigin(0);
  const plate = drawPlate(scene, PLATE_BOX);
  const layers = [quilt, strips, offers, lifted];

  let round: Round;
  let held: Held | null = null;
  let marks: Marks | null = null;
  let movements: Movement[] = [];

  const latest = (type: Happening['type'], matches: (happening: Happening) => boolean) =>
    movements.find(({ happened }) =>
      happened.some((happening) => happening.type === type && matches(happening)),
    );

  const refusalOf = ({ id }: Piece) =>
    latest('refused', (happening) => 'piece' in happening && happening.piece.id === id);

  const paintQuilt = () => {
    const { table, phase } = round;
    table.quilt.forEach((row, y) =>
      row.forEach((square, x) => {
        if (square === null) return;
        const isHere = ({ squares }: Happening) =>
          squares.some((place) => place.x === x && place.y === y);
        const box = squareBox({ x, y });
        if (isCloth(square)) {
          const pressed = shareOf(latest('laid', isHere), LAYING);
          quilt.add(clothKey('patch', square, SQUARE), grown(box, 1 + 0.18 * (1 - pressed)));
          return;
        }
        const tied = shareOf(latest('knot', isHere), TYING);
        if (tied < 1) drawSign(quilt.pen, box, 1, 0, 1 - tied);
        drawKnot(quilt.pen, box, tied);
      }),
    );
    if (phase === 'over') return;
    const counting = latest('laid', () => true);
    const isMoved = counting?.happened.some(({ type }) => type === 'signMoved');
    const share = shareOf(counting, isMoved ? SHOWING_SIGN : COUNTING);
    if (isMoved && share === 0) return;
    const box = squareBox(table.sign);
    drawSign(quilt.pen, box, table.piecesToKnot, isMoved ? 0 : 1 - share, isMoved ? share : 1);
  };

  const paintCut = (movement: Movement) => {
    const away = shareOf(movement, SLIDING) ** 2 * (QUILT.size + 2 * SQUARE);
    for (const { line, squares } of movement.cut.strips) {
      const places = placesIn(line);
      const [right, down] = line.along === 'row' ? [away, 0] : [0, -away];
      drawShadow(strips.under, places, { x: QUILT.x + right, y: QUILT.y + down }, SQUARE);
      squares.forEach((square, nth) => {
        const { left, top } = squareBox(places[nth]!);
        const box = boxOf(left + right, top + down, SQUARE);
        if (square === 'knot') drawKnot(strips.pen, box);
        else if (square !== null) strips.add(clothKey('patch', square, SQUARE), box);
      });
    }
    const pulled = shareOf(movement, LOOSENING);
    for (const { knot, line } of movement.cut.strands) {
      const isRow = line.along === 'row';
      const beside = isRow ? { x: knot.x, y: line.index } : { x: line.index, y: knot.y };
      const end = isRow
        ? { x: knot.x + pulled * SIDE, y: line.index }
        : { x: line.index, y: knot.y - pulled * SIDE };
      const way = [knot, beside, end].map((place) => middleOf(squareBox(place)));
      drawStrand(strips.pen, way, SQUARE);
      drawKnot(strips.pen, squareBox(knot), 1 - pulled);
    }
  };

  const paintPiece = (layer: Layer, piece: Piece, { corner, square }: Standing, alpha = 1) => {
    const key = clothKey('swatch', piece.pattern, sizeFor(square));
    if (alpha === 1) drawShadow(layer.under, piece.cells, corner, square);
    for (const { x, y } of piece.cells)
      layer.add(key, boxOf(corner.x + x * square, corner.y + y * square, square), alpha);
    drawSeam(layer.pen, outlineOf(piece.cells), corner, square, piece.pattern, alpha);
  };

  const paintOffer = (offer: OfferIndex) => {
    const piece = round.table.offers[offer];
    const settled = placeInOffer(piece, offer, round.phase);
    const ending = movements.find(({ isLast }) => isLast);
    if (ending) {
      const from = placeInOffer(piece, offer, 'playing');
      paintPiece(offers, piece, between(from, settled, shareOf(ending, ENDING)));
      return;
    }
    const back = refusalOf(piece);
    if (back?.from && shareOf(back, GOING_BACK) < 1) {
      const from = { corner: back.from.corner, square: SQUARE };
      paintPiece(lifted, piece, between(from, settled, shareOf(back, GOING_BACK)));
      return;
    }
    const isOffered = (happening: Happening) => isOf(happening, offer);
    const share = shareOf(latest('laid', isOffered), OFFERING);
    if (share === 0) return;
    const { across, down } = sizeOf(piece);
    const middle = {
      x: settled.corner.x + (across * settled.square) / 2,
      y: settled.corner.y + (down * settled.square) / 2,
    };
    paintPiece(offers, piece, between({ corner: middle, square: 0 }, settled, share));
  };

  const paintHeld = ({ offer, corner }: Held) => {
    const refused = refusalOf(round.table.offers[offer]);
    const left = refused && !refused.from ? 1 - shareOf(refused, GOING_BACK) : 0;
    const shaken = { x: corner.x + 16 * left * Math.sin(left * 6 * Math.PI), y: corner.y };
    const isMisfit = round.markShown && !marks;
    const standing = { corner: shaken, square: SQUARE };
    paintPiece(lifted, round.table.offers[offer], standing, isMisfit ? MISFIT : 1);
    if (isMisfit) drawMisfit(lifted.pen, round.table.offers[offer].cells, shaken, SQUARE);
    if (!marks) return;
    for (const line of marks.lines) drawFinishing(lifted.pen, placesIn(line), QUILT, SQUARE);
    drawMark(lifted.pen, marks.squares, QUILT, SQUARE);
  };

  const paint = () => {
    const { phase } = round;
    const isLaidOut = phase !== 'ready';
    for (const layer of layers) layer.clear();
    picture.root.setVisible(!isLaidOut);
    for (const part of [hem, linen]) part.setVisible(isLaidOut);
    for (const part of [veil, plate]) part.setVisible(phase === 'paused');
    if (!isLaidOut) return;
    const ended =
      phase === 'over'
        ? shareOf(
            movements.find(({ isLast }) => isLast),
            ENDING,
          )
        : 0;
    offers.root.setAlpha(1 - (1 - LAST_OFFERS_DIMMED) * ended);
    paintQuilt();
    movements.forEach(paintCut);
    for (const offer of OFFER_INDICES) if (offer !== held?.offer) paintOffer(offer);
    if (held) paintHeld(held);
  };

  return {
    draw(nextRound, nextHeld, nextMarks) {
      [round, held, marks] = [nextRound, nextHeld, nextMarks];
      paint();
    },
    follow(before, { round: after, happened }, from) {
      if (happened.length === 0) return;
      const cut = cutFree(before.table.quilt, happened);
      movements.unshift({ happened, cut, from, isLast: after.phase === 'over', ageMs: 0 });
    },
    step(elapsedMs) {
      if (movements.length === 0 || round.phase === 'paused') return false;
      for (const movement of movements) movement.ageMs += elapsedMs;
      movements = movements.filter(({ ageMs }) => ageMs < MOVING_MS);
      paint();
      return true;
    },
    isEnding: () => movements.some(({ isLast }) => isLast),
    drawn: () => ({
      picture: picture.drawn(),
      patches: quilt.drawn(),
      strips: strips.drawn(),
      offers: offers.drawn(),
      held: lifted.drawn(),
      offersAlpha: offers.root.alpha,
      veil: veil.visible ? veil.fillAlpha : 0,
      woolOnQuilt: quilt.pen.commandBuffer.length,
      woolPulled: strips.pen.commandBuffer.length,
      moving: movements.flatMap(({ happened }) => happened.map(({ type }) => type)),
    }),
  };
}

function drawPicture(scene: Scene): Layer {
  const layer = createLayer(scene);
  const { x, y, square: size } = PICTURE;
  const boxAt = (at: Place) => boxOf(x + at.x * size, y + at.y * size, size);
  const end = boxAt({ x: SIDE - 1, y: PICTURE_SQUARES.length - 1 });
  drawHem(layer.under, { left: x, top: y, right: end.right, bottom: end.bottom });
  PICTURE_SQUARES.forEach((row, down) =>
    [...row].forEach((letter, across) => {
      const box = boxAt({ x: across, y: down });
      const square = PICTURE_LETTERS[letter]!;
      layer.add(isCloth(square) ? clothKey('patch', square, size) : linenKey(size), box);
      if (square === 'knot') drawKnot(layer.pen, box);
      if (letter === 's') drawSign(layer.pen, box, 3);
    }),
  );
  const row = placesIn({ along: 'row', index: 1, singlePattern: true });
  drawFinishing(layer.pen, row, PICTURE, size);
  drawMark(layer.pen, row.slice(3, 5), PICTURE, size);
  const piece = createLayer(scene);
  layer.root.add(piece.root);
  const corner = { x: x + 3.3 * size, y: y + 0.45 * size };
  const cells = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  drawShadow(piece.under, cells, corner, size);
  for (const cell of cells)
    piece.add(clothKey('swatch', 2, size), boxOf(corner.x + cell.x * size, corner.y, size));
  drawSeam(piece.pen, outlineOf(cells), corner, size, 2);
  return layer;
}

function shareOf(movement: Movement | undefined, [from, to]: readonly [number, number]): number {
  return movement ? Math.max(0, Math.min(1, (movement.ageMs - from) / (to - from))) : 1;
}

function isOf(happening: Happening, offer: OfferIndex): boolean {
  return 'offer' in happening && happening.offer === offer;
}

function between(from: Standing, to: Standing, share: number): Standing {
  const at = (one: number, other: number) => one + (other - one) * share;
  return {
    corner: { x: at(from.corner.x, to.corner.x), y: at(from.corner.y, to.corner.y) },
    square: at(from.square, to.square),
  };
}

function grown({ left, right, top, bottom }: Box, by: number): Box {
  const more = ((right - left) * (by - 1)) / 2;
  return { left: left - more, right: right + more, top: top - more, bottom: bottom + more };
}

function middleOf({ left, right, top, bottom }: Box): Place {
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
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

function placeInOffer(piece: Piece, offer: OfferIndex, phase: Phase): Standing {
  const { across, down } = sizeOf(piece);
  const { left, right, top, bottom } = offerBox(offer, phase);
  const { square } = offersIn(phase);
  const corner = {
    x: (left + right - across * square) / 2,
    y: (top + bottom - down * square) / 2,
  };
  return { corner, square };
}
