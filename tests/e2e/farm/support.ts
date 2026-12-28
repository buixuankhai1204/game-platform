import { expect, type Page } from '@playwright/test';

export interface Placed {
  x: number;
  z: number;
  screen: { x: number; y: number };
}

export interface FarmState {
  name: string;
  side: 'short' | 'long';
  width: number;
  height: number;
  corners: { x: number; y: number }[];
  farHenLength: number;
  farmer: Placed;
  hens: (Placed & { id: number; lift: number })[];
  level: number;
  picked: number[];
  rings: { white: number | null; red: number | null; yellow: number[] };
}

export async function state(page: Page): Promise<FarmState> {
  const json = await page.locator('body').getAttribute('data-state');
  return JSON.parse(json ?? '{}');
}

export async function open(page: Page) {
  await page.goto('/');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
}

export async function evidence(page: Page, name: string) {
  const folder = process.env.EVIDENCE_DIR;
  if (folder) await page.screenshot({ path: `${folder}/${name}.jpg`, quality: 85 });
}

export const nextFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

const NEXT_TO_HER = 0.9;
const CLEAR_OF_OTHERS = 0.6;
const CLEAR_ON_SCREEN_PX = 40;

export async function walkByKeys(page: Page, id: number) {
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
    { id, near: NEXT_TO_HER, clear: CLEAR_OF_OTHERS },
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
