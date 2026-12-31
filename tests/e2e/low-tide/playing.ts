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
  texts: ({ text: string } & Place)[];
  things: ThingOnScreen[];
  jars: ({ kind: number; held: number } & Place)[];
  pockets: ({ kind: number | null } & Place)[];
}

type Choose = (now: State) => ThingOnScreen | undefined;

export const PHONE = { width: 375, height: 667 };
export const FINGER_REACH = 31;

export const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
export const words = async (page: Page) =>
  (await state(page)).texts.map(({ text }) => text).join('\n');
export const nextFrame = (page: Page) => page.clock.runFor(48);

export async function open(page: Page, seed = 7) {
  await page.addInitScript((first) => {
    let last = first;
    Math.random = () => (last = (last * 48271) % 2147483647) / 2147483647;
  }, seed);
  await page.clock.install();
  await page.goto('/low-tide.html');
  await expect.poll(async () => (await state(page)).phase).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

export function middleOf({ left, right, top, bottom }: Place) {
  return { x: ((left + right) / 2) * PHONE.width, y: ((top + bottom) / 2) * PHONE.height };
}

export async function tapOn(page: Page, place: Place) {
  const { x, y } = middleOf(place);
  await page.touchscreen.tap(x, y);
  await nextFrame(page);
}

export async function untilCalm(page: Page) {
  await expect(async () => {
    await nextFrame(page);
    expect((await state(page)).waveMs).toBe(0);
  }).toPass({ timeout: 5_000, intervals: [1] });
}

const isWanted = ({ jars }: State, { kind }: ThingOnScreen) =>
  jars.some((jar) => jar.kind === kind);
const uncovered = ({ things }: State) => things.filter(({ covered }) => !covered);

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
