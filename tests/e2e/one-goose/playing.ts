import { expect, type Page } from '@playwright/test';
import type { Flight } from '../../../src/logic/one-goose/flight';
import type { Round } from '../../../src/logic/one-goose/round';
import { gapForSteadyFlyer, steadyFlyerHolds } from '../../../src/logic/one-goose/steady';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface State extends Round {
  best: number;
  texts: ({ text: string } & Place)[];
  seen: {
    goose: Place;
    line: ({ tired: boolean } & Place)[];
    gaps: Place[];
    cloudEdge: number;
    speedFits: boolean;
  } | null;
}

export const PHONE = { width: 375, height: 667 };
const THUMB = { x: 190, y: 560 };
const LOOKS_EVERY_MS = 48;
const SEES_LATE_BY_LOOKS = 3;
const FREE_LOOKS = 17;
const SAME_BUTTON_LOOKS = 3;
const MOST_LOOKS = 1500;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(LOOKS_EVERY_MS);

export async function open(page: Page, seed = 7) {
  await page.addInitScript(
    ({ first, skipsDrawing }) => {
      let last = first;
      Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
      if (!skipsDrawing) return;
      const nothing = () => undefined;
      for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
        prototype.drawArrays = nothing;
        prototype.drawElements = nothing;
      }
    },
    { first: seed, skipsDrawing: !process.env.EVIDENCE_DIR },
  );
  await page.clock.install();
  await page.goto('/one-goose.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tap(page: Page) {
  await page.touchscreen.tap(THUMB.x, THUMB.y);
  await nextFrame(page);
}

export async function runUntil(
  page: Page,
  wanted: (now: State) => boolean,
  byMs = LOOKS_EVERY_MS,
): Promise<State> {
  for (let looks = 0; looks < MOST_LOOKS; looks++) {
    const now = await state(page);
    if (wanted(now)) return now;
    await page.clock.runFor(byMs);
  }
  throw new Error('it never came to that');
}

export async function thumbs(page: Page) {
  const touch = await page.context().newCDPSession(page);
  let down: { x: number; y: number; id: number }[] = [];
  return {
    async put(id = 0) {
      down = [...down, { x: THUMB.x - 100 * id, y: THUMB.y, id }];
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: down });
    },
    async lift(id = 0) {
      const lifted = down.filter((finger) => finger.id === id);
      down = down.filter((finger) => finger.id !== id);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: lifted });
    },
  };
}

export async function joinSteadily(page: Page, press: (held: boolean) => Promise<void>) {
  const { flock, joined, held: heldBefore } = await runUntil(page, ({ coming }) => !coming);
  const gap = gapForSteadyFlyer(flock);
  if (gap === null) throw new Error('nobody can join this flock steadily');
  const seen: Flight[] = [];
  let held = heldBefore;
  let changedAt = -SAME_BUTTON_LOOKS;
  for (let look = 0; look < MOST_LOOKS; look++) {
    const now = await state(page);
    if (now.joined > joined) return now;
    if (now.phase !== 'playing') throw new Error(`the steady flyer ${now.flight.end}`);
    seen.push(now.flight);
    const late = seen[look - SEES_LATE_BY_LOOKS];
    const holds = look >= FREE_LOOKS && !!late && steadyFlyerHolds(late, flock, gap);
    if (holds !== held && look - changedAt >= SAME_BUTTON_LOOKS) {
      await press(holds);
      held = holds;
      changedAt = look;
    }
    await nextFrame(page);
  }
  throw new Error('the steady flyer never came in');
}

export async function expectAllOnScreen(page: Page) {
  const { texts, seen } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of [
    ...texts,
    ...(seen ? [seen.goose, ...seen.gaps] : []),
  ]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}
