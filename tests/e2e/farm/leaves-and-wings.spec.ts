import { expect, test, type Page } from '@playwright/test';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import type { SurpriseKind } from '../../../src/logic/hens/surprises';
import { watchForProblems } from '../support';
import {
  keepCalmHens,
  evidence,
  frameTakes,
  loaded,
  nextFrames,
  ownFrameClock,
  skipDrawing,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };
const NIGHT = 3;
const CROWDED_EVENING = 26;
const STEP_SECONDS = 0.1;
const FAST_MS = 50;
const DRAWN_WITHIN_MS = 120_000;

const keepLevel = (page: Page, level: number) =>
  page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level })],
  );

const countPrograms = (page: Page) =>
  page.addInitScript(() => {
    const programs = { linked: 0 };
    Object.assign(window, { programs });
    const { linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      programs.linked++;
      linkProgram.call(this, program);
    };
  });

const linked = (page: Page) =>
  page.evaluate(() => (window as unknown as { programs: { linked: number } }).programs.linked);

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

const noneLeft = (page: Page) =>
  page.waitForFunction(
    () => (JSON.parse(document.body.dataset.state!) as FarmState).surprise === null,
    null,
    { polling: 'raf' },
  );

for (const kind of ['stone', 'gust', 'bird'] satisfies SurpriseKind[]) {
  for (const quality of ['full', 'lighter'] as const) {
    test(`a ${kind} at night needs no new shader in the ${quality} picture`, async ({ page }) => {
      const problems = watchForProblems(page);
      await ownFrameClock(page);
      await keepLevel(page, NIGHT);
      await countPrograms(page);
      await skipDrawing(page);
      await page.setViewportSize(PHONE);
      await keepCalmHens(page);
      await page.goto(`/?quality=${quality}&surprise=${kind}`);
      await loaded(page);
      expect((await state(page)).sky).toBe('night');
      const built = await linked(page);
      expect(built).toBeGreaterThan(0);
      await startTimer(page);
      await frameTakes(page, FAST_MS);
      await until(page, 0);
      await noneLeft(page);
      expect(await linked(page)).toBe(built);
      expect(problems).toEqual([]);
    });
  }
}

