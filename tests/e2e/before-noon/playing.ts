import { expect, type Page } from '@playwright/test';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  x: number;
  strikes: number;
  metres: number;
  best: number;
  snowLeft: number;
  sun: number;
  waysOut: number[];
  leftMs: number | null;
  texts: ({ text: string } & Place)[];
  ball: Place;
  slope: Place;
  wood: Place;
  patch: Place | null;
  plate: Place | null;
  dial: Place | null;
  picture: Place | null;
  steam: number;
  clumps: number;
  puddle: number;
  announced: Place[];
  striking: Place[];
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_MARK = { x: 340, y: 35 };
const PIXELS_IN_A_UNIT = PHONE.width / 750;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

export async function open(page: Page, seed = 7) {
  await page.addInitScript(
    ({ first, skipsDrawing }) => {
      let last = first;
      Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
      const drawing = { skipped: skipsDrawing };
      Object.assign(window, { drawing });
      HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
        apply: (get, canvas, [kind, wishes]: [string, object?]) =>
          Reflect.apply(get, canvas, [
            kind,
            skipsDrawing ? { ...wishes, antialias: false } : wishes,
          ]),
      });
      for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const unlessSkipped: ProxyHandler<(...sizes: number[]) => void> = {
          apply: (draw, context, sizes) =>
            drawing.skipped ? undefined : Reflect.apply(draw, context, sizes),
        };
        prototype.drawArrays = new Proxy(prototype.drawArrays, unlessSkipped);
        prototype.drawElements = new Proxy(prototype.drawElements, unlessSkipped);
      }
    },
    { first: seed, skipsDrawing: !process.env.EVIDENCE_DIR },
  );
  await page.clock.install();
  await page.goto('/before-noon.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export const skipDrawing = (page: Page, skipped: boolean) =>
  page.evaluate((skips) => {
    (window as unknown as { drawing: { skipped: boolean } }).drawing.skipped = skips;
  }, skipped || !process.env.EVIDENCE_DIR);

export async function tap(page: Page) {
  await page.touchscreen.tap(PHONE.width / 2, 560);
  await nextFrame(page);
}

export async function runUntil(page: Page, wanted: (now: State) => boolean): Promise<State> {
  for (let frames = 0; frames < 600; frames++) {
    const now = await state(page);
    if (wanted(now)) return now;
    await nextFrame(page);
  }
  throw new Error('it never came to that');
}

export async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

export const middleOf = ({ left, right }: Place) => (left + right) / 2;

export async function putFingerDown(page: Page, x = PHONE.width / 2, y = 560) {
  const touch = await page.context().newCDPSession(page);
  let at = x;
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: at, y, id: 0 }],
    });
  await send('touchStart');
  const drag = async (pixels: number) => {
    at += pixels;
    await send('touchMove');
  };
  return {
    drag,
    dragBallTo: async (units: number) => drag((units - (await state(page)).x) * PIXELS_IN_A_UNIT),
    lift: () => send('touchEnd'),
  };
}

export async function canvasOnScreen(page: Page): Promise<Place> {
  const { x, y, width, height } = (await page.locator('canvas').boundingBox())!;
  return { left: x, right: x + width, top: y, bottom: y + height };
}

export async function expectAllOnScreen(page: Page) {
  const canvas = await canvasOnScreen(page);
  const screen = page.viewportSize()!;
  expect(Math.min(canvas.left, canvas.top)).toBeGreaterThanOrEqual(0);
  expect(canvas.right).toBeLessThanOrEqual(screen.width);
  expect(canvas.bottom).toBeLessThanOrEqual(screen.height);
  const { texts, slope, ball } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of [...texts, ball]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
  expect(slope.left).toBeGreaterThanOrEqual(0);
  expect(slope.right).toBeLessThanOrEqual(1);
}
