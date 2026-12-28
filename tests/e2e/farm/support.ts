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

const NEAR_ENOUGH = 0.2;

const ARROW_TOWARDS = {
  short: { x: ['ArrowLeft', 'ArrowRight'], z: ['ArrowUp', 'ArrowDown'] },
  long: { x: ['ArrowUp', 'ArrowDown'], z: ['ArrowRight', 'ArrowLeft'] },
} as const;

async function arrowUntil(
  page: Page,
  id: number,
  key: string,
  axis: 'x' | 'z',
  goal: number,
  from: number,
) {
  await page.keyboard.down(key);
  await page.waitForFunction(
    ({ id, axis, goal, from }) => {
      const s: FarmState = JSON.parse(document.body.dataset.state!);
      return s.rings.white === id || (goal - s.farmer[axis]) * Math.sign(goal - from) < 0.1;
    },
    { id, axis, goal, from },
  );
  await page.keyboard.up(key);
  await nextFrames(page);
}

export async function walkByKeys(page: Page, id: number) {
  await expect(async () => {
    for (const axis of ['x', 'z'] as const) {
      const { side, farmer, hens, rings } = await state(page);
      if (rings.white === id) return;
      const goal = hens[id]![axis];
      const away = goal - farmer[axis];
      if (Math.abs(away) <= NEAR_ENOUGH) continue;
      const key = ARROW_TOWARDS[side][axis][away < 0 ? 0 : 1];
      await arrowUntil(page, id, key, axis, goal, farmer[axis]);
    }
    expect((await state(page)).rings.white).toBe(id);
  }).toPass();
}

export async function pickByPointer(page: Page, id: number) {
  const { hens, picked } = await state(page);
  const count = picked.length;
  const done = async () => {
    await nextFrames(page);
    const now = await state(page);
    return now.picked.length > count || now.name !== 'Playing';
  };
  const { x, y } = hens[id]!.screen;
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (!(await done())) {
    await page.waitForFunction(
      (id) => JSON.parse(document.body.dataset.state!).rings.white === id,
      id,
    );
  }
  await page.mouse.up();
  if (await done()) return;
  await page.mouse.down();
  await page.mouse.up();
}
