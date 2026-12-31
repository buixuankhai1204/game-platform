import { expect, type Page } from '@playwright/test';

export const GAME = { width: 320, height: 192 };

export interface State {
  x: number;
  y: number;
  collected: number;
  total: number;
}

export function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    const bad = m.type() === 'error' || m.type() === 'warning';
    if (bad && !m.text().includes('GL Driver Message')) problems.push(m.text());
  });
  return problems;
}

export async function state(page: Page): Promise<State> {
  const json = await page.locator('body').getAttribute('data-state');
  return JSON.parse(json ?? '{}');
}

export async function open(page: Page) {
  await page.goto('/coin-room.html');
  await expect.poll(async () => (await state(page)).total).toBeGreaterThan(0);
}

export async function pointAt(page: Page, x: number, y: number) {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('no canvas');
  await page.mouse.move(
    box.x + (x / GAME.width) * box.width,
    box.y + (y / GAME.height) * box.height,
  );
}

export async function evidence(page: Page, name: string) {
  const folder = process.env.EVIDENCE_DIR;
  if (folder) await page.screenshot({ path: `${folder}/${name}.png` });
}

export async function writeInWideLetters(page: Page) {
  await page.addInitScript(() => {
    const { prototype } = CanvasRenderingContext2D;
    const font = Object.getOwnPropertyDescriptor(prototype, 'font')!;
    Object.defineProperty(prototype, 'font', {
      ...font,
      set(value: string) {
        font.set!.call(this, value.replace('system-ui', "Verdana, 'DejaVu Sans'"));
      },
    });
  });
}

export const widthOfLetters = (page: Page, family: string) =>
  page.evaluate((name) => {
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = `100px ${name}`;
    return pen.measureText('Tap or press Space').width;
  }, family);
