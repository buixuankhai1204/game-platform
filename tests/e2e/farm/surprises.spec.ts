import { expect, test, type Page } from '@playwright/test';
import { keptClear } from '../../../src/logic/hens/framing';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import {
  MODE_SECONDS,
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
} from '../../../src/logic/hens/rules';
import { STONE_SECONDS } from '../../../src/logic/hens/surprises';
import { FLOATING_FEATHERS, STARTLED_FEATHERS } from '../../../src/farm/feathers';
import { MANNERS, type Temper } from '../../../src/logic/hens/tempers';
import { watchForProblems } from '../support';
import {
  keepCalmHens,
  evidence,
  frames,
  frameTakes,
  hideTab,
  loaded,
  nextFrames,
  open,
  ownFrameClock,
  pickByKeys,
  placeByChance,
  placeNextHens,
  skipDrawing,
  state,
  stateApartFromMusic,
  type FarmState,
  type Placed,
  type SeenSurprise,
  startAgain,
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

const someRun = (page: Page) =>
  page.waitForFunction(
    () => (JSON.parse(document.body.dataset.state!) as FarmState).running.length > 0,
    undefined,
    { polling: 'raf' },
  );

const someStone = (page: Page) =>
  page.waitForFunction(
    () => (JSON.parse(document.body.dataset.state!) as FarmState).surprise?.stone !== undefined,
    undefined,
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
    await someRun(page);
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
  await startAgain(page);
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
  await startAgain(page);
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

const TIME_TO_DRAW_MS = 300_000;
const FAST_MS = 100;
const SLOW_MS = 2;

const slowDownAt = (page: Page, seconds: number) =>
  page.waitForFunction(
    ({ from, frameMs }) => {
      const { surprise }: FarmState = JSON.parse(document.body.dataset.state!);
      if (surprise === null || surprise.seconds < from) return false;
      return Object.assign(window, { frameMs });
    },
    { from: seconds, frameMs: SLOW_MS },
    { polling: 'raf' },
  );

const keepLevel = (page: Page, level: number, hens?: Temper) =>
  page.addInitScript(
    ([key, kept]) => localStorage.setItem(key!, kept!),
    [SAVE_KEY, JSON.stringify({ level, hens })],
  );

const keepDrawing = (page: Page) =>
  page.addInitScript(() => {
    const drawing = Object.getOwnPropertyDescriptors(WebGL2RenderingContext.prototype);
    Object.assign(window, { drawing });
  });

const swapDrawing = (page: Page) =>
  page.evaluate(() => {
    const kept = window as unknown as { drawing: PropertyDescriptorMap };
    const { prototype } = WebGL2RenderingContext;
    const now = Object.getOwnPropertyDescriptors(prototype);
    Object.defineProperties(prototype, kept.drawing);
    kept.drawing = now;
  });

async function pictureOf(page: Page, name: string) {
  if (!process.env.EVIDENCE_DIR) return;
  await swapDrawing(page);
  await nextFrames(page);
  await evidence(page, name);
  await swapDrawing(page);
}

async function prepareLevel2(page: Page, hens?: Temper) {
  await keepLevel(page, 2, hens);
  await ownFrameClock(page);
  await keepDrawing(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
}

async function openWithStones(page: Page) {
  await prepareLevel2(page);
  await open(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter', 'stone');
}

test('level 2 brings a surprise by chance, 4 to 9 seconds after the timer', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await prepareLevel2(page);
  await keepCalmHens(page);
  await page.goto('/?quality=lighter');
  await loaded(page);
  await startTimer(page);
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, 0);
  const { milliseconds, surprise } = await state(page);
  const startedAt = milliseconds / 1000 - surprise!.seconds;
  expect(startedAt).toBeGreaterThan(3.99);
  expect(startedAt).toBeLessThan(9.01);
  expect(problems).toEqual([]);
});

for (const [how, pause, resume] of [
  ['P', (page: Page) => page.keyboard.press('p'), (page: Page) => page.keyboard.press('p')],
  [
    'a hidden tab',
    async (page: Page) => {
      await hideTab(page, true);
      await hideTab(page, false);
    },
    (page: Page) => page.mouse.click(40, 600),
  ],
] as const) {
  test(`${how} freezes a stone in the air, and it lands afterwards`, async ({ page }) => {
    test.slow();
    const problems = watchForProblems(page);
    await openWithStones(page);
    await startTimer(page);
    await frameTakes(page, FAST_MS);
    await slowDownAt(page, STONE_SECONDS.throws + 0.1);
    await pause(page);
    await expect.poll(async () => (await state(page)).name).toBe('Paused');
    const frozen = await stateApartFromMusic(page);
    expect(frozen.surprise!.stone!.y).toBeGreaterThan(0.1);
    await frameTakes(page, FAST_MS);
    await frames(page, 10);
    expect(await stateApartFromMusic(page)).toEqual(frozen);
    await resume(page);
    await someRun(page);
    expect(problems).toEqual([]);
  });
}

const passes = (page: Page, from: FarmState, seconds: number) =>
  page.waitForFunction(
    (until) => (JSON.parse(document.body.dataset.state!) as FarmState).wind.seconds >= until,
    from.wind.seconds + seconds,
    { polling: 'raf' },
  );

test('a stone throws feathers and leaves all hens uneasy, but not in a new round', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await openWithStones(page);
  await startTimer(page);
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, STONE_SECONDS.lands);
  const landed = await state(page);
  expect(landed.running.length).toBeGreaterThan(0);
  expect(landed.feathers).toBe(landed.running.length * STARTLED_FEATHERS);
  for (const { uneasy } of landed.hens) expect(uneasy).toBeGreaterThan(7.5);
  await frameTakes(page, FAST_MS);
  await passes(page, landed, 4);
  await page.keyboard.press('p');
  await expect.poll(async () => (await state(page)).name).toBe('Paused');
  const frozen = await stateApartFromMusic(page);
  expect(frozen).toMatchObject({ running: [], feathers: 0 });
  for (const { uneasy } of frozen.hens) expect(uneasy).toBeLessThan(4.5);
  for (const { uneasy } of frozen.hens) expect(uneasy).toBeGreaterThan(0);
  await frames(page, 10);
  expect(await stateApartFromMusic(page)).toEqual(frozen);
  await startAgain(page);
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  for (const { uneasy } of (await state(page)).hens) expect(uneasy).toBeUndefined();
  expect(problems).toEqual([]);
});

