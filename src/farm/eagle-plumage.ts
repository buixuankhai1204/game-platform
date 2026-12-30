import { Color, MathUtils, SRGBColorSpace } from 'three';
import { grain, pattern } from './hen-model';

const { lerp, smoothstep } = MathUtils;

type Paint = [red: number, green: number, blue: number];

const SIZE = 512;
const PAINTED = 0.5;
const EDGE = 0.012;

export const CELLS = { flight: 0, finger: 0.125, tail: 0.25, covert: 0.375 };
const CELL_WIDTH = 0.125;

export const vanePlace = (cell: number, side: number, along: number): [number, number] => [
  cell + CELL_WIDTH * (0.5 + side * 0.42),
  EDGE + along * (1 - 2 * EDGE),
];

interface Area {
  from: number;
  long: number;
}

const GUTTER = 0.03;
const WING = { s: { from: 0.54, long: 0.42 }, back: { from: 0.52, long: 0.46 } };
const BODY = { around: { from: 0.5, long: 0.4 }, along: { from: 0, long: 0.5 } };
const BODY_SPAN = { from: -0.27, long: 0.58 };
const PLAIN = { from: 0.9, long: 0.1 };

const placed = ({ from, long }: Area, share: number) =>
  from + GUTTER + MathUtils.clamp(share, 0, 1) * (long - 2 * GUTTER);

const shareOf = ({ from, long }: Area, place: number) =>
  MathUtils.clamp((place - from - GUTTER) / (long - 2 * GUTTER), 0, 1);

export const PLAIN_PLACE = [PLAIN.from + PLAIN.long / 2, 0.25] as const;

export const wingPlace = (s: number, back: number): [number, number] => [
  placed(WING.s, s),
  placed(WING.back, back),
];

export const bodyPlace = (around: number, z: number): [number, number] => [
  placed(BODY.around, around),
  placed(BODY.along, (z - BODY_SPAN.from) / BODY_SPAN.long),
];

const paint = (hex: number): Paint => {
  const { r, g, b } = new Color(hex).convertLinearToSRGB();
  return [r, g, b];
};

const PAINTS = {
  umber: paint(0x2f221a),
  brown: paint(0x58402e),
  buff: paint(0x83643f),
  tawny: paint(0xb58a5a),
  gold: paint(0xbf9052),
  straw: paint(0xdaad6e),
  crown: paint(0x65432a),
};

const mix = (from: Paint, to: Paint, share: number): Paint => [
  lerp(from[0], to[0], share),
  lerp(from[1], to[1], share),
  lerp(from[2], to[2], share),
];

const shaded = ([red, green, blue]: Paint, by: number): Paint => [red * by, green * by, blue * by];

interface Scale {
  aside: number;
  fromTip: number;
  covered: number;
  chance: number;
  other: number;
}

function scaleAt(across: number, down: number, long: number): Scale {
  const row = Math.floor(down);
  const own = (line: number) => {
    const at = across + (line & 1) / 2 + 0.3 * (grain(line * 0.71, 0.3) - 0.5);
    const column = Math.floor(at);
    const aside = (at - column - 0.5) * 2;
    const chance = grain(column * 0.137, line * 0.379);
    const tip = line + 1 + long * (1 - Math.abs(aside) ** 2.2) * (0.55 + 0.45 * chance);
    return { aside, tip, chance, other: grain(column * 0.311, line * 0.173) };
  };
  const above = own(row - 1);
  const isAbove = down < above.tip;
  const { aside, tip, chance, other } = isAbove ? above : own(row);
  return {
    aside,
    chance,
    other,
    fromTip: tip - down,
    covered: isAbove ? 0 : Math.exp(-(down - above.tip) * 5),
  };
}

const within = (value: number, from: number, to: number, soft: number) =>
  smoothstep(value, from - soft, from + soft) * (1 - smoothstep(value, to - soft, to + soft));

function wingPaint(s: number, back: number): Paint {
  const { umber, brown, buff, tawny } = PAINTS;
  const { aside, fromTip, covered, chance, other } = scaleAt(s * 21, back ** 0.85 * 8, 0.75);
  const fringe = 1 - smoothstep(fromTip, 0.05, 0.5);
  const quill = 1 - smoothstep(Math.abs(aside), 0, 0.35);
  const band =
    within(back, 0.42 + 0.1 * s, 1.1, 0.16) *
    within(s, 0.1, 0.74, 0.12) *
    smoothstep(chance, 0.2, 0.75);
  const plain = mix(mix(umber, brown, 1.2 * other), buff, fringe * (0.35 + 0.5 * chance));
  const pale = mix(brown, mix(tawny, buff, other * 0.7), 0.5 + 0.6 * fringe - 0.45 * quill);
  return shaded(mix(plain, pale, band), 1 - 0.55 * covered);
}

