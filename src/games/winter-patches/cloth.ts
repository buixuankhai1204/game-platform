import type { GameObjects, Scene } from 'phaser';
import { inset, outlineOf } from '../../logic/winter-patches/outline';
import type { Pattern, Place } from '../../logic/winter-patches/pieces';
import type { Square } from '../../logic/winter-patches/quilt';

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

type Pen = GameObjects.Graphics;
type Look = 'swatch' | 'patch';

export const SIZES = [20, 40, 72, 92] as const;
export type Size = (typeof SIZES)[number];

const PATTERNS: readonly Pattern[] = [0, 1, 2];
const CLOTHS = [
  { cloth: 0x8e2226, edge: 0x3d0a0e, stitch: 0xffffff },
  { cloth: 0xf3e6c4, edge: 0x6b4c30, stitch: 0x3a2a20 },
  { cloth: 0x3f7d4e, edge: 0x143a22, stitch: 0xd3f0c6 },
] as const;
const LINEN = 0xa69478;
const LINEN_SEAM = 0xd8c9a8;
const WOOL = 0x4b3050;
const WOOL_EDGE = 0x1c0f20;
const WOOL_SHINE = 0xa98bb0;
const BRIGHT = 0xfff6d2;
const DARK = 0x1c0f20;
const KNOT_STEPS = 60;
const KNOT_LOBE = 0.123;
const SIGN_LOOP = 0.12;
const WHOLE_SQUARE = outlineOf([{ x: 0, y: 0 }]);

export const clothKey = (look: Look, pattern: Pattern, size: Size) => `${look}-${pattern}-${size}`;
export const linenKey = (size: Size) => `linen-${size}`;
export const sizeFor = (square: number) => SIZES.find((size) => size >= square) ?? 92;

export function bakeCloths(scene: Scene) {
  if (scene.textures.exists(linenKey(SIZES[0]))) return;
  const pen = scene.make.graphics({}, false);
  for (const size of SIZES) {
    pen.clear();
    drawWeave(pen.fillStyle(LINEN).fillRect(0, 0, size, size), size);
    pen.lineStyle(size * 0.05, LINEN_SEAM).strokeRect(0, 0, size, size);
    pen.generateTexture(linenKey(size), size, size);
    for (const pattern of PATTERNS) {
      pen.clear();
      drawPattern(pen, pattern, size, 0.25);
      pen.generateTexture(clothKey('swatch', pattern, size), size, size);
      pen.clear();
      drawPattern(pen, pattern, size, 0.18);
      drawSeam(pen, WHOLE_SQUARE, { x: 0, y: 0 }, size, pattern);
      pen.generateTexture(clothKey('patch', pattern, size), size, size);
    }
  }
  pen.destroy();
}

export function drawSeam(
  pen: Pen,
  outline: readonly Place[],
  corner: Place,
  size: number,
  pattern: Pattern,
  alpha = 1,
) {
  const { edge, stitch } = CLOTHS[pattern];
  const at = (by: number) => placed(inset(outline, by), corner, size);
  strokeAlong(pen.lineStyle(size * 0.07, edge, alpha), at(0.035), true);
  pen.lineStyle(size * 0.045, stitch, alpha);
  drawDashes(pen, at(0.13), size * 0.11, size * 0.08);
}

export function drawMark(pen: Pen, squares: readonly Place[], corner: Place, size: number) {
  const edge = placed(inset(outlineOf(squares), 0.02), corner, size);
  strokeAlong(pen.lineStyle(size * 0.17, DARK), edge, true);
  pen.lineStyle(size * 0.085, BRIGHT);
  drawDashes(pen, edge, size * 0.24, size * 0.1);
}

export function drawFinishing(pen: Pen, squares: readonly Place[], corner: Place, size: number) {
  const edge = placed(outlineOf(squares), corner, size);
  strokeAlong(pen.lineStyle(size * 0.17, DARK), edge, true);
  strokeAlong(pen.lineStyle(size * 0.085, BRIGHT), edge, true);
}

export function drawMisfit(pen: Pen, cells: readonly Place[], corner: Place, size: number) {
  const edge = placed(inset(outlineOf(cells), 0.03), corner, size);
  strokeAlong(pen.lineStyle(size * 0.06, DARK), edge, true);
}

export function drawShadow(pen: Pen, cells: readonly Place[], corner: Place, size: number) {
  pen.fillStyle(0x000000, 0.3);
  for (const { x, y } of cells)
    pen.fillRect(corner.x + (x + 0.07) * size, corner.y + (y + 0.11) * size, size, size);
}

export function drawKnot(pen: Pen, box: Box, tied = 1) {
  if (tied === 0) return;
  const size = box.right - box.left;
  const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const strand = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, nth): Place => {
      const angle = ((from + nth) / KNOT_STEPS) * 2 * Math.PI;
      const along = Math.sin(angle) + 2 * Math.sin(2 * angle);
      const down = Math.cos(angle) - 2 * Math.cos(2 * angle) + 0.15;
      return { x: middle.x + along * KNOT_LOBE * size, y: middle.y + down * KNOT_LOBE * size };
    });
  const draw = (edge: readonly Place[], wool: readonly Place[]) => {
    if (edge.length > 1) strokeAlong(pen.lineStyle(size * 0.18, WOOL_EDGE), edge);
    strokeAlong(pen.lineStyle(size * 0.11, WOOL), wool);
    pen.lineStyle(size * 0.028, WOOL_SHINE);
    for (let step = 2; step < wool.length - 1; step += 3) {
      const [before, at, after] = [wool[step - 1]!, wool[step]!, wool[step + 1]!];
      const [x, y] = [(after.x - before.x) / 3, (after.y - before.y) / 3];
      pen.lineBetween(at.x - x - y / 2, at.y - y + x / 2, at.x + x + y / 2, at.y + y - x / 2);
    }
  };
  pen.lineJoin('round');
  if (tied < 1) {
    const wool = strand(0, Math.round(KNOT_STEPS * tied));
    draw(wool, wool);
    return;
  }
  const crossing = KNOT_STEPS / 6;
  for (const from of [1, 3, 5, 0, 2, 4].map((nth) => nth * crossing))
    draw(strand(from, from + crossing), strand(from - 1, from + crossing + 1));
}

