export const BALL_RADIUS = 75;
export const CELL_SIZE = 10;
export const PATCH_REACH = 90;
export const LEAST_SHARE = 0.2;
const CELLS_TO_EACH_SIDE = 7;
const MOST_GIVEN_BACK = 40;

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Beam {
  readonly x: number;
  readonly angle: number;
  readonly halfWidth: number;
}

export type Snow = readonly boolean[];

const STEPS = Array.from(
  { length: 2 * CELLS_TO_EACH_SIDE + 1 },
  (_, index) => (index - CELLS_TO_EACH_SIDE) * CELL_SIZE,
);

const fromMiddle = ({ x, y }: Place) => Math.hypot(x, y);

export const CELLS: readonly Place[] = STEPS.flatMap((y) => STEPS.map((x) => ({ x, y }))).filter(
  (cell) => fromMiddle(cell) <= BALL_RADIUS,
);

const NEAREST_FIRST = CELLS.map((cell, index) => ({ index, far: fromMiddle(cell) }))
  .sort((a, b) => a.far - b.far)
  .map(({ index }) => index);

export const wholeBall = (): Snow => CELLS.map(() => true);

export const shareLeft = (snow: Snow): number => snow.filter(Boolean).length / CELLS.length;

export const distanceFromMiddleLine = (beam: Beam, { x, y }: Place): number =>
  Math.abs((x - beam.x) * Math.cos(beam.angle) - y * Math.sin(beam.angle));

export function strike(snow: Snow, ballX: number, beams: readonly Beam[]): Snow {
  const isHit = ({ x, y }: Place) =>
    beams.some((beam) => distanceFromMiddleLine(beam, { x: ballX + x, y }) <= beam.halfWidth);
  return CELLS.map((cell, index) => snow[index] === true && !isHit(cell));
}

export const isInReach = (patchX: number, ballX: number): boolean =>
  Math.abs(patchX - ballX) <= PATCH_REACH;

export function giveBack(snow: Snow): Snow {
  const back = new Set(NEAREST_FIRST.filter((index) => !snow[index]).slice(0, MOST_GIVEN_BACK));
  return snow.map((isThere, index) => isThere || back.has(index));
}