function bodyPaint(around: number, along: number): Paint {
  const { umber, brown, buff, gold, straw, crown } = PAINTS;
  const z = BODY_SPAN.from + along * BODY_SPAN.long;
  const nape = smoothstep(z, 0.1, 0.17);
  const narrow = z > 0.105;
  const { aside, fromTip, covered, chance, other } = narrow
    ? scaleAt(around * 34, (0.32 - z) * 46, 1.3)
    : scaleAt(around * 24, (0.32 - z) * 50, 0.9);
  const fringe = 1 - smoothstep(fromTip, 0.05, 0.5);
  const plain = mix(mix(umber, brown, 1.3 * other), buff, (0.15 + 0.6 * fringe) * chance);
  const lanced = mix(crown, mix(gold, straw, chance), 0.35 + 0.65 * (1 - Math.abs(aside)));
  const face = smoothstep(z, 0.215, 0.275);
  const hackle = mix(lanced, crown, 0.85 * face + 0.5 * other * (1 - face));
  return shaded(mix(plain, hackle, nape), 1 - 0.5 * covered);
}

function tailShade(side: number, along: number): number {
  const drift = 0.35 * Math.sin(along * 9) + 0.12 * Math.sin(side * 3 + along * 17);
  const bar = smoothstep(Math.sin((along * 5.2 + drift) * 2 * Math.PI), -0.4, 0.95);
  const speck = grain(Math.floor(along * 46) * 0.17, Math.floor(side * 5) * 0.31);
  const broken = 0.45 + 0.55 * smoothstep(speck, 0.15, 0.6);
  const ragged = along + 0.03 * (speck - 0.5) - 0.03 * Math.abs(side);
  const end = smoothstep(ragged, 0.7, 0.8);
  return lerp(0.21 * bar * broken * smoothstep(along, 0.12, 0.3), 0.26, end);
}

function vanePaint(cell: number, side: number, along: number): number {
  const wave = grain(Math.floor(along * 90) * 0.07, cell) - 0.5;
  const barb = 0.03 * Math.sin((along * 70 - Math.abs(side) * 8) * 2) + 0.05 * wave;
  const fringe = smoothstep(side, 0.72, 0.92);
  const shaft = Math.exp(-(((side - 0.02) / 0.07) ** 2));
  const under = 1 - smoothstep(side, -0.1, 0.62);
  const free = cell === CELLS.finger ? smoothstep(along, 0.3, 0.55) : 0;
  if (cell === CELLS.covert) {
    const end = smoothstep(along, 0.8, 0.95);
    return 0.62 + barb - 0.16 * under * (1 - end) + 0.2 * Math.max(fringe, end);
  }
  const wavy = along * 5.6 + 0.1 * Math.sin(side * 5) + 0.06 * wave;
  const bars = smoothstep(Math.sin(wavy * 2 * Math.PI), -0.2, 0.5);
  const barred =
    cell === CELLS.tail
      ? tailShade(side, along)
      : 0.07 * (1 - free) * bars * smoothstep(along, 0.15, 0.3);
  return (
    0.66 +
    barb +
    0.3 * fringe * (1 - 0.6 * free) +
    0.12 * shaft -
    0.36 * under * (1 - 0.7 * free) -
    barred
  );
}

function texel(u: number, v: number): number[] {
  if (u >= PAINTED) {
    const painted =
      v >= PAINTED
        ? wingPaint(shareOf(WING.s, u), shareOf(WING.back, v))
        : u >= PLAIN.from && Math.abs(v - PLAIN_PLACE[1]) < PLAIN.long
          ? [1, 1, 1]
          : bodyPaint(shareOf(BODY.around, u), shareOf(BODY.along, v));
    return painted.map((tone) => MathUtils.clamp(tone, 0, 1) * 255);
  }
  const cell = Math.floor(u / CELL_WIDTH) * CELL_WIDTH;
  const side = ((u - cell) / CELL_WIDTH - 0.5) / 0.42;
  const tone = MathUtils.clamp(vanePaint(cell, side, v), 0, 1) * 255;
  return [tone, tone, tone];
}

export function plumage() {
  const texture = pattern(SIZE, texel);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
