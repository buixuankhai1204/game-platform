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

const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));

async function arrowUntil(page: Page, id: number, key: string, axis: 'x' | 'y', sign: number) {
  await page.keyboard.down(key);
  await page.waitForFunction(
    ({ id, axis, sign }) => {
      const s: FarmState = JSON.parse(document.body.dataset.state!);
      const hen = s.hens[id]!;
      return s.rings.white === id || (hen.screen[axis] - s.farmer.screen[axis]) * sign < 8;
    },
    { id, axis, sign },
  );
  await page.keyboard.up(key);
  await nextFrames(page);
}

export async function walkByKeys(page: Page, id: number) {
  await expect(async () => {
    for (const [axis, less, more] of [
      ['x', 'ArrowLeft', 'ArrowRight'],
      ['y', 'ArrowUp', 'ArrowDown'],
    ] as const) {
      const { farmer, hens, rings } = await state(page);
      if (rings.white === id) return;
      const away = hens[id]!.screen[axis] - farmer.screen[axis];
      if (Math.abs(away) >= 8) {
        await arrowUntil(page, id, away < 0 ? less : more, axis, Math.sign(away));
      }
    }
    expect((await state(page)).rings.white).toBe(id);
  }).toPass();
}

export async function pickByPointer(page: Page, id: number) {
  const { hens, picked } = await state(page);
  const { x, y } = hens[id]!.screen;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(async () => (await state(page)).rings.white).toBe(id);
  await page.mouse.up();
  if ((await state(page)).picked.length > picked.length) return;
  await page.mouse.down();
  await page.mouse.up();
}
