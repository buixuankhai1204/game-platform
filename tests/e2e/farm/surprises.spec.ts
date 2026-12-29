import { expect, test, type Page } from '@playwright/test';
import { keptClear } from '../../../src/logic/hens/framing';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { STONE_SECONDS } from '../../../src/logic/hens/surprises';
import { watchForProblems } from '../support';
import {
  evidence,
  frameTakes,
  nextFrames,
  open,
  ownFrameClock,
  placeByChance,
  placeNextHens,
  skipDrawing,
  state,
  type FarmState,
  type Placed,
  type SeenSurprise,
} from './support';

const PHONE = { width: 375, height: 667 };
const WINDOWS = [PHONE, { width: 667, height: 375 }, { width: 768, height: 1024 }];
const WIDE = { width: 1440, height: 900 };

const startTimer = async (page: Page) => {
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await state(page)).milliseconds).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
};

const until = (page: Page, seconds: number) =>
  page.waitForFunction(
    (from) => {
      const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
      return surprise !== null && surprise.seconds >= from;
    },
    seconds,
    { polling: 'raf' },
  );

const watchThrow = (page: Page) =>
  page.evaluate(() => {
    const seen: SeenSurprise[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
      if (surprise) seen.push(surprise);
    }).observe(document.body, { attributeFilter: ['data-state'] });
  });

const seenThrow = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: SeenSurprise[] }).seen);

for (const size of [...WINDOWS, WIDE]) {
  test(`child and stone are in the picture at ${size.width} by ${size.height}`, async ({
    page,
  }) => {
    const problems = watchForProblems(page);
    await skipDrawing(page);
    await page.setViewportSize(size);
    await open(page, 'lighter', 'stone');
    await watchThrow(page);
    await nextFrames(page);
    expect((await state(page)).surprise).toBeNull();
    await startTimer(page);
    await expect.poll(async () => (await state(page)).running.length).toBeGreaterThan(0);
    await until(page, 3);
    const throwing = await seenThrow(page);
    expect(throwing.every(({ kind }) => kind === 'stone')).toBe(true);
    const places = throwing.flatMap(({ seconds, child, stone }) => [
      ...(seconds >= STONE_SECONDS.stands && seconds <= STONE_SECONDS.lands ? [child!] : []),
      ...(stone ? [stone] : []),
    ]);
    expect(throwing.some(({ stone }) => stone)).toBe(true);
    for (const { screen } of places) {
      expect(screen.y).toBeGreaterThan(keptClear(size.width, size.height));
      expect(screen.y).toBeLessThan(size.height);
      expect(screen.x).toBeGreaterThan(0);
      expect(screen.x).toBeLessThan(size.width);
    }
    expect(problems).toEqual([]);
  });
}

const HENS_AROUND_HIM = [
  [0, 1.3],
  [1.3, 0],
  [-1.3, 0],
  [0, -1.3],
  [1.2, 1.2],
];

const pickARunningHen = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ pressedFor: number; picked: number[] }>((done) => {
        let pressedFor: number | null = null;
        const key = (type: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { code }));
        const observer = new MutationObserver(() => {
          const { farmer, hens, running, picked, rings }: FarmState = JSON.parse(
            document.body.dataset.state!,
          );
          if (pressedFor !== null) {
            observer.disconnect();
            done({ pressedFor, picked });
            return;
          }
          if (rings.white !== null && running.includes(rings.white)) {
            pressedFor = rings.white;
            key('keydown', 'Space');
            return;
          }
          const away = (hen: Placed) => Math.hypot(hen.x - farmer.x, hen.z - farmer.z);
          const wanted = running.length > 0 ? hens.filter(({ id }) => running.includes(id)) : hens;
          const near = [...wanted].sort((one, other) => away(one) - away(other))[0]!;
          const x = near.x - farmer.x;
          const z = near.z - farmer.z;
          const ways = { ArrowLeft: -x, ArrowRight: x, ArrowUp: -z, ArrowDown: z };
          for (const [code, distance] of Object.entries(ways)) {
            key(distance > 0.2 ? 'keydown' : 'keyup', code);
          }
        });
        observer.observe(document.body, { attributeFilter: ['data-state'] });
      }),
  );

test('a hen is picked while she runs', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'lighter', 'stone');
  await page.keyboard.press('p');
  await placeNextHens(page, HENS_AROUND_HIM);
  await page.getByRole('button', { name: 'Start from level 1' }).click();
  await placeByChance(page);
  await frameTakes(page, 50);
  const { pressedFor, picked } = await pickARunningHen(page);
  expect(picked).toEqual([pressedFor]);
  expect(problems).toEqual([]);
});

test('a new round clears a stone in flight and waits for its own timer', async ({ page }) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page, 'lighter', 'stone');
  await startTimer(page);
  await until(page, 2);
  await page.keyboard.press('p');
  await expect.poll(async () => (await state(page)).name).toBe('Paused');
  expect((await state(page)).surprise!.stone).toBeDefined();
  await page.getByRole('button', { name: 'Start from level 1' }).click();
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await page.waitForTimeout(1500);
  const { surprise, running, milliseconds } = await state(page);
  expect({ surprise, running, milliseconds }).toEqual({
    surprise: null,
    running: [],
    milliseconds: 0,
  });
  await startTimer(page);
  await until(page, 0);
  expect(problems).toEqual([]);
});

test('turning the phone in the middle of a throw leaves the child in place', async ({ page }) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'lighter', 'stone');
  await startTimer(page);
  await until(page, 1.2);
  await page.keyboard.press('p');
  await expect.poll(async () => (await state(page)).name).toBe('Paused');
  const { x, z } = (await state(page)).surprise!.child!;
  await page.setViewportSize({ width: 667, height: 375 });
  await expect.poll(async () => (await state(page)).side).toBe('long');
  expect((await state(page)).surprise!.child).toMatchObject({ x, z });
  await page.keyboard.press('p');
  await expect.poll(async () => (await state(page)).surprise?.stone).toBeDefined();
  expect(problems).toEqual([]);
});

test('a stone needs no shader that was not built while loading', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    const link = WebGL2RenderingContext.prototype.linkProgram;
    Object.assign(window, { linked: 0 });
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      (window as unknown as { linked: number }).linked++;
      link.call(this, program);
    };
  });
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page, 'full', 'stone');
  const linked = () => page.evaluate(() => (window as unknown as { linked: number }).linked);
  const whileLoading = await linked();
  expect(whileLoading).toBeGreaterThan(0);
  await startTimer(page);
  await until(page, 2.8);
  expect(await linked()).toBe(whileLoading);
  expect(problems).toEqual([]);
});

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');

  for (const [level, before, after] of [
    [1, 'stone-before-375', 'stone-after-375'],
    [26, null, 'stone-30-hens'],
  ] as const) {
    test(`pictures ${after}`, async ({ page }) => {
      test.slow();
      const problems = watchForProblems(page);
      await ownFrameClock(page);
      await page.addInitScript(
        ([key, kept]) => localStorage.setItem(key!, kept!),
        [SAVE_KEY, JSON.stringify({ level })],
      );
      await page.setViewportSize(PHONE);
      await open(page, 'full', 'stone');
      await frameTakes(page, 100);
      await startTimer(page);
      const pictured = async (seconds: number, name: string) => {
        await until(page, seconds);
        await evidence(page, name);
      };
      if (before) await pictured(2.2, before);
      await pictured(3.1, after);
      expect((await state(page)).running.length).toBeGreaterThan(0);
      expect(problems).toEqual([]);
    });
  }
});
