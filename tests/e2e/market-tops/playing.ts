import { expect, type Page } from '@playwright/test';
import type { Drawn } from '../../../src/games/market-tops/view';
import type { Round } from '../../../src/logic/market-tops/round';
import { MOST_LEFT_STANDING } from '../../../src/logic/market-tops/wood';

export interface State extends Round {
  best: number;
  standingOut: number;
  drawn: Drawn | null;
  texts: { text: string; left: number; right: number; top: number; bottom: number }[];
}

interface Finger {
  x: number;
  y: number;
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
const UNDER_THE_WOOD = { x: PHONE.width / 2, y: 600 };

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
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
  await page.goto('/market-tops.html');
  await expect.poll(() => phase(page)).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tap(page: Page) {
  await page.touchscreen.tap(UNDER_THE_WOOD.x, UNDER_THE_WOOD.y);
  await nextFrame(page);
}

export async function createFinger(page: Page) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchEnd', touchPoints: Finger[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    down: (at = UNDER_THE_WOOD) => send('touchStart', [at]),
    lift: () => send('touchEnd', []),
  };
}

export type Hand = Awaited<ReturnType<typeof createFinger>>;

export async function runUntil(page: Page, wanted: (now: State) => boolean, stepMs = 96) {
  await expect(async () => {
    await page.clock.runFor(stepMs);
    expect(wanted(await state(page))).toBe(true);
  }).toPass({ timeout: 15_000, intervals: [1] });
  return state(page);
}

export const untilMounted = (page: Page) => runUntil(page, ({ stage }) => stage === 'mounted', 48);

export async function sellFirstTop(page: Page, hand: Hand) {
  await hand.down();
  await runUntil(page, ({ standingOut }) => standingOut <= MOST_LEFT_STANDING);
  await hand.lift();
  await nextFrame(page);
  return state(page);
}

export async function spoilByHolding(page: Page, hand: Hand) {
  const before = await state(page);
  await hand.down();
  return runUntil(page, ({ spoilt }) => spoilt > before.spoilt, 192);
}
