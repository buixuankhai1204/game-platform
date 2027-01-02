import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { placeOf } from '../../logic/breakfast-webs/hold';
import { MOST_DEW_MS } from '../../logic/breakfast-webs/morning';
import {
  HEDGE,
  isFree,
  isInReach,
  rimOfReach,
  threadsAtLimit,
} from '../../logic/breakfast-webs/reach';
import type { Round } from '../../logic/breakfast-webs/round';
import { distanceBetween, tanglesOf, type Point } from '../../logic/breakfast-webs/tangles';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const HEDGE_GREEN = '#1b2d24';
export const DROP = { x: 335, y: 100 };

const PALE = 0xf1f5ec;
const DEW = 0x9fd8f0;
const BURR = 0xffb35c;
const WOOD = 0x8a6446;
const BARK = 0xb58a62;
const GROUND = 0x1b2d24;
const KNOT_RADIUS = 14;
const HELD_RADIUS = 20;
const WRAPPING = 34;
const TWIG_LENGTH = 90;
const DROP_RADIUS = 38;
const DROP_TIP = 78;
const LAST_WEB_TOP = 280;

export interface View {
  draw(round: Round): void;
}

export function createView(scene: Scene): View {
  const pen = scene.add.graphics();
  const dew = scene.add.graphics();
  return {
    draw(round) {
      const { phase } = round;
      const isOver = phase === 'over';
      pen.clear();
      dew.clear();
      pen.setScale(isOver ? 0.5 : 1);
      pen.setPosition(isOver ? WIDTH / 4 : 0, isOver ? LAST_WEB_TOP - HEDGE.top / 2 : 0);
      if (phase === 'ready') return;
      if (!isOver) drawDew(dew, round.dewMs / MOST_DEW_MS);
      if (phase === 'paused') return;
      drawTwigs(pen, round);
      drawReach(pen, round);
      drawThreads(pen, round);
      drawKnots(pen, round);
      drawTangles(pen, round);
    },
  };
}

function drawTwigs(pen: GameObjects.Graphics, { web }: Round) {
  for (const { x, y, onTwig } of web.knots) {
    const outwards = x < WIDTH / 2 ? -TWIG_LENGTH : TWIG_LENGTH;
    if (onTwig) pen.lineStyle(12, WOOD).lineBetween(x, y, x + outwards, y - TWIG_LENGTH / 2);
  }
}

function drawReach(pen: GameObjects.Graphics, { web, hold }: Round) {
  if (!hold) return;
  const rim = vectors(rimOfReach(web, hold.knot));
  pen.fillStyle(PALE, 0.1).fillPoints(rim, true);
  pen.lineStyle(3, PALE, 0.5).strokePoints(rim, true);
  const wanted = placeOf(hold);
  if (!hold.lifts || isInReach(web, hold.knot, wanted)) return;
  pen.fillStyle(PALE);
  for (const { x, y } of placesAlong(web.knots[hold.knot]!, wanted, 18)) pen.fillCircle(x, y, 3);
  pen.lineStyle(4, PALE).strokeCircle(wanted.x, wanted.y, 12);
}

function drawThreads(pen: GameObjects.Graphics, { web, hold }: Round) {
  const tangled = new Set(tanglesOf(web).flatMap(({ first, second }) => [first, second]));
  const atLimit = hold ? threadsAtLimit(web, hold.knot) : [];
  web.threads.forEach(({ from, to }, index) => {
    const [a, b] = [web.knots[from]!, web.knots[to]!];
    const isAtLimit = atLimit.includes(index);
    if (tangled.has(index)) drawDashes(pen.lineStyle(isAtLimit ? 6 : 3, PALE, 0.75), a, b);
    else {
      pen.lineStyle(isAtLimit ? 12 : 6, PALE).lineBetween(a.x, a.y, b.x, b.y);
      pen.fillStyle(DEW);
      for (const { x, y } of placesAlong(a, b, 32)) pen.fillCircle(x, y, 7);
    }
    if (isAtLimit) drawBars(pen.lineStyle(6, PALE), a, b);
  });
}

