import { expect, test, type Page } from '@playwright/test';
import { SOUND_NAMES } from '../../../src/farm/sound';
import { FRIGHT_SECONDS } from '../../../src/logic/hens/rules';
import { GUST_SECONDS } from '../../../src/logic/hens/wind';
import { watchForProblems } from '../support';
import {
  frames,
  frameTakes,
  open,
  ownFrameClock,
  skipDrawing,
  state,
  stateApartFromMusic,
  type FarmState,
  type SeenSurprise,
} from './support';

type Crossing = 'gust' | 'bird';

type Seen = Pick<FarmState, 'running' | 'lastSound' | 'wind'> & {
  surprise: SeenSurprise;
  bent: number | null;
};

interface Watched {
  linked: number;
  decoded: number;
  played: number;
  bent: number | null;
}

const PHONE = { width: 375, height: 667 };

const startTimer = async (page: Page) => {
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await state(page)).milliseconds).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
};

const watchPage = (page: Page) =>
  page.addInitScript(() => {
    const watched: Watched = { linked: 0, decoded: 0, played: 0, bent: null };
    Object.assign(window, { watched });
    const { start } = AudioBufferSourceNode.prototype;
    const { decodeAudioData } = BaseAudioContext.prototype;
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await decodeAudioData.apply(this, args);
      watched.decoded++;
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && this.context instanceof AudioContext) watched.played++;
      start.apply(this, args);
    };
    const gusts = new Set<WebGLUniformLocation>();
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram, getUniformLocation, uniform1f } = gl;
    gl.linkProgram = function (program) {
      watched.linked++;
      linkProgram.call(this, program);
    };
    gl.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'gustSeconds') gusts.add(location);
      return location;
    };
    gl.uniform1f = function (location, value) {
      if (location && gusts.has(location)) watched.bent = value;
      uniform1f.call(this, location, value);
    };
  });

const watched = (page: Page) =>
  page.evaluate(() => (window as unknown as { watched: Watched }).watched);

const watchOneCrossing = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Seen[]>((done) => {
        const seen: Seen[] = [];
        const observer = new MutationObserver(() => {
          const now: FarmState = JSON.parse(document.body.dataset.state!);
          const { surprise, running, lastSound, wind } = now;
          const { bent } = (window as unknown as { watched: Watched }).watched;
          if (surprise) seen.push({ surprise, running, lastSound, wind, bent });
          else if (seen.length > 0) {
            observer.disconnect();
            done(seen);
          }
        });
        observer.observe(document.body, { attributeFilter: ['data-state'] });
      }),
  );

async function openCrossing(page: Page, kind: Crossing, quality: 'full' | 'lighter' = 'lighter') {
  await ownFrameClock(page);
  await skipDrawing(page);
  await watchPage(page);
  await page.setViewportSize(PHONE);
  await open(page, quality, kind);
  await expect.poll(async () => (await watched(page)).decoded).toBe(SOUND_NAMES.length);
  expect((await state(page)).lastSound).toBe('press');
  await page.evaluate(() => {
    (window as unknown as { watched: Watched }).watched.played = 0;
  });
}

async function crossing(page: Page, kind: Crossing) {
  await openCrossing(page, kind);
  const seen = watchOneCrossing(page);
  await startTimer(page);
  return seen;
}

const until = (page: Page, seconds: number) =>
  page.waitForFunction(
    (from) => {
      const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
      return surprise !== null && surprise.seconds >= from;
    },
    seconds,
    { polling: 'raf' },
  );

test('a gust bends trees and grass with the wind of the state', async ({ page }) => {
  const problems = watchForProblems(page);
  const seen = await crossing(page, 'gust');
  const strongest = (from: number, to: number) =>
    Math.max(
      ...seen
        .filter(({ surprise: { seconds } }) => seconds >= from && seconds < to)
        .map(({ wind }) => wind.strength),
    );
  expect(strongest(0, 0.1)).toBeLessThan(0.6);
  expect(strongest(GUST_SECONDS.risen, GUST_SECONDS.calming)).toBeCloseTo(1);
  expect(seen.at(-1)!.wind.strength).toBeLessThan(0.6);
  for (const { surprise, bent } of seen) expect(bent).toBeCloseTo(surprise.seconds, 3);
  expect(problems).toEqual([]);
});

