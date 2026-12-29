import { expect, type Page } from '@playwright/test';
import {
  BUTTON_PX,
  HEN_LENGTH,
  HUD_BAR_PX,
  HUD_STRIP_PX,
  REACH,
  SMALLEST_TEXT_PX,
  YARD,
} from '../../../src/logic/hens/rules';
import type { Sky } from '../../../src/logic/hens/daylight';
import type { SurpriseKind } from '../../../src/logic/hens/surprises';

export interface Placed {
  x: number;
  z: number;
  screen: { x: number; y: number };
}

export interface SeenSurprise {
  kind: SurpriseKind;
  seconds: number;
  child?: Placed & { y: number };
  stone?: Placed & { y: number };
  gust?: Placed & { y: number };
  bird?: Placed & { y: number };
}

export interface FarmState {
  name: string;
  side: 'short' | 'long';
  shadows: boolean;
  feathers: number;
  soundOn: boolean;
  lastSound: 'pick' | 'win' | 'lose' | SurpriseKind | null;
  width: number;
  height: number;
  corners: { x: number; y: number }[];
  farHenLength: number;
  farmer: Placed;
  hens: (Placed & { id: number; lift: number })[];
  level: number;
  picked: number[];
  rings: { white: number | null; red: number | null; yellow: number[] };
  quality: 'full' | 'lighter';
  milliseconds: number;
  sky: Sky;
  lantern: boolean;
  surprise: SeenSurprise | null;
  running: number[];
  wind: { seconds: number; strength: number };
}

export async function state(page: Page): Promise<FarmState> {
  const json = await page.locator('body').getAttribute('data-state');
  return JSON.parse(json ?? '{}');
}

export const LOADED_WITHIN_MS = 20_000;

export async function loaded(page: Page) {
  await expect
    .poll(async () => (await state(page)).name, { timeout: LOADED_WITHIN_MS })
    .toBe('Playing');
}

export async function open(
  page: Page,
  quality: 'full' | 'lighter' = 'lighter',
  surprise: SurpriseKind | 'none' = 'none',
) {
  await page.goto(`/?quality=${quality}&surprise=${surprise}`);
  await loaded(page);
}

export const ownFrameClock = (page: Page) =>
  page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const clocks = new WeakMap<FrameRequestCallback, number>();
    Object.assign(window, { frameMs: 1000 / 60 });
    window.requestAnimationFrame = (frame) =>
      real(() => {
        const time = (clocks.get(frame) ?? 0) + (window as unknown as { frameMs: number }).frameMs;
        clocks.set(frame, time);
        frame(time);
      });
  });

export const skipDrawing = (page: Page) =>
  page.addInitScript(() => {
    for (const draw of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ] as const) {
      WebGL2RenderingContext.prototype[draw] = () => {};
    }
  });

export const holdDrawing = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(window, { drawing: false });
    const gl = WebGL2RenderingContext.prototype;
    const { bindFramebuffer, readPixels } = gl;
    let offScreen = false;
    let loading = true;
    gl.bindFramebuffer = function (where, target) {
      if (where !== this.READ_FRAMEBUFFER) offScreen = loading && target !== null;
      bindFramebuffer.call(this, where, target);
    };
    gl.readPixels = function (...given: unknown[]) {
      loading = offScreen = false;
      readPixels.apply(this, given as Parameters<typeof readPixels>);
    };
    for (const draw of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ] as const) {
      const real = gl[draw] as (...given: number[]) => void;
      gl[draw] = function (this: unknown, ...given: number[]) {
        const { drawing } = window as unknown as { drawing: boolean };
        if (drawing || offScreen) real.apply(this, given);
      };
    }
  });

export async function drawNow(page: Page, milliseconds = 50) {
  await page.evaluate(() => Object.assign(window, { drawing: true }));
  await page.clock.runFor(milliseconds);
  await page.evaluate(() => Object.assign(window, { drawing: false }));
}

export const frameTakes = (page: Page, frameMs: number) =>
  page.evaluate((ms) => Object.assign(window, { frameMs: ms }), frameMs);

export async function frames(page: Page, pairs: number) {
  for (let i = 0; i < pairs; i++) await nextFrames(page);
}

export const hideTab = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

export async function evidence(page: Page, name: string) {
  const folder = process.env.EVIDENCE_DIR;
  if (folder) await page.screenshot({ path: `${folder}/${name}.jpg`, quality: 85 });
}

export const nextFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

const WALKING_ALONG_X = 0.25;

export async function placeNextHens(page: Page, places: number[][]) {
  const at = (metres: number, length: number) => 0.5 + metres / (length - HEN_LENGTH);
  await page.evaluate(
    ({ places, then }) => {
      Object.assign(window, { realRandom: Math.random });
      Math.random = () => places.shift() ?? then;
    },
    {
      places: places.flatMap(([x, z]) => [at(x!, YARD.width), at(z!, YARD.length)]),
      then: WALKING_ALONG_X,
    },
  );
}

