import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import type { Round } from '../../logic/market-tops/round';
import {
  BLADE_DEGREES,
  DEGREES_A_PLACE,
  GAP_REACH,
  isCounted,
  PLACES,
  standsOut,
  type Piece,
} from '../../logic/market-tops/wood';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const WORKSHOP = '#4f6068';

const AXIS = { x: WIDTH / 2, y: 640, scale: 1 };
const LAST_TOP = { x: WIDTH / 2, y: 1130, scale: 0.55 };
const AROUND = 360;
const KNOT_REACH = 8;
const LIFTED_BY = 40;
const BLADE_LENGTH = 150;
const HANDLE_WIDTH = 64;
const RAYS = [0, 47, 110, 163, 214, 271, 322];
const DIMMED = 0.35;
const GROUND_COLOUR = 0x4f6068;
const WOOD_COLOUR = 0xd9a35b;
const RAY_COLOUR = 0xb37c3c;
const KNOT_COLOUR = 0x3a1d0c;
const CHALK_COLOUR = 0xf7f3e6;
const STEEL_COLOUR = 0xc9d3d8;
const HANDLE_COLOUR = 0x7a3b22;
const EDGES = {
  rough: { colour: 0x1d0f06, thickness: 9 },
  smooth: { colour: 0xfff3cf, thickness: 4 },
  calm: { colour: 0xc08a46, thickness: 3 },
};
const SMALL_TOPS = [50, 112, 174].map((x) => ({ x, y: 75 }));

type Edge = keyof typeof EDGES;
type Arc = readonly [from: number, to: number];
type Radius = (degree: number) => number;

export interface Drawn {
  readonly edges: readonly Edge[];
  readonly ring: readonly Arc[];
  readonly knots: readonly Arc[];
  readonly crossedOut: number;
}

export interface View {
  draw(round: Round): void;
  drawn(): Drawn | null;
}

export function createView(scene: Scene): View {
  const top = scene.add.graphics();
  const chisel = scene.add.graphics();
  const losses = scene.add.graphics();
  let drawn: Drawn | null = null;
  return {
    draw(round) {
      const { phase, piece, spoilt } = round;
      for (const shape of [top, chisel, losses]) shape.clear();
      drawn = null;
      if (phase === 'ready') return;
      const { x, y, scale } = phase === 'over' ? LAST_TOP : AXIS;
      top.setPosition(x, y).setScale(scale);
      for (const shape of [top, chisel]) shape.setAlpha(phase === 'paused' ? DIMMED : 1);
      drawn = { ...drawTop(top, round), crossedOut: spoilt };
      if (phase !== 'over') drawChisel(chisel, piece, round.chisel === 'down' ? 0 : LIFTED_BY);
      drawLosses(losses, spoilt);
    },
    drawn: () => drawn,
  };
}

function drawTop(top: GameObjects.Graphics, { piece, result }: Round) {
  const { inner, outer, turned } = piece;
  const rim: Radius = (degree) => radiusAt(piece, degree);
  const band = bandsOn(top, turned);
  const ring = ringOf(piece);
  const knots = piece.knots.map((knot) => around(knot, KNOT_REACH));
  const edges = piece.wood.map((_, place) => edgeOf(piece, place));
  edges.forEach((edge, place) => {
    const { colour, thickness } = EDGES[edge];
    const arc = around(place * DEGREES_A_PLACE, DEGREES_A_PLACE / 2);
    const grain: Radius = (degree) => rim(degree) - thickness;
    band(WOOD_COLOUR, arc, () => 0, grain);
    band(colour, arc, grain, rim);
  });
  for (const ray of RAYS) {
    const beforeTheEdge: Radius = (degree) => rim(degree) - 12;
    band(RAY_COLOUR, around(ray, 0.7), () => 24, beforeTheEdge);
  }
  const chalkLine = (arc: Arc, radius: number) => {
    const [inside, outside] = [() => radius - 2, () => radius + 2];
    band(CHALK_COLOUR, arc, inside, outside);
  };
  for (const arc of ring) {
    const [inside, outside] = [() => inner, () => outer];
    band(CHALK_COLOUR, arc, inside, outside, 0.45);
    chalkLine(arc, outer);
  }
  for (const arc of knots) band(KNOT_COLOUR, arc, () => inner, rim);
  chalkLine([0, AROUND], inner);
  if (result?.kind === 'split') {
    for (const side of [turned, turned + AROUND / 2])
      band(GROUND_COLOUR, around(side, 3), () => 0, rim);
  }
  if (result?.kind === 'thin')
    band(GROUND_COLOUR, around(turned, 2 * BLADE_DEGREES), () => inner - 30, rim);
  return { edges, ring, knots };
}