test('a wild flock is wild again 8 seconds after a stone', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await prepareLevel2(page, 'wild');
  await page.goto('/?quality=lighter');
  await loaded(page);
  await placeNextHens(page, []);
  await startTimer(page);
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, 0);
  await placeByChance(page);
  expect((await state(page)).surprise!.kind).toBe('stone');
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, STONE_SECONDS.lands);
  const landed = await state(page);
  for (const { uneasy } of landed.hens) expect(uneasy).toBeGreaterThan(7.5);
  await frameTakes(page, FAST_MS);
  await passes(page, landed, 8.2);
  await frameTakes(page, SLOW_MS);
  const { hensAre, hens, running } = await state(page);
  expect({ hensAre, running }).toEqual({ hensAre: 'wild', running: [] });
  expect(hens.filter(({ uneasy }) => uneasy !== undefined)).toEqual([]);
  const paces = hens.flatMap(({ pace }) => pace ?? []);
  const [slowest, fastest] = MANNERS.wild.onTheWay!.pace;
  expect(paces.length).toBeGreaterThan(0);
  expect(Math.min(...paces)).toBeGreaterThanOrEqual(slowest);
  expect(Math.max(...paces)).toBeLessThanOrEqual(fastest);
  expect(problems).toEqual([]);
});

test('wild hens stand no longer after a gust than wild hens do', async ({ page }) => {
  const problems = watchForProblems(page);
  await prepareLevel2(page, 'wild');
  await open(page, 'lighter', 'gust');
  await startTimer(page);
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, 1);
  const { hens, running } = await state(page);
  expect(running).toHaveLength(hens.length);
  const longest = MODE_SECONDS.wanderer.stand[1] * MANNERS.wild.stopsLast;
  for (const { left } of hens) expect(left).toBeLessThanOrEqual(longest);
  expect(problems).toEqual([]);
});

