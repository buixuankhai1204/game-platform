import { expect, type Page } from '@playwright/test';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  isPressed: boolean;
  depth: number;
  lean: number;
  press: number;
  x: number;
  air: number;
  score: number;
  best: number;
  gulping: boolean;
  leaking: number;
  current: { from: 'left' | 'right'; pushes: boolean; arrows: Place[] } | null;
  texts: ({ text: string } & Place)[];
  bell: Place | null;
  newt: Place;
  bubbles: Place[];
  pond: Place;
  garden: Place;
}

export const PHONE = { width: 375, height: 667 };
const PIXELS_TO_THE_END = 80;
const RIM = 470 / 1334;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);
export const middleOf = ({ left, right }: Place) => (left + right) / 2;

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
  await page.goto('/newt-bell.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export async function tap(page: Page) {
  await page.touchscreen.tap(PHONE.width / 2, 560);
  await nextFrame(page);
}

export async function putFingerDown(page: Page, x = PHONE.width / 2, y = 560) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at = x) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: at, y, id: 0 }],
    });
  await send('touchStart');
  return {
    pressAt: (place: number) => send('touchMove', x + place * PIXELS_TO_THE_END),
    lift: () => send('touchEnd'),
  };
}

export type Finger = Awaited<ReturnType<typeof putFingerDown>>;

export async function runUntil(
  page: Page,
  wanted: (now: State) => boolean,
  beforeEachFrame: (now: State) => Promise<void> = async () => undefined,
): Promise<State> {
  for (let frames = 0; frames < 600; frames++) {
    const now = await state(page);
    if (wanted(now)) return now;
    await beforeEachFrame(now);
    await page.clock.runFor(96);
  }
  throw new Error('it never came to that');
}

export const levelling = (finger: Finger) => async (now: State) => {
  const nextBubble = now.bubbles.find(({ top }) => top > RIM);
  const aside = nextBubble && now.bell ? middleOf(nextBubble) - middleOf(now.bell) : 0;
  const wanted = Math.abs(aside) > 0.08 ? 6 * Math.sign(aside) : 0;
  await finger.pressAt(Math.max(-1, Math.min(1, 0.07 * (wanted - now.lean))));
};
