import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems } from '../support';
import {
  expectAllOnScreen,
  loseRound,
  middleOf,
  open,
  PHONE,
  pickFirst,
  press,
  state,
  tap,
  untilCalm,
  untilFilled,
  unwanted,
  wanted,
  type Place,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const SIDEWAYS = { width: PHONE.height, height: PHONE.width };

async function look(page: Page, name: string) {
  await expectAllOnScreen(page);
  await evidence(page, name);
}

test('every state of a round is drawn without a problem', async ({ page }) => {
  test.slow(!!process.env.EVIDENCE_DIR, 'really draws');
  const problems = watchForProblems(page);
  await open(page);
  await look(page, 'low-tide-ready');
  await tap(page);
  await untilFilled(page, 6);
  await pickFirst(page, unwanted, wanted);
  await untilCalm(page);
  await press(page, 'Space');
  await page.clock.runFor(700);
  await look(page, 'low-tide-playing');

  while ((await state(page)).waveMs === 0) await pickFirst(page, wanted, unwanted);
  await page.clock.runFor(200);
  await evidence(page, 'low-tide-wave');
  await press(page, 'p');
  await look(page, 'low-tide-paused');
  await press(page, 'p');
  await untilCalm(page);
  await page.setViewportSize(SIDEWAYS);
  await page.clock.runFor(1000);
  await look(page, 'low-tide-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await loseRound(page);
  await page.clock.runFor(450);
  await look(page, 'low-tide-over');
  expect(problems).toEqual([]);
});

const widthOf = ({ left, right }: Place) => right - left;

test('a picked thing flies to its place, and a full jar swells', async ({ page }) => {
  await open(page);
  await tap(page);
  for (const [choose, holders] of [
    [wanted, 'jars'],
    [unwanted, 'pockets'],
  ] as const) {
    const thing = await pickFirst(page, choose);
    const holderOf = (now: State) => now[holders].find(({ kind }) => kind === thing.kind)!;
    const wayLeft = async () => {
      const now = await state(page);
      const [a, b] = [middleOf(now.flights[0]!), middleOf(holderOf(now))];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    expect((await state(page)).flights).toMatchObject([{ kind: thing.kind }]);
    const first = await wayLeft();
    await page.clock.runFor(100);
    expect(await wayLeft()).toBeLessThan(first);
    await page.clock.runFor(200);
    expect((await state(page)).flights).toEqual([]);
  }

  const calmWidth = widthOf((await state(page)).jars[0]!);
  await untilFilled(page, 1);
  await page.clock.runFor(300);
  const widest = async () => Math.max(...(await state(page)).jars.map(widthOf));
  expect(await widest()).toBeGreaterThan(calmWidth * 1.05);
  await page.clock.runFor(1000);
  expect(await widest()).toBeCloseTo(calmWidth, 5);
});

test('things slide in with the wave, and a red ring closes on the lost thing', async ({ page }) => {
  await open(page);
  await tap(page);
  while ((await state(page)).waveMs === 0) await pickFirst(page, wanted, unwanted);
  const newest = async () => (await state(page)).things.at(-1)!.top;
  const first = await newest();
  await page.clock.runFor(200);
  const later = await newest();
  expect(later).toBeLessThan(first);
  await page.keyboard.press('p');
  await page.clock.runFor(200);
  const paused = await newest();
  await page.clock.runFor(200);
  expect(await newest()).toBe(paused);
  await press(page, 'p');
  await untilCalm(page);
  expect(await newest()).toBeLessThan(later);

  const { id } = await loseRound(page);
  const wide = widthOf((await state(page)).lostRing!);
  await page.clock.runFor(600);
  const { lostRing, things } = await state(page);
  expect(widthOf(lostRing!)).toBeLessThan(wide / 1.5);
  const lost = things.find((thing) => thing.id === id)!;
  expect(middleOf(lostRing!).x).toBeCloseTo(middleOf(lost).x, 3);
});