test('the wind is stronger in a gust than before it, and calm again after', async ({ page }) => {
  const problems = watchForProblems(page);
  await ownFrameClock(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await keepCalmHens(page);
  await page.goto('/?quality=lighter&surprise=gust');
  await loaded(page);
  const strongest = page.evaluate(
    () =>
      new Promise<{ before: number; during: number; after: number }>((done) => {
        const most = { before: 0, during: 0, after: 0 };
        let came = false;
        new MutationObserver((_, observer) => {
          const { surprise, wind }: FarmState = JSON.parse(document.body.dataset.state!);
          came ||= surprise !== null;
          const when = surprise ? 'during' : came ? 'after' : 'before';
          most[when] = Math.max(most[when], wind.strength);
          if (when !== 'after') return;
          observer.disconnect();
          done(most);
        }).observe(document.body, { attributeFilter: ['data-state'] });
      }),
  );
  await startTimer(page);
  await frameTakes(page, FAST_MS);
  const { before, during, after } = await strongest;
  expect(before).toBeGreaterThan(0);
  expect(before).toBeLessThan(0.5);
  expect(during).toBeCloseTo(1);
  expect(after).toBeLessThan(0.6);
  expect(problems).toEqual([]);
});

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');
  test.beforeEach(() => test.setTimeout(240_000));

  const drawWhenAsked = (page: Page) =>
    page.addInitScript(() => {
      const asked = Object.assign(window, { drawing: true });
      const context = WebGL2RenderingContext.prototype;
      for (const draw of ['drawArrays', 'drawElements', 'drawElementsInstanced'] as const) {
        const real = context[draw] as (...given: number[]) => void;
        context[draw] = function (this: unknown, ...given: number[]) {
          if (asked.drawing) real.apply(this, given);
        };
      }
    });

  const drawing = (page: Page, wanted: boolean) =>
    page.evaluate((value) => Object.assign(window, { drawing: value }), wanted);

  const drawnAt = async (page: Page, seconds: number) => {
    await drawing(page, false);
    await frameTakes(page, 25);
    await until(page, seconds);
    await frameTakes(page, 0);
    await drawing(page, true);
    await nextFrames(page);
  };

  async function openDrawn(page: Page, address: string, level: number, size: typeof PHONE) {
    await ownFrameClock(page);
    await keepLevel(page, level);
    await drawWhenAsked(page);
    await page.setViewportSize(size);
    await keepCalmHens(page);
    await page.goto(address);
    await loaded(page, DRAWN_WITHIN_MS);
    await drawing(page, false);
    await startTimer(page);
  }

  for (const [name, kind, quality, size, level, seconds] of [
    ['gust-wide', 'gust', 'full', WIDE, 1, 1.5],
    ['gust-375', 'gust', 'full', PHONE, 1, 1.7],
    ['gust-night-375', 'gust', 'full', PHONE, NIGHT, 1.7],
    ['gust-coming-0.7-375', 'gust', 'full', PHONE, CROWDED_EVENING, 0.7],
    ['gust-coming-0.95-375', 'gust', 'full', PHONE, CROWDED_EVENING, 0.95],
    ['gust-coming-0.7-lighter-375', 'gust', 'lighter', PHONE, CROWDED_EVENING, 0.7],
    ['gust-coming-0.95-lighter-375', 'gust', 'lighter', PHONE, CROWDED_EVENING, 0.95],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      const problems = watchForProblems(page);
      await openDrawn(page, `/?quality=${quality}&surprise=${kind}`, level, size);
      await drawnAt(page, seconds);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  type Moment = 'glides' | 'drops' | 'lowest' | 'climbs';

  const eagleDrawnWhenIt = async (page: Page, moment: Moment) => {
    await drawing(page, false);
    await frameTakes(page, 1000 / 60);
    await page.waitForFunction(
      (wanted) => {
        const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
        if (!surprise?.bird) return false;
        const seen = window as unknown as { lowest?: number };
        const height = surprise.bird.y;
        const { x, y } = surprise.bird.screen;
        const rising = height > (seen.lowest ?? Infinity);
        seen.lowest = Math.min(height, seen.lowest ?? Infinity);
        const there = {
          glides: x > 60 && x < innerWidth - 60 && y > 120 && y < innerHeight - 60,
          drops: !rising && height < 3.6,
          lowest: rising,
          climbs: rising && height > 3,
        }[wanted];
        if (there) Object.assign(window, { frameMs: 0 });
        return there;
      },
      moment,
      { polling: 'raf' },
    );
    await drawing(page, true);
    await nextFrames(page);
  };

  for (const [name, moment, quality, size, level] of [
    ['eagle-glides', 'glides', 'full', WIDE, 1],
    ['eagle-drops', 'drops', 'full', WIDE, 1],
    ['eagle-lowest', 'lowest', 'full', WIDE, 1],
    ['eagle-climbs', 'climbs', 'full', WIDE, 1],
    ['eagle-375', 'lowest', 'full', PHONE, 1],
    ['eagle-lighter-375', 'lowest', 'lighter', PHONE, 1],
    ['eagle-evening-crowd-375', 'lowest', 'full', PHONE, CROWDED_EVENING],
    ['eagle-night-375', 'lowest', 'full', PHONE, NIGHT],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      const problems = watchForProblems(page);
      await openDrawn(page, `/?quality=${quality}&surprise=bird`, level, size);
      await eagleDrawnWhenIt(page, moment);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  for (const [name, size, around] of [
    ['eagle-steps', WIDE, 80],
    ['eagle-steps-375', PHONE, 50],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      const problems = watchForProblems(page);
      await openDrawn(page, '/?quality=full&surprise=bird', 1, size);
      const pictures: string[] = [];
      for (let seconds = 0.1; seconds < 2.9; seconds += STEP_SECONDS) {
        await drawnAt(page, seconds);
        const { surprise } = await state(page);
        if (!surprise?.bird) break;
        const { x, y } = surprise.bird.screen;
        const kept = (at: number, most: number) =>
          Math.min(Math.max(at - around, 0), most - 2 * around);
        const clip = {
          x: kept(x, size.width),
          y: kept(y, size.height),
          width: 2 * around,
          height: 2 * around,
        };
        const image = (await page.screenshot({ clip })).toString('base64');
        pictures.push(
          `<div><img src="data:image/png;base64,${image}" width="240" style="display:block">${pictures.length + 1}: ${surprise.seconds.toFixed(2)} s</div>`,
        );
      }
      expect(problems).toEqual([]);
      await page.setViewportSize({ width: 1680, height: 1040 });
      await page.setContent(
        `<body style="margin:0;display:grid;grid-template-columns:repeat(7,240px);font:16px sans-serif">${pictures.join('')}</body>`,
      );
      await evidence(page, name);
    });
  }
});
