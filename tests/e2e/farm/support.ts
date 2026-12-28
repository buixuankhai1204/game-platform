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
  hens: (Placed & { id: number })[];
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