for (const kind of ['gust', 'bird'] as const) {
  test(`a ${kind} is heard once, as it starts`, async ({ page }) => {
    const problems = watchForProblems(page);
    const seen = await crossing(page, kind);
    expect(seen[0]!.surprise.seconds).toBeLessThan(0.1);
    expect(new Set(seen.map(({ lastSound }) => lastSound))).toEqual(new Set([kind]));
    expect((await watched(page)).played).toBe(1);
    expect(problems).toEqual([]);
  });

  test(`a ${kind} waits while the game is paused, and goes on`, async ({ page }) => {
    const problems = watchForProblems(page);
    await openCrossing(page, kind);
    const crossed = watchOneCrossing(page);
    await startTimer(page);
    await until(page, 0.5);
    await page.keyboard.press('p');
    await expect.poll(async () => (await state(page)).name).toBe('Paused');
    const paused = await stateApartFromMusic(page);
    expect(paused.surprise![kind]).toBeDefined();
    await frames(page, 10);
    expect(await stateApartFromMusic(page)).toEqual(paused);
    await page.keyboard.press('p');
    const seen = await crossed;
    const { seconds } = paused.surprise!;
    const next = seen.find(({ surprise }) => surprise.seconds > seconds)!;
    expect(next.surprise.seconds).toBeLessThan(seconds + 0.1);
    expect(seen.at(-1)!.surprise.seconds).toBeGreaterThan(seconds + 0.5);
    expect(problems).toEqual([]);
  });
}

test('a gust sends every hen running at 1 second, and none before', async ({ page }) => {
  const problems = watchForProblems(page);
  const seen = await crossing(page, 'gust');
  expect(seen.every(({ surprise }) => surprise.kind === 'gust')).toBe(true);
  const before = seen.filter(({ surprise }) => surprise.seconds < 0.95);
  const blown = seen.filter(
    ({ surprise: { seconds } }) => seconds > 1.05 && seconds < 0.95 + FRIGHT_SECONDS[0],
  );
  expect(before.length).toBeGreaterThan(0);
  expect(blown.length).toBeGreaterThan(0);
  for (const { running } of before) expect(running).toEqual([]);
  const { hens } = await state(page);
  for (const { running } of blown) expect(running).toHaveLength(hens.length);
  expect(seen.at(-1)!.surprise.gust!.x).toBeGreaterThan(seen[0]!.surprise.gust!.x + 9);
  expect(problems).toEqual([]);
});

test('a bird stoops over the yard and climbs away, seen from fence to fence', async ({ page }) => {
  const problems = watchForProblems(page);
  const seen = await crossing(page, 'bird');
  expect(seen.every(({ surprise }) => surprise.kind === 'bird')).toBe(true);
  const [first, last] = [seen[0]!.surprise, seen.at(-1)!.surprise];
  const flown = Math.hypot(last.bird!.x - first.bird!.x, last.bird!.z - first.bird!.z);
  const speed = flown / (last.seconds - first.seconds);
  expect(speed).toBeGreaterThan(4);
  expect(speed).toBeLessThan(8);
  const lowest = Math.min(...seen.map(({ surprise }) => surprise.bird!.y));
  expect(lowest).toBeGreaterThanOrEqual(2.2);
  expect(lowest).toBeLessThan(2.6);
  for (const { bird } of [first, last]) expect(bird!.y).toBeGreaterThan(4.5);
  const inPicture = seen.filter(({ surprise }) => {
    const { x, y } = surprise.bird!.screen;
    return x > 0 && x < PHONE.width && y > 0 && y < PHONE.height;
  });
  expect(inPicture.length).toBeGreaterThan(seen.length / 3);
  expect(problems).toEqual([]);
});

for (const kind of ['gust', 'bird'] as const) {
  test(`a ${kind} needs no shader that was not built while loading`, async ({ page }) => {
    test.slow();
    const problems = watchForProblems(page);
    await openCrossing(page, kind, 'full');
    const { linked } = await watched(page);
    expect(linked).toBeGreaterThan(0);
    await frameTakes(page, 50);
    const seen = watchOneCrossing(page);
    await startTimer(page);
    await seen;
    expect((await watched(page)).linked).toBe(linked);
    expect(problems).toEqual([]);
  });
}
