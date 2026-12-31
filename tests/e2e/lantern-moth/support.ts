import { expect, type Page } from '@playwright/test';
import type { Box } from '../../../src/games/lantern-moth/view';
import { LANTERN_RADIUS, MOTH_RADIUS, ringWidth } from '../../../src/logic/lantern-moth/dragging';
import { NOTCHES, type Lantern } from '../../../src/logic/lantern-moth/lantern';
import { FLIGHT_MS, type Round } from '../../../src/logic/lantern-moth/round';

export interface State extends Round {
  best: number;
  held: number | null;
  texts: (Box & { text: string })[];
  picture: Box[];
  moth: Box;
  rings: Box[];
  wheels: Box[];
  candle: Box[];
  drawnNotches: number[];
  wingBeat: number;
  litRings: number;
}

export interface Finger {
  x: number;
  y: number;
  id: number;
}

export const PHONE = { width: 375, height: 667 };
export const PAUSE_BUTTON = { x: 340, y: 35 };
const LONG_FRAME_MS = 100;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const phase = async (page: Page) => (await state(page)).phase;
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');

export const press = (page: Page) => page.keyboard.press('Space');
export const tap = (page: Page) => page.touchscreen.tap(PHONE.width / 2, 600);

export async function open(page: Page) {
  await page.clock.install();
  await page.addInitScript((frameMs) => {
    let seed = 7;
    Math.random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    window.requestAnimationFrame = (draw) =>
      window.setTimeout(() => draw(performance.now()), frameMs);
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const whenAsked = <Draw extends (...how: never[]) => void>(draw: Draw) =>
        new Proxy(draw, {
          apply: (drawNow, gl, how) =>
            document.body.dataset.draws ? Reflect.apply(drawNow, gl, how) : undefined,
        });
      prototype.drawArrays = whenAsked(prototype.drawArrays);
      prototype.drawElements = whenAsked(prototype.drawElements);
    }
    window.cancelAnimationFrame = (frame) => window.clearTimeout(frame);
  }, LONG_FRAME_MS);
  await page.goto('/lantern-moth.html');
  await expect.poll(() => phase(page)).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export const widenLetters = (page: Page) =>
  page.addInitScript(() => {
    const { prototype } = CanvasRenderingContext2D;
    const font = Object.getOwnPropertyDescriptor(prototype, 'font')!;
    Object.defineProperty(prototype, 'font', {
      ...font,
      set(value: string) {
        font.set!.call(this, value.replace('system-ui', "Verdana, 'DejaVu Sans'"));
      },
    });
  });

export const frame = (page: Page) => page.clock.runFor(LONG_FRAME_MS);

export async function start(page: Page) {
  await tap(page);
  await frame(page);
}

export const pauseByMark = (page: Page) => page.touchscreen.tap(PAUSE_BUTTON.x, PAUSE_BUTTON.y);

export async function expectAllOnScreen(page: Page) {
  const { texts, picture, rings, wheels, candle } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  const drawn = [...texts, ...picture, ...rings, ...wheels, ...candle];
  for (const { left, right, top, bottom } of drawn) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

export async function burnDown(page: Page) {
  const { candleMs } = await state(page);
  await page.clock.runFor(candleMs + 5 * LONG_FRAME_MS);
  expect(await phase(page)).toBe('over');
}

export async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

export async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
}

export type SetFingers = Awaited<ReturnType<typeof fingers>>;

export async function pointOn(page: Page, unitsFromMiddle: number, notch: number) {
  const { rings } = await state(page);
  const { width, height } = page.viewportSize()!;
  const lantern = rings.at(-1)!;
  const unit = ((lantern.right - lantern.left) * width) / (2 * LANTERN_RADIUS);
  const angle = (notch / NOTCHES) * 2 * Math.PI - Math.PI / 2;
  return {
    x: ((lantern.left + lantern.right) / 2) * width + unitsFromMiddle * unit * Math.cos(angle),
    y: ((lantern.top + lantern.bottom) / 2) * height + unitsFromMiddle * unit * Math.sin(angle),
    id: 0,
  };
}

export async function touchRing(page: Page, setFingers: SetFingers, ring: number) {
  const { lantern } = await state(page);
  const radius = MOTH_RADIUS + (ring + 0.5) * ringWidth(lantern.rings.length);
  await setFingers('touchStart', [await pointOn(page, radius, 0)]);
}

export async function dragRing(
  page: Page,
  setFingers: SetFingers,
  ring: number,
  notches: number,
  letGo = true,
) {
  await touchRing(page, setFingers, ring);
  const direction = Math.sign(notches);
  for (let notch = 0; notch <= Math.abs(notches); notch++) {
    await setFingers('touchMove', [await pointOn(page, 350, direction * (notch + 0.1))]);
  }
  if (letGo || (await state(page)).flightMs === 0) await setFingers('touchEnd', []);
}

export function turnsToOpen({ rings, gap }: Lantern): { ring: number; notches: number }[] {
  const notchesEitherWay = Array.from({ length: NOTCHES }, (_, by) => by - NOTCHES / 2);
  const covers = (gapStart: number, way: number) => (way - gapStart + 2 * NOTCHES) % NOTCHES < gap;
  for (let way = 0; way < NOTCHES; way++) {
    const turns = rings.flatMap(({ gapStart, partner }, ring) => {
      if (partner !== null && partner < ring) return [];
      const other = partner === null ? null : rings[partner]!.gapStart;
      const notches = notchesEitherWay.find(
        (by) => covers(gapStart + by, way) && (other === null || covers(other - by, way)),
      );
      return [{ ring, notches }];
    });
    if (
      turns.every((turn): turn is { ring: number; notches: number } => turn.notches !== undefined)
    )
      return turns;
  }
  throw new Error('this lantern cannot be opened');
}

export async function freeMoth(page: Page, setFingers: SetFingers, letGo = true) {
  const { lantern, score } = await state(page);
  for (const { ring, notches } of turnsToOpen(lantern)) {
    if ((await state(page)).score > score) break;
    if (notches !== 0) await dragRing(page, setFingers, ring, notches, letGo);
  }
  expect(await state(page)).toMatchObject({ score: score + 1, flightMs: FLIGHT_MS });
}

export async function freeMothByKeys(page: Page) {
  const { lantern, score } = await state(page);
  for (const { ring, notches } of turnsToOpen(lantern)) {
    const { chosen } = await state(page);
    const choose = ring > chosen ? 'ArrowUp' : 'ArrowDown';
    for (let away = Math.abs(ring - chosen); away > 0; away--) await page.keyboard.press(choose);
    const turn = notches > 0 ? 'ArrowRight' : 'ArrowLeft';
    for (let left = Math.abs(notches); left > 0; left--) {
      if ((await state(page)).score === score) await page.keyboard.press(turn);
    }
  }
  expect(await state(page)).toMatchObject({ score: score + 1, flightMs: FLIGHT_MS });
}

export async function awaitLantern(page: Page) {
  await page.clock.runFor(FLIGHT_MS + LONG_FRAME_MS);
  expect((await state(page)).flightMs).toBe(0);
}
