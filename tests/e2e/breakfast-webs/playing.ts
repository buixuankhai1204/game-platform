import { expect, type Page } from '@playwright/test';
import type { Hold } from '../../../src/logic/breakfast-webs/hold';
import type { Round } from '../../../src/logic/breakfast-webs/round';
import type { Point, Tangle } from '../../../src/logic/breakfast-webs/tangles';

export interface State extends Omit<Round, 'hold'> {
  hold: Hold | null;
  best: number;
  tangles: Tangle[];
  atLimit: number[];
  wayBack: { knot: number; to: Point }[];
  texts: { text: string; left: number; right: number; top: number; bottom: number }[];
}

export const PHONE = { width: 375, height: 667 };
export const ABOVE_FINGER = 110;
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
      if (!skipsDrawing) return;
      for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
        prototype.drawArrays = () => undefined;
        prototype.drawElements = () => undefined;
      }
    },
    { first: seed, skipsDrawing: !process.env.EVIDENCE_DIR },
  );
  await page.clock.install();
  await page.goto('/breakfast-webs.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tap(page: Page) {
  await page.touchscreen.tap(PHONE.width / 2, 645);
  await nextFrame(page);
}

export async function putFingerDown(page: Page, place: Point) {
  const touch = await page.context().newCDPSession(page);
  const send = async (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point) => {
    const points = at ? [{ x: at.x * PIXELS_IN_A_UNIT, y: at.y * PIXELS_IN_A_UNIT, id: 0 }] : [];
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await nextFrame(page);
  };
  await send('touchStart', place);
  return {
    move: (to: Point) => send('touchMove', to),
    lift: () => send('touchEnd'),
  };
}

export async function holdOver(page: Page, knot: number, to: Point, beside = { x: 0, y: 0 }) {
  const { x, y } = (await state(page)).web.knots[knot]!;
  const finger = await putFingerDown(page, { x: x + beside.x, y: y + beside.y });
  await finger.move({ x: to.x, y: to.y + ABOVE_FINGER });
  await page.clock.runFor(150);
  return finger;
}

export async function drag(page: Page, knot: number, to: Point) {
  await (await holdOver(page, knot, to)).lift();
}

export async function mendWeb(page: Page) {
  const { wayBack, mended } = await state(page);
  for (const { knot, to } of wayBack) {
    await drag(page, knot, to);
    if ((await state(page)).mended > mended) return;
  }
  throw new Error('the way back did not mend the web');
}

export async function waitForNextWeb(page: Page) {
  await page.clock.runFor(1000);
  expect((await state(page)).shownMs).toBe(0);
}

export async function letDewDry(page: Page) {
  const onlyTenFramesASecond = () => {
    const usual = window.requestAnimationFrame;
    window.requestAnimationFrame = (then) => window.setTimeout(() => then(performance.now()), 100);
    return usual;
  };
  const usual = await page.evaluateHandle(onlyTenFramesASecond);
  for (let now = await state(page); now.phase === 'playing'; now = await state(page)) {
    await page.clock.runFor(now.dewMs > 3000 ? 2000 : 100);
  }
  await page.evaluate((frames) => {
    window.requestAnimationFrame = frames;
  }, usual);
}