export const placeByChance = (page: Page) =>
  page.evaluate(() => {
    Math.random = (window as unknown as { realRandom: () => number }).realRandom;
  });

const NEXT_TO_HER = 0.9;
const CLEAR_OF_OTHERS = 0.6;
const CLEAR_ON_SCREEN_PX = 40;

export async function walkByKeys(page: Page, id: number, clearOfOthers = CLEAR_OF_OTHERS) {
  await page.waitForFunction(
    ({ id, near, clear }) => {
      const { side, farmer, hens, rings }: FarmState = JSON.parse(document.body.dataset.state!);
      const away = (hen: Placed) => Math.hypot(hen.x - farmer.x, hen.z - farmer.z);
      const target = hens[id]!;
      const there =
        rings.white === id &&
        away(target) < near &&
        hens.every((hen) => hen.id === id || away(hen) > away(target) + clear);
      const x = target.x - farmer.x;
      const z = target.z - farmer.z;
      const wanted =
        side === 'short'
          ? { ArrowLeft: -x, ArrowRight: x, ArrowUp: -z, ArrowDown: z }
          : { ArrowLeft: z, ArrowRight: -z, ArrowUp: -x, ArrowDown: x };
      for (const [code, distance] of Object.entries(wanted)) {
        const type = !there && distance > 0.2 ? 'keydown' : 'keyup';
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
      return there;
    },
    { id, near: NEXT_TO_HER, clear: clearOfOthers },
  );
}

const pickedOrOver = async (page: Page, count: number) => {
  await nextFrames(page);
  const now = await state(page);
  return now.picked.length > count || now.name !== 'Playing';
};

export async function pickByKeys(page: Page, id: number) {
  const count = (await state(page)).picked.length;
  await expect(async () => {
    await walkByKeys(page, id);
    await page.keyboard.press('Space');
    expect(await pickedOrOver(page, count)).toBe(true);
  }).toPass();
}

async function follow(page: Page, id: number) {
  await expect(async () => {
    const { farmer, hens, rings } = await state(page);
    const target = hens[id]!;
    const { x, y } = target.screen;
    await page.mouse.move(x, y);
    expect(rings.white).toBe(id);
    expect(Math.hypot(target.x - farmer.x, target.z - farmer.z)).toBeLessThan(NEXT_TO_HER);
    const others = hens.filter((hen) => hen.id !== id);
    for (const { screen } of others) {
      expect(Math.hypot(screen.x - x, screen.y - y)).toBeGreaterThan(CLEAR_ON_SCREEN_PX);
    }
  }).toPass({ intervals: [50] });
}

export async function pickByPointer(page: Page, id: number) {
  const count = (await state(page)).picked.length;
  await expect(async () => {
    const { x, y } = (await state(page)).hens[id]!.screen;
    await page.mouse.move(x, y);
    await page.mouse.down();
    if (!(await pickedOrOver(page, count))) {
      await follow(page, id);
      await page.mouse.up();
      await page.mouse.down();
    }
    await page.mouse.up();
    expect(await pickedOrOver(page, count)).toBe(true);
  }).toPass();
}

export async function expectReadable(page: Page) {
  const size = page.viewportSize()!;
  await expect.poll(async () => (await state(page)).width).toBe(size.width);
  const wide = size.width > size.height;
  const count = (await page.locator('#count').boundingBox())!;
  const panel = await page.locator('#panel').boundingBox();
  const room = wide ? HUD_BAR_PX : HUD_BAR_PX + HUD_STRIP_PX;
  if (panel) expect(panel.y + panel.height).toBeLessThanOrEqual(room);
  for (const line of await page.locator('#bar span:visible').all()) {
    const box = (await line.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(size.width - 2 * BUTTON_PX - 16);
    expect(box.y + box.height).toBeLessThanOrEqual(HUD_BAR_PX);
  }
  for (const corner of (await state(page)).corners) expect(corner.y).toBeGreaterThan(room);
  if (wide && panel) {
    expect(panel.x).toBeGreaterThanOrEqual(count.x + count.width);
    expect(panel.x + panel.width).toBeLessThanOrEqual(size.width - 2 * BUTTON_PX);
  }
  for (const text of await page.locator('#bar span:visible, #panel span:visible').all()) {
    const box = (await text.boundingBox())!;
    const font = await text.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(font).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.height).toBeLessThan(2 * font);
  }
}

export async function walkUpAndTap(page: Page) {
  const count = (await state(page)).picked.length;
  await expect(async () => {
    const { farmer, hens, picked } = await state(page);
    const away = (hen: Placed) => Math.hypot(hen.x - farmer.x, hen.z - farmer.z);
    const id = picked[0] ?? [...hens].sort((a, b) => away(a) - away(b))[0]!.id;
    await walkByKeys(page, id, -REACH);
    const { x, y } = (await state(page)).hens[id]!.screen;
    await page.touchscreen.tap(x, y);
    expect(await pickedOrOver(page, count)).toBe(true);
  }).toPass({ intervals: [100] });
}
