import { expect, type Page } from '@playwright/test';
import { evidence } from '../support';
import type { Box } from '../../../src/games/winter-patches/cloth';
import type { Drawn } from '../../../src/games/winter-patches/view';
import { fits, sew, SIDE, type Square } from '../../../src/logic/winter-patches/quilt';
import type { Place } from '../../../src/logic/winter-patches/pieces';
import { marksAt, type Marks, type Phase } from '../../../src/logic/winter-patches/round';
import type { OfferIndex, Table } from '../../../src/logic/winter-patches/turn';

export interface State {
  phase: Phase;
  best: number;
  table: Table;
  held: OfferIndex | null;
  chosen: Move | null;
  squares: Box[][];
  offers: (Box & { cells: Box[] })[];
  sign: Box | null;
  plate: Box | null;
  marks: (Marks & { places: Box[] }) | null;
  texts: (Box & { text: string })[];
}

export interface Move {
  offer: OfferIndex;
  at: Place;
}

export interface Point {
  x: number;
  y: number;
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
export const PIECE_ABOVE_FINGER = 55;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const drawn = (page: Page): Promise<Drawn> =>
  page.evaluate(() => JSON.parse(document.body.dataset.drawn ?? '{}'));
export const phase = async (page: Page) => (await state(page)).phase;
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

export async function open(page: Page, seed = 9) {
  await page.addInitScript(() => {
    const whenAsked = <Draw extends (...how: never[]) => void>(draw: Draw) =>
      new Proxy(draw, {
        apply: (drawNow, gl, how) =>
          document.body.dataset.draws ? Reflect.apply(drawNow, gl, how) : undefined,
      });
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      prototype.drawArrays = whenAsked(prototype.drawArrays);
      prototype.drawElements = whenAsked(prototype.drawElements);
    }
  });
  await page.addInitScript((first) => {
    let last = first;
    Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
  }, seed);
  await page.clock.install();
  await page.goto('/winter-patches.html');
  await expect.poll(() => phase(page)).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function picture(page: Page, name: string) {
  if (!process.env.EVIDENCE_DIR) return;
  await page.evaluate(() => (document.body.dataset.draws = 'yes'));
  await nextFrame(page);
  await evidence(page, name);
  await page.evaluate(() => delete document.body.dataset.draws);
}

export async function tapAt(page: Page, { x, y }: Point) {
  await page.touchscreen.tap(x, y);
  await nextFrame(page);
}

export const tap = (page: Page) => tapAt(page, { x: PHONE.width / 2, y: 320 });

export async function createFinger(page: Page) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: Point[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return {
    down: (at: Point) => send('touchStart', [at]),
    move: (at: Point) => send('touchMove', [at]),
    lift: () => send('touchEnd', []),
    cancel: () => send('touchCancel', []),
  };
}

export async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
  await nextFrame(page);
}

export async function layByKeys(page: Page, { offer, at }: Move): Promise<State> {
  await page.keyboard.press(`${offer + 1}`);
  const mark = (await state(page)).chosen!.at;
  const arrows = [
    ...Array.from({ length: Math.abs(at.x - mark.x) }, () =>
      at.x < mark.x ? 'ArrowLeft' : 'ArrowRight',
    ),
    ...Array.from({ length: Math.abs(at.y - mark.y) }, () =>
      at.y < mark.y ? 'ArrowUp' : 'ArrowDown',
    ),
  ];
  await press(page, ...arrows, 'Space');
  return state(page);
}

export type Finger = Awaited<ReturnType<typeof createFinger>>;

export const middleOf = ({ left, right, top, bottom }: Box): Point => ({
  x: ((left + right) / 2) * PHONE.width,
  y: ((top + bottom) / 2) * PHONE.height,
});

export function fingerFor({ table, squares }: State, { offer, at }: Move): Point {
  const { cells } = table.offers[offer];
  const side = (squares[0]![0]!.right - squares[0]![0]!.left) * PHONE.width;
  const corner = squares[0]![0]!;
  const across = Math.max(...cells.map(({ x }) => x)) + 1;
  const down = Math.max(...cells.map(({ y }) => y)) + 1;
  return {
    x: corner.left * PHONE.width + (at.x + across / 2) * side,
    y: corner.top * PHONE.height + (at.y + down) * side + PIECE_ABOVE_FINGER,
  };
}

export async function dragTo(page: Page, finger: Finger, move: Move): Promise<State> {
  const now = await state(page);
  await finger.down(middleOf(now.offers[move.offer]!));
  await finger.move(fingerFor(now, move));
  return state(page);
}

export async function layAt(page: Page, finger: Finger, move: Move): Promise<State> {
  await dragTo(page, finger, move);
  await finger.lift();
  return state(page);
}

export function movesIn({ table }: State): Move[] {
  const indices = Array.from({ length: SIDE }, (_, index) => index);
  return ([0, 1, 2] as const).flatMap((offer) =>
    indices
      .flatMap((y) => indices.map((x) => ({ offer, at: { x, y } })))
      .filter(({ at }) => fits(table.quilt, table.offers[offer], at)),
  );
}

export const marksOf = ({ table }: State, { offer, at }: Move) => marksAt(table, offer, at)!;

export const sewnBy = (now: State, move: Move) =>
  sew(now.table.quilt, marksOf(now, move).squares, now.table.offers[move.offer].pattern);

const mostBy = (worth: (now: State, move: Move) => number) => (now: State) => {
  const moves = movesIn(now).map((move) => ({ move, worth: worth(now, move) }));
  return moves.reduce((best, other) => (other.worth > best.worth ? other : best)).move;
};

export const careful = mostBy((now, move) => marksOf(now, move).lines.length);

export const careless = mostBy((now, move) => {
  const { lines, squares } = marksOf(now, move);
  return -100 * lines.length - squares.filter(({ x, y }) => (x + y) % 2 === 0).length;
});

export const sorting = mostBy((now, move) => {
  const { quilt, loosened } = sewnBy(now, move);
  const columns = quilt.map((_, x) => quilt.map((row) => row[x]!));
  const worthOf = (line: readonly Square[]) => {
    const cloths = line.filter((square) => square !== null && square !== 'knot');
    return new Set(cloths).size === 1 ? cloths.length ** 2 : 0;
  };
  const sorted = [...quilt, ...columns].reduce((sum, line) => sum + worthOf(line), 0);
  return loosened.length * 1000 + sorted;
});

export async function playUntil(
  page: Page,
  finger: Finger | 'keys',
  choose: (now: State) => Move,
  isDone: (now: State) => boolean,
): Promise<State> {
  let now = await state(page);
  while (!isDone(now)) {
    if (now.phase !== 'playing') throw new Error(`the round is ${now.phase}`);
    now = await (finger === 'keys'
      ? layByKeys(page, choose(now))
      : layAt(page, finger, choose(now)));
  }
  return now;
}

export async function playToTheEnd(
  page: Page,
  finger: Finger | 'keys',
  choose: (now: State) => Move,
): Promise<State> {
  await playUntil(page, finger, choose, ({ phase }) => phase === 'over');
  await page.clock.runFor(450);
  return state(page);
}

export const isClear = (one: Box, other: Box) =>
  one.right <= other.left ||
  other.right <= one.left ||
  one.bottom <= other.top ||
  other.bottom <= one.top;

export const shownIn = ({ squares, offers, sign, texts }: State) => [
  ...squares.flat(),
  ...offers.flatMap(({ cells, ...place }) => [place, ...cells]),
  ...(sign ? [sign] : []),
  ...texts,
];

export function expectOnScreen(boxes: Box[]) {
  expect(boxes.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of boxes) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}
