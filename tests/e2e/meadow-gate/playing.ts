import { expect, type Page } from '@playwright/test';
import { evidence } from '../support';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BeeOnScreen extends Place {
  id: number;
  kind: number;
  wants: number;
}

export interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  isShowing: boolean;
  home: number;
  best: number;
  plate: Place | null;
  veil: Place | null;
  beatMs: number;
  still: Place[];
  ground: Place[];
  offering: Place[];
  chosen: ({ id: number } & Place)[];
  flowers: ({ kind: number; column: number; behind: number } & Place)[];
  places: Place[];
  next: ({ kind: number; hasRoom: boolean } & Place)[];
  dots: Place[];
  offers: BeeOnScreen[];
  taken: ({ by: number } & Place)[];
  bees: (BeeOnScreen & { isLost: boolean; pips: ({ isFilled: boolean } & Place)[] })[];
  texts: ({ text: string } & Place)[];
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
export const BOARDS = [72, 187, 302] as const;
export const BOARDS_Y = 592;
const MOST_BEES = 40;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

function seedRandom(first: number) {
  let last = first;
  Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
}

function drawOnlyForPictures() {
  for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const whenAsked = <Draw extends (...how: never[]) => void>(draw: Draw) =>
      new Proxy(draw, {
        apply: (drawNow, gl, how) =>
          document.body.dataset.draws ? Reflect.apply(drawNow, gl, how) : undefined,
      });
    prototype.drawArrays = whenAsked(prototype.drawArrays);
    prototype.drawElements = whenAsked(prototype.drawElements);
  }
}

export async function picture(page: Page, name: string) {
  await page.evaluate(() => (document.body.dataset.draws = 'yes'));
  await nextFrame(page);
  await evidence(page, name);
  await page.evaluate(() => delete document.body.dataset.draws);
}

export async function open(page: Page, seed = 10) {
  await page.addInitScript(seedRandom, seed);
  await page.addInitScript(drawOnlyForPictures);
  await page.clock.install();
  await page.goto('/meadow-gate.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tapAt(page: Page, x: number, y: number) {
  await page.touchscreen.tap(x, y);
  await page.clock.runFor(16);
}

export const tapBoard = (page: Page, board: number) => tapAt(page, BOARDS[board]!, BOARDS_Y);

export const chosenBoard = ({ chosen, offers }: State) =>
  offers.findIndex(({ id }) => id === chosen[0]?.id);

export async function pressKey(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.clock.runFor(16);
}

export async function sendByKeys(page: Page, board: number) {
  const steps = board - chosenBoard(await state(page));
  for (let step = 0; step < Math.abs(steps); step++) {
    await page.keyboard.press(steps < 0 ? 'ArrowLeft' : 'ArrowRight');
  }
  await pressKey(page, 'Space');
}

export async function begin(page: Page) {
  await tapBoard(page, 1);
  await page.clock.runFor(300);
}

export const openOfKind = ({ flowers }: State, kind: number) =>
  flowers.filter((flower) => flower.behind === 0 && flower.kind === kind).length;

const missing = (now: State) => now.offers.map(({ kind, wants }) => wants - openOfKind(now, kind));

export const thirstiest = (now: State) => missing(now).indexOf(Math.max(...missing(now)));
export const easiest = (now: State) => missing(now).indexOf(Math.min(...missing(now)));

export async function sendUntil(
  page: Page,
  isDone: (now: State) => boolean,
  choose: (now: State) => number,
  betweenMs = 750,
  send = tapBoard,
) {
  for (let bees = 0; bees < MOST_BEES; bees++) {
    const now = await state(page);
    if (isDone(now)) return now;
    if (now.phase !== 'playing') throw new Error(`the round is ${now.phase}`);
    await send(page, choose(now));
    await page.clock.runFor(betweenMs);
  }
  throw new Error(`not done after ${MOST_BEES} bees`);
}

export const playToEnd = (page: Page, send = tapBoard) =>
  sendUntil(page, ({ phase }) => phase === 'over', thirstiest, 750, send);

export const isWithin = (inner: Place, outer: Place) =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;

const isApart = (one: Place, other: Place) =>
  one.right <= other.left ||
  other.right <= one.left ||
  one.bottom <= other.top ||
  other.bottom <= one.top;

export async function expectWordsApart(page: Page) {
  await nextFrame(page);
  await expectAllOnScreen(page);
  const now = await state(page);
  const isOver = now.phase === 'over';
  const board = isOver ? [now.ground, now.flowers, now.places, now.bees].flat() : now.still;
  now.texts.forEach((one, nth) => {
    for (const other of [...now.texts.slice(nth + 1), ...board]) {
      expect(isApart(one, other), `"${one.text}" lies over ${JSON.stringify(other)}`).toBe(true);
    }
  });
}

export async function expectAllOnScreen(page: Page) {
  const now = await state(page);
  const { texts, flowers, places, next, dots, offers, bees, taken } = now;
  const { ground, offering, chosen, still } = now;
  expect(texts.length).toBeGreaterThan(0);
  for (const place of [
    texts,
    still,
    ground,
    offering,
    chosen,
    flowers,
    places,
    next,
    dots,
    offers,
    bees,
    taken,
    bees.flatMap(({ pips }) => pips),
  ].flat()) {
    expect(Math.min(place.left, place.top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(place.right, place.bottom)).toBeLessThanOrEqual(1);
  }
}
