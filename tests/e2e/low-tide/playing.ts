import { expect, type Page } from '@playwright/test';

export interface Place {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ThingOnScreen extends Place {
  id: number;
  kind: number;
  covered: boolean;
}

export interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  waveMs: number;
  lost: number | null;
  filled: number;
  picksLeft: number;
  best: number;
  marked: ({ id: number } & Place) | null;
  lostRing: Place | null;
  flights: ({ kind: number } & Place)[];
  texts: ({ text: string } & Place)[];
  things: ThingOnScreen[];
  jars: ({ kind: number; held: number } & Place)[];
  pockets: ({ kind: number | null; shown: number | null } & Place)[];
}

export type Choose = (now: State) => ThingOnScreen | undefined;

export const PHONE = { width: 375, height: 667 };
const FINGER_REACH = 31;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const phase = async (page: Page) => (await state(page)).phase;
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

const skipDrawing = (page: Page) =>
  page.addInitScript(() => {
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      prototype.drawArrays = prototype.drawElements = () => {};
    }
  });

export async function open(page: Page, seed = 7) {
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
  await page.addInitScript((first) => {
    let last = first;
    Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
  }, seed);
  await page.clock.install();
  await page.goto('/low-tide.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export function middleOf({ left, right, top, bottom }: Place, screen = PHONE) {
  return { x: ((left + right) / 2) * screen.width, y: ((top + bottom) / 2) * screen.height };
}

export async function tapOn(page: Page, place: Place) {
  const { x, y } = middleOf(place, page.viewportSize()!);
  await page.touchscreen.tap(x, y);
  await nextFrame(page);
}

export async function tap(page: Page) {
  await page.touchscreen.tap(PHONE.width / 2, 320);
  await nextFrame(page);
}

export async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await nextFrame(page);
}

export async function expectAllOnScreen(page: Page) {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const screen = page.viewportSize()!;
  expect(Math.min(canvas.x, canvas.y)).toBeGreaterThanOrEqual(0);
  expect(canvas.x + canvas.width).toBeLessThanOrEqual(screen.width);
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(screen.height);
  const { texts, things, jars, pockets } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of [...texts, ...things, ...jars, ...pockets]) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

export const beachOf = ({ things, jars, pockets, filled, picksLeft }: State) => ({
  ids: things.map(({ id }) => id),
  held: jars.map(({ kind, held }) => [kind, held]),
  pocketed: pockets.map(({ kind }) => kind),
  filled,
  picksLeft,
});

export async function untilCalm(page: Page) {
  await expect(async () => {
    await nextFrame(page);
    expect((await state(page)).waveMs).toBe(0);
  }).toPass({ timeout: 5_000, intervals: [1] });
}

export const isWanted = ({ jars }: State, { kind }: { kind: number }) =>
  jars.some((jar) => jar.kind === kind);
export const uncovered = ({ things }: State) => things.filter(({ covered }) => !covered);

export const wanted: Choose = (now) => uncovered(now).find((thing) => isWanted(now, thing));
export const unwanted: Choose = (now) => uncovered(now).find((thing) => !isWanted(now, thing));

export async function pickFirst(page: Page, ...choices: Choose[]): Promise<ThingOnScreen> {
  await untilCalm(page);
  const now = await state(page);
  const thing = choices.map((choose) => choose(now)).find((found) => found !== undefined);
  if (!thing) throw new Error('nothing to pick');
  await tapOn(page, thing);
  return thing;
}

export async function untilFilled(page: Page, jars: number) {
  while ((await state(page)).filled < jars) await pickFirst(page, wanted, unwanted);
}

export async function loseRound(page: Page): Promise<ThingOnScreen> {
  let last = await pickFirst(page, unwanted, wanted);
  while ((await state(page)).phase === 'playing') last = await pickFirst(page, unwanted, wanted);
  return last;
}

export function heldDown({ things }: State): ThingOnScreen {
  const isClearOf = (thing: ThingOnScreen) => (other: ThingOnScreen) => {
    const [a, b] = [middleOf(thing), middleOf(other)];
    return Math.hypot(a.x - b.x, a.y - b.y) > FINGER_REACH + 1;
  };
  return things.find(
    (thing, index) => thing.covered && things.slice(index + 1).every(isClearOf(thing)),
  )!;
}