export function drawSign(pen: Pen, box: Box, loops: number, vanishing = 0, grown = 1) {
  const size = (box.right - box.left) * grown;
  const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const [now, before] = [loopsOf(loops), loopsOf(vanishing > 0 ? loops + 1 : loops)];
  const centres = before.map((from, nth) => {
    const to = now[nth] ?? now.at(-1)!;
    return {
      x: to.x + (from.x - to.x) * vanishing,
      y: to.y + (from.y - to.y) * vanishing,
    };
  });
  const at = ({ x, y }: Place) => ({ x: middle.x + x * size, y: middle.y + y * size });
  const isTwoRows = loops > 3;
  const thread = centres.map(({ x, y }) => ({ x, y: y + SIGN_LOOP }));
  const [first, last] = [thread[0]!, thread.at(-1)!];
  const turn = [0, 1, 2, 3, 4].map((nth) => ({
    x: 0.38 + 0.1 * Math.sin((nth / 4) * Math.PI),
    y: -0.1 + 0.1 * nth,
  }));
  if (isTwoRows) thread.splice(Math.ceil(loops / 2), 0, ...turn);
  const way = [
    ...looseEnd(first, -0.45, -0.1).reverse(),
    ...thread,
    ...looseEnd(last, isTwoRows ? Math.max(-0.45, last.x - 0.35) : 0.45, 0.1),
  ];
  for (const [width, colour] of [
    [0.085, WOOL_EDGE],
    [0.03, WOOL],
  ] as const) {
    strokeAlong(pen.lineJoin('round').lineStyle(size * width, colour), way.map(at));
    centres.forEach((centre, nth) => {
      const { x, y } = at(centre);
      pen.strokeCircle(x, y, SIGN_LOOP * size * (nth < loops ? 1 : vanishing));
    });
  }
}

export function drawStrand(pen: Pen, way: readonly Place[], size: number) {
  pen.lineJoin('round');
  strokeAlong(pen.lineStyle(size * 0.1, WOOL_SHINE), way);
  strokeAlong(pen.lineStyle(size * 0.055, WOOL_EDGE), way);
}

export const isCloth = (square: Square): square is Pattern => square !== null && square !== 'knot';

function looseEnd({ x, y }: Place, to: number, waving: number): Place[] {
  return [1, 2, 3, 4, 5, 6].map((nth) => ({
    x: x + ((to - x) * nth) / 6,
    y: y + waving * Math.sin((nth / 6) * 1.7 * Math.PI),
  }));
}

function loopsOf(loops: number): Place[] {
  const upper = loops > 3 ? Math.ceil(loops / 2) : loops;
  return Array.from({ length: loops }, (_, nth) => {
    const isUpper = nth < upper;
    const along = isUpper ? nth : 2 * upper - 1 - nth;
    return { x: (along - (upper - 1) / 2) * 0.28, y: loops > 3 ? (isUpper ? -0.22 : 0.18) : -0.09 };
  });
}

function placed(places: readonly Place[], corner: Place, size: number): Place[] {
  return places.map(({ x, y }) => ({ x: corner.x + x * size, y: corner.y + y * size }));
}

export function strokeAlong(pen: Pen, way: readonly Place[], isClosed = false) {
  pen.beginPath();
  way.forEach(({ x, y }, nth) => (nth === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
  if (isClosed) pen.closePath();
  pen.strokePath();
}

export function drawDashes(pen: Pen, corners: readonly Place[], dash: number, gap: number) {
  corners.forEach((from, nth) => {
    const to = corners[(nth + 1) % corners.length]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length];
    const dashes = Math.max(1, Math.round((length - gap) / (dash + gap)));
    const every = length / dashes;
    for (let start = gap / 2; start < length - gap / 2; start += every) {
      const end = start + every - gap;
      pen.lineBetween(from.x + x * start, from.y + y * start, from.x + x * end, from.y + y * end);
    }
  });
}

function drawPattern(pen: Pen, pattern: Pattern, size: number, aside: number) {
  const { cloth, stitch } = CLOTHS[pattern];
  const at = (share: number) => share * size;
  drawWeave(pen.fillStyle(cloth).fillRect(0, 0, size, size), size);
  pen.fillStyle(stitch).lineStyle(at(0.055), stitch);
  if (pattern === 0) {
    for (const x of [-4 / 3, 0, 4 / 3]) pen.fillRect(at(0.46 + x * aside), 0, at(0.08), size);
    return;
  }
  const arm = at(0.44 * aside);
  for (const x of [at(0.5 - aside), at(0.5 + aside)]) {
    for (const y of [at(0.5 - aside), at(0.5 + aside)]) {
      if (pattern === 1) pen.fillCircle(x, y, at(0.38 * aside));
      else for (const down of [arm, -arm]) pen.lineBetween(x - arm, y - down, x + arm, y + down);
    }
  }
}

function drawWeave(pen: Pen, size: number) {
  pen.lineStyle(size * 0.02, 0x000000, 0.07);
  for (let at = size / 24; at < size; at += size / 12)
    pen.lineBetween(at, 0, at, size).lineBetween(0, at, size, at);
}