function bandsOn(top: GameObjects.Graphics, turned: number) {
  return (colour: number, [from, to]: Arc, inside: Radius, outside: Radius, alpha = 1) => {
    const steps = Math.max(2, Math.ceil((to - from) / DEGREES_A_PLACE));
    const degrees = Array.from(
      { length: steps + 1 },
      (_, step) => from + ((to - from) * step) / steps,
    );
    const edge = (radius: Radius) =>
      degrees.map((degree) => {
        const angle = ((90 + degree - turned) * Math.PI) / 180;
        return new PhaserMath.Vector2().setToPolar(angle, radius(degree));
      });
    top.fillStyle(colour, alpha);
    top.fillPoints([...edge(outside), ...edge(inside).reverse()], true);
  };
}

function drawChisel(chisel: GameObjects.Graphics, piece: Piece, liftedBy: number) {
  const rim = radiusAt(piece, piece.turned);
  const tip = AXIS.y + rim + liftedBy;
  const width = 2 * rim * Math.sin(((BLADE_DEGREES / 2) * Math.PI) / 180);
  chisel.fillStyle(STEEL_COLOUR).fillRect(AXIS.x - width / 2, tip, width, BLADE_LENGTH);
  chisel.fillStyle(HANDLE_COLOUR);
  chisel.fillRect(AXIS.x - HANDLE_WIDTH / 2, tip + BLADE_LENGTH, HANDLE_WIDTH, HEIGHT);
}

function drawLosses(losses: GameObjects.Graphics, spoilt: number) {
  const cross = (x: number, y: number, width: number, colour: number) => {
    losses.lineStyle(width, colour);
    losses.lineBetween(x - 28, y - 30, x + 28, y + 30);
    losses.lineBetween(x + 28, y - 30, x - 28, y + 30);
  };
  SMALL_TOPS.forEach(({ x, y }, index) => {
    losses.fillStyle(WOOD_COLOUR).fillRect(x - 4, y - 32, 8, 20);
    losses.fillEllipse(x, y - 6, 54, 28);
    losses.fillTriangle(x - 24, y, x + 24, y, x, y + 30);
    if (index >= spoilt) return;
    cross(x, y, 14, KNOT_COLOUR);
    cross(x, y, 7, CHALK_COLOUR);
  });
}

function edgeOf(piece: Piece, place: number): Edge {
  if (!isCounted(piece, place)) return 'calm';
  return standsOut(piece, place) ? 'rough' : 'smooth';
}

function ringOf({ knots }: Piece): readonly Arc[] {
  if (knots.length === 0) return [[0, AROUND]];
  const inOrder = [...knots].sort((a, b) => a - b);
  return inOrder.map((knot, index) => {
    const next = inOrder[index + 1] ?? inOrder[0]! + AROUND;
    return [knot + GAP_REACH, next - GAP_REACH] as const;
  });
}

function around(degree: number, reach: number): Arc {
  return [degree - reach, degree + reach];
}

function radiusAt({ wood }: Piece, degree: number): number {
  const place = degree / DEGREES_A_PLACE;
  const before = Math.floor(place);
  const at = (index: number) => wood[((index % PLACES) + PLACES) % PLACES]!;
  return at(before) + (at(before + 1) - at(before)) * (place - before);
}
