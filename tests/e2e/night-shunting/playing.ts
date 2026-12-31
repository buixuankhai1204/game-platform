import { expect, type Page } from '@playwright/test';
import { evidence } from '../support';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface WagonOnScreen extends Place {
  colour: number;
  sign: string;
  isLifted: boolean;
}

export interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  showing: string | null;
  best: number;
  trains: number;
  chosen: number | null;
  sidings: ({ wagons: WagonOnScreen[] } & Place)[];
  next: (WagonOnScreen & { siding: number; movesLeft: number }) | null;
  signal: Place | null;
  mark: (Place & { siding: number }) | null;
  texts: ({ text: string } & Place)[];
  drawnWagons: ({ alpha: number } & Place)[];
}

interface Move {
  from: number;
  to: number;
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
const PLACES = 5;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

export function seedRandom(first: number) {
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

export async function open(page: Page) {
  await page.addInitScript(seedRandom, 10);
  await page.addInitScript(drawOnlyForPictures);
  await page.clock.install();
  await page.goto('/night-shunting.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tapAt(page: Page, x: number, y: number) {
  await page.touchscreen.tap(x, y);
  await nextFrame(page);
}

export const tapSiding = (page: Page, siding: number, y = 460) => tapAt(page, 57 + siding * 65, y);

export async function press(page: Page, key = 'Space') {
  await page.keyboard.press(key);
  await nextFrame(page);
}

export const coloursIn = ({ sidings }: State) =>
  sidings.map(({ wagons }) => wagons.map(({ colour }) => colour));

export const yardOf = (now: State) => ({
  colours: coloursIn(now),
  chosen: now.chosen,
  trains: now.trains,
  next: now.next && [now.next.siding, now.next.colour, now.next.movesLeft],
});

export function movesIn(now: State): Move[] {
  const yard = coloursIn(now);
  return yard.flatMap((source, from) =>
    yard.flatMap((target, to) => {
      const fits = target.length === 0 || target.at(-1) === source.at(-1);
      return from !== to && source.length > 0 && target.length < PLACES && fits
        ? [{ from, to }]
        : [];
    }),
  );
}

export function careless(now: State): Move {
  const moves = movesIn(now);
  return moves.find(({ to }) => to === now.next!.siding) ?? moves[0]!;
}

export async function showToTheEnd(page: Page) {
  while ((await state(page)).showing) await nextFrame(page);
}

export async function playUntil(
  page: Page,
  isDone: (now: State) => boolean,
  act: (page: Page, siding: number) => Promise<void> = tapSiding,
) {
  for (let now = await state(page); !isDone(now); now = await state(page)) {
    if (now.phase !== 'playing') throw new Error(`the round is ${now.phase}`);
    const { from, to } = careless(now);
    await act(page, from);
    await act(page, to);
  }
  await showToTheEnd(page);
}

export async function expectAllOnScreen(page: Page) {
  const { texts, sidings, next, signal, mark } = await state(page);
  const wagons = sidings.flatMap((siding) => siding.wagons);
  const shown = [...texts, ...sidings, ...wagons, next, signal, mark].filter(
    (place) => place !== null,
  );
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of shown) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}