function drawKnots(pen: GameObjects.Graphics, { web, hold, twig }: Round) {
  web.knots.forEach((knot, index) => {
    if (knot.onTwig) return drawWrapping(pen, knot, twig?.knot === index);
    const isHeld = hold?.knot === index;
    const radius = isHeld ? HELD_RADIUS : KNOT_RADIUS;
    const isHollow = isHeld && !isFree(web, index, knot);
    pen.fillStyle(isHollow ? GROUND : PALE).fillCircle(knot.x, knot.y, radius);
    pen.lineStyle(5, isHollow ? PALE : GROUND).strokeCircle(knot.x, knot.y, radius);
  });
}

function drawWrapping(pen: GameObjects.Graphics, { x, y }: Point, isTouched: boolean) {
  const square = (size: number) => pen.fillRect(x - size / 2, y - size / 2, size, size);
  pen.fillStyle(isTouched ? PALE : GROUND);
  square(WRAPPING + (isTouched ? 20 : 6));
  pen.fillStyle(BARK);
  square(WRAPPING);
}

function drawTangles(pen: GameObjects.Graphics, { web }: Round) {
  const arm = 13;
  for (const { mark } of tanglesOf(web)) {
    for (const [width, colour] of [
      [13, GROUND],
      [7, BURR],
    ] as const) {
      pen.lineStyle(width, colour);
      pen.lineBetween(mark.x - arm, mark.y - arm, mark.x + arm, mark.y + arm);
      pen.lineBetween(mark.x - arm, mark.y + arm, mark.x + arm, mark.y - arm);
    }
  }
}

function drawDew(pen: GameObjects.Graphics, share: number) {
  const top = DROP_RADIUS - share * (DROP_TIP + DROP_RADIUS);
  pen.fillStyle(DEW).fillPoints(dropBelow(top), true);
  pen.lineStyle(5, PALE).strokePoints(dropBelow(-DROP_TIP), true);
}

function dropBelow(top: number) {
  const steps = 24;
  const side = Array.from({ length: steps + 1 }, (_, i) => {
    const down = top + (i / steps) * (DROP_RADIUS - top);
    return { half: halfWidthOfDrop(down), down };
  });
  return vectors([
    ...side.map(({ half, down }) => ({ x: DROP.x + half, y: DROP.y + down })),
    ...side.reverse().map(({ half, down }) => ({ x: DROP.x - half, y: DROP.y + down })),
  ]);
}

function vectors(places: readonly Point[]) {
  return places.map(({ x, y }) => new PhaserMath.Vector2(x, y));
}

function halfWidthOfDrop(down: number): number {
  const roundFrom = -(DROP_RADIUS ** 2) / DROP_TIP;
  const halfAt = (y: number) => Math.sqrt(Math.max(0, DROP_RADIUS ** 2 - y ** 2));
  if (down >= roundFrom) return halfAt(down);
  return (halfAt(roundFrom) * (down + DROP_TIP)) / (roundFrom + DROP_TIP);
}

function drawDashes(pen: GameObjects.Graphics, from: Point, to: Point) {
  const marks = placesAlong(from, to, 12);
  for (let i = 0; i + 1 < marks.length; i += 2) {
    pen.lineBetween(marks[i]!.x, marks[i]!.y, marks[i + 1]!.x, marks[i + 1]!.y);
  }
}

function drawBars(pen: GameObjects.Graphics, from: Point, to: Point) {
  const length = distanceBetween(from, to);
  const aside = { x: (-(to.y - from.y) / length) * 16, y: ((to.x - from.x) / length) * 16 };
  for (const share of [34 / length, 1 - 34 / length]) {
    const x = from.x + share * (to.x - from.x);
    const y = from.y + share * (to.y - from.y);
    pen.lineBetween(x - aside.x, y - aside.y, x + aside.x, y + aside.y);
  }
}

function placesAlong(from: Point, to: Point, apart: number): Point[] {
  const parts = Math.max(1, Math.round(distanceBetween(from, to) / apart));
  return Array.from({ length: parts - 1 }, (_, i) => ({
    x: from.x + ((i + 1) / parts) * (to.x - from.x),
    y: from.y + ((i + 1) / parts) * (to.y - from.y),
  }));
}
