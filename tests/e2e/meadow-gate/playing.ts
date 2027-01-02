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
  flowers: ({ kind: number; column: number; behind: number } & Place)[];
  places: Place[];
  next: ({ kind: number; hasRoom: boolean } & Place)[];
  dots: Place[];
  offers: BeeOnScreen[];
  bees: (BeeOnScreen & { isLost: boolean })[];
  texts: ({ text: string } & Place)[];
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
export const BOARDS = [72, 187, 302] as const;
const BOARDS_Y = 592;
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
) {
  for (let bees = 0; bees < MOST_BEES; bees++) {
    const now = await state(page);
    if (isDone(now)) return now;
    if (now.phase !== 'playing') throw new Error(`the round is ${now.phase}`);
    await tapBoard(page, choose(now));
    await page.clock.runFor(betweenMs);
  }
  throw new Error(`not done after ${MOST_BEES} bees`);
}

export async function expectAllOnScreen(page: Page) {
  const { texts, flowers, places, next, dots, offers, bees } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const place of [texts, flowers, places, next, dots, offers, bees].flat()) {
    expect(Math.min(place.left, place.top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(place.right, place.bottom)).toBeLessThanOrEqual(1);
  }
}
