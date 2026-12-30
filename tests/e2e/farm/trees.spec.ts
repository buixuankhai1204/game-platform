import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  keepCalmHens,
  evidence,
  frameTakes,
  loaded,
  nextFrames,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  walkUpAndTap,
} from './support';

const PHONE = { width: 375, height: 667 };
const SIDEWAYS = { width: 667, height: 375 };
const TABLET = { width: 768, height: 1024 };
const WIDE = { width: 1440, height: 900 };
const SLOW_FRAME_MS = 100;
const SECONDS_APART = 0.3;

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

test.describe('on a slow device', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('the lighter trees need no shader that was not built while loading', async ({ page }) => {
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await countPrograms(page);
    await skipDrawing(page);
    await keepCalmHens(page);
    await page.goto('/?surprise=none');
    await loaded(page);
    const built = await linked(page);
    expect(built).toBeGreaterThan(0);
    await walkUpAndTap(page);
    await frameTakes(page, SLOW_FRAME_MS);
    await expect.poll(async () => (await state(page)).quality).toBe('lighter');
    await nextFrames(page);
    expect(await linked(page)).toBe(built);
    expect(problems).toEqual([]);
  });
});

test.describe('pictures', () => {
  test.skip(!process.env.EVIDENCE_DIR, 'only drawn as evidence');
  test.beforeEach(() => test.slow());

  for (const [name, size, quality] of [
    ['trees-375', PHONE, 'full'],
    ['trees-sideways', SIDEWAYS, 'full'],
    ['trees-tablet', TABLET, 'full'],
    ['trees-wide', WIDE, 'full'],
    ['trees-lighter-375', PHONE, 'lighter'],
  ] as const) {
    test(`pictures ${name}`, async ({ page }) => {
      const problems = watchForProblems(page);
      await page.setViewportSize(size);
      await open(page, quality);
      await nextFrames(page);
      await evidence(page, name);
      expect(problems).toEqual([]);
    });
  }

  test('pictures trees-in-wind', async ({ page }) => {
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await page.setViewportSize(WIDE);
    await open(page, 'full');
    await frameTakes(page, 0);
    for (const name of ['trees-in-wind', 'trees-in-wind-2', 'trees-in-wind-3', 'trees-in-wind-4']) {
      await page.evaluate(async (apart) => {
        const blown = (): number => JSON.parse(document.body.dataset.state!).wind.seconds;
        const from = blown();
        Object.assign(window, { frameMs: 100 });
        while (blown() - from < apart) await new Promise((done) => requestAnimationFrame(done));
        Object.assign(window, { frameMs: 0 });
      }, SECONDS_APART - 0.001);
      await evidence(page, name);
    }
    expect(problems).toEqual([]);
  });
});