async function loseDuringThrow(page: Page) {
  await openWithStones(page);
  await pickByKeys(page, 0);
  await page.waitForTimeout(PICK_GAP_SECONDS * 1000 + 50);
  const lost = await page.evaluate(
    ({ from, to, fast, slow }) =>
      new Promise<FarmState>((done) => {
        const key = (type: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { code }));
        const observer = new MutationObserver(() => {
          const now: FarmState = JSON.parse(document.body.dataset.state!);
          const { name, farmer, hens, picked, rings, surprise } = now;
          const flies = surprise !== null && surprise.seconds >= from && surprise.seconds < to;
          const over = name !== 'Playing';
          Object.assign(window, { frameMs: flies || over ? slow : fast });
          const her = hens[picked[0]!]!;
          const x = her.x - farmer.x;
          const z = her.z - farmer.z;
          const ways = { ArrowLeft: -x, ArrowRight: x, ArrowUp: -z, ArrowDown: z };
          for (const [code, distance] of Object.entries(ways)) {
            key(!over && distance > 0.2 ? 'keydown' : 'keyup', code);
          }
          if (over) {
            observer.disconnect();
            done(now);
          } else if (flies && rings.white === her.id) {
            key('keydown', 'Space');
            key('keyup', 'Space');
          }
        });
        observer.observe(document.body, { attributeFilter: ['data-state'] });
      }),
    {
      from: STONE_SECONDS.throws + 0.3,
      to: STONE_SECONDS.lands - 0.1,
      fast: FAST_MS,
      slow: SLOW_MS,
    },
  );
  expect(lost.name).toBe('Lost');
  expect(lost.surprise!.stone!.y).toBeGreaterThan(0.1);
  return lost;
}

const standing = ({ hens }: FarmState) => hens.map(({ id, x, z }) => ({ id, x, z }));

test('a round lost during a throw moves no hen, and the stone still lands', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  const lost = await loseDuringThrow(page);
  await pictureOf(page, 'lost-during-throw');
  await frameTakes(page, FAST_MS);
  await slowDownAt(page, STONE_SECONDS.lands + 0.1);
  const landed = await state(page);
  expect(landed.surprise!.stone!.y).toBeLessThan(0.1);
  expect(landed.running).toEqual([]);
  await frameTakes(page, FAST_MS);
  await expect.poll(async () => (await state(page)).surprise).toBeNull();
  const after = await state(page);
  expect(standing(after)).toEqual(standing(lost));
  expect(after).toMatchObject({ name: 'Lost', running: [], lastSound: lost.lastSound });
  expect(problems).toEqual([]);
});

test('the round after one lost during a throw starts with no stone', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await loseDuringThrow(page);
  await page.waitForTimeout(ROUND_OVER_WAIT_SECONDS * 1000 + 50);
  expect((await state(page)).surprise!.stone).toBeDefined();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  const fresh = { level: 2, surprise: null, running: [], milliseconds: 0 };
  expect(await state(page)).toMatchObject(fresh);
  await frameTakes(page, FAST_MS);
  await frames(page, 10);
  expect(await state(page)).toMatchObject(fresh);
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
  await someStone(page);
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
      await keepLevel(page, level);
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

  test('pictures stone-lands and stone-two-seconds-later', async ({ page }) => {
    test.setTimeout(TIME_TO_DRAW_MS);
    const problems = watchForProblems(page);
    await ownFrameClock(page);
    await keepLevel(page, 11);
    await page.setViewportSize(PHONE);
    await page.goto('/?quality=full&surprise=stone');
    await loaded(page, TIME_TO_DRAW_MS / 2);
    await frameTakes(page, FAST_MS);
    await startTimer(page);
    await slowDownAt(page, STONE_SECONDS.lands + 0.1);
    const landed = await state(page);
    expect(landed.feathers).toBeGreaterThan(0);
    await evidence(page, 'stone-lands');
    await frameTakes(page, FAST_MS);
    await passes(page, landed, 2 - 0.1);
    await frameTakes(page, SLOW_MS);
    const later = await state(page);
    expect(later.feathers).toBe(landed.running.length * FLOATING_FEATHERS);
    for (const { uneasy } of later.hens) expect(uneasy).toBeGreaterThan(5);
    await evidence(page, 'stone-two-seconds-later');
    expect(problems).toEqual([]);
  });
});
