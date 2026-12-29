import { expect, test, type Page } from '@playwright/test';
import { FARMER_ROOM, FARMER_SPEED, YARD } from '../../../src/logic/hens/rules';
import { FARMER_HALF_WIDTH } from '../../../src/logic/hens/steering';
import { watchForProblems } from '../support';
import {
  evidence,
  frames,
  frameTakes,
  hideTab,
  nextFrames,
  open,
  ownFrameClock,
  placeByChance,
  placeNextHens,
  skipDrawing,
  state,
  type FarmState,
} from './support';

const PHONE = { width: 375, height: 667 };
const WIDE = { width: 1440, height: 900 };

const farmer = async (page: Page) => (await state(page)).farmer;

const offBy = (page: Page, to: { x: number; y: number }) => async () => {
  const { screen } = await farmer(page);
  return Math.hypot(screen.x - to.x, screen.y - to.y);
};

async function expectStill(page: Page) {
  await nextFrames(page);
  const before = await farmer(page);
  await nextFrames(page);
  expect(await farmer(page)).toEqual(before);
}

const HENS_OUT_OF_HIS_WAY = [
  [-3, -5],
  [3, -5],
  [-3, 5],
  [3, 5],
  [3, 3.5],
];

const startAgain = async (page: Page) => {
  await page.keyboard.press('p');
  await placeNextHens(page, HENS_OUT_OF_HIS_WAY);
  await page.getByRole('button', { name: 'Start from level 1' }).click();
  await placeByChance(page);
  await nextFrames(page);
};

const FIRST_STRETCH_PX = 10;

const watchFirstStretch = (page: Page, fromY: number) =>
  page.evaluate((below) => {
    new MutationObserver((_, observer) => {
      const { farmer }: FarmState = JSON.parse(document.body.dataset.state!);
      if (farmer.screen.y >= below) return;
      Object.assign(window, { early: farmer.screen });
      observer.disconnect();
    }).observe(document.body, { attributeFilter: ['data-state'] });
  }, fromY - FIRST_STRETCH_PX);

const firstStretch = async (page: Page) => {
  const seen = await page.waitForFunction(() => (window as unknown as { early?: object }).early);
  return (await seen.jsonValue()) as { x: number; y: number };
};

for (const [size, name, axis, length] of [
  [PHONE, 'walk-375', 'z', YARD.length],
  [WIDE, 'walk-wide', 'x', YARD.width],
] as const) {
  test(`the up arrow walks up the screen to the fence, ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.setViewportSize(size);
    if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
    await open(page);
    await startAgain(page);
    const { farmer: start, hens } = await state(page);
    expect(hens).toHaveLength(5);
    await watchFirstStretch(page, start.screen.y);
    await page.keyboard.down('ArrowUp');
    const early = await firstStretch(page);
    expect(Math.abs(early.x - start.screen.x)).toBeLessThan(1);
    await evidence(page, name);
    await expect
      .poll(async () => (await farmer(page))[axis])
      .toBeCloseTo(FARMER_HALF_WIDTH - length / 2);
    await expectStill(page);
    expect(problems).toEqual([]);
  });
}

test('a finger walks the farmer to it, a second one is ignored', async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await open(page);
  const touch = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((point, id) => ({ ...point, id })),
    });
  for (const size of [PHONE, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await state(page)).width).toBe(size.width);
    const { hens } = await state(page);
    const first = { x: size.width * 0.3, y: size.height * 0.7 };
    while (hens.some(({ screen }) => Math.hypot(screen.x - first.x, screen.y - first.y) <= 28)) {
      first.x += 10;
    }
    await send('touchStart', first);
    await send('touchStart', first, { x: size.width * 0.8, y: size.height * 0.3 });
    await expect.poll(offBy(page, first)).toBeLessThan(1);
    await send('touchEnd');
  }
  await expectStill(page);
  expect(problems).toEqual([]);
  await context.close();
});

test('a key held when the window loses focus walks no further', async ({ page }) => {
  await skipDrawing(page);
  await open(page);
  const start = await farmer(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await farmer(page)).screen.x).toBeGreaterThan(start.screen.x);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expectStill(page);
});

const openWithoutDrawing = async (page: Page) => {
  await ownFrameClock(page);
  await skipDrawing(page);
  await page.setViewportSize(PHONE);
  await open(page);
};

const SHORT_WALK_METRES = 0.2;
const FRAME_MS = 1000 / 60;
const MOST_FRAMES_WALKED = 60;

const walkShortWay = (page: Page) =>
  page.evaluate(
    async ({ frameMs, metres, most }) => {
      const read = (): FarmState => JSON.parse(document.body.dataset.state!);
      const clock = window as unknown as { frameMs: number };
      const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
      const still = read();
      clock.frameMs = frameMs;
      let from = still;
      let to = still;
      for (let frame = 0; frame < most; frame++) {
        await nextFrame();
        to = read();
        if (from.milliseconds === still.milliseconds) from = to;
        const gone = Math.hypot(to.farmer.x - from.farmer.x, to.farmer.z - from.farmer.z);
        if (gone > metres) break;
      }
      clock.frameMs = 0;
      return { from, to };
    },
    { frameMs: FRAME_MS, metres: SHORT_WALK_METRES, most: MOST_FRAMES_WALKED },
  );

async function walked(page: Page) {
  const start = await farmer(page);
  const { from, to } = await walkShortWay(page);
  const metres = Math.hypot(to.farmer.x - from.farmer.x, to.farmer.z - from.farmer.z);
  return {
    across: Math.round(to.farmer.screen.x - start.screen.x),
    down: Math.round(to.farmer.screen.y - start.screen.y),
    speed: metres / ((to.milliseconds - from.milliseconds) / 1000),
  };
}

const LETTER_WALKS = [
  { codes: ['KeyW'], across: 0, down: -1 },
  { codes: ['KeyA'], across: -1, down: 0 },
  { codes: ['KeyS'], across: 0, down: 1 },
  { codes: ['KeyD'], across: 1, down: 0 },
  { codes: ['KeyW', 'KeyD'], across: 1, down: -1 },
  { codes: ['KeyS', 'KeyA'], across: -1, down: 1 },
];

test('W, A, S and D walk him on the screen as the arrows do, upright and sideways', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await openWithoutDrawing(page);
  await frameTakes(page, 0);
  for (const size of [PHONE, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await state(page)).width).toBe(size.width);
    for (const { codes, across, down } of LETTER_WALKS) {
      await startAgain(page);
      for (const code of codes) await page.keyboard.down(code);
      const gone = await walked(page);
      for (const code of codes) await page.keyboard.up(code);
      const way = { across: Math.sign(gone.across), down: Math.sign(gone.down) };
      expect(way, codes.join('+')).toEqual({ across, down });
      expect(gone.speed).toBeCloseTo(FARMER_SPEED);
    }
  }
  await startAgain(page);
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'z' }));
  });
  expect((await walked(page)).down).toBeLessThan(0);
  expect(problems).toEqual([]);
});

async function expectStandingAsTimePasses(page: Page) {
  await frameTakes(page, FRAME_MS);
  await expectStill(page);
  await frameTakes(page, 0);
}

test('held keys count one by one, not with modifiers, and are forgotten', async ({ page }) => {
  const problems = watchForProblems(page);
  await openWithoutDrawing(page);
  await nextFrames(page);
  const start = await farmer(page);
  await page.evaluate(() => {
    for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', [modifier]: true }));
    }
  });
  await expectStill(page);
  expect(await farmer(page)).toEqual(start);

  await frameTakes(page, 0);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('KeyA');
  await page.keyboard.up('ArrowLeft');
  expect((await walked(page)).across).toBeLessThan(0);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('KeyA');
  expect((await walked(page)).across).toBeLessThan(0);
  await page.keyboard.up('ArrowLeft');
  await expectStandingAsTimePasses(page);

  const forgetters = [
    async () => {
      await page.keyboard.press('p');
      await page.keyboard.press('p');
    },
    async () => {
      await hideTab(page, true);
      await hideTab(page, false);
      await page.keyboard.press('p');
    },
    () => page.evaluate(() => window.dispatchEvent(new Event('blur'))),
  ];
  for (const forgetHeldKeys of forgetters) {
    await startAgain(page);
    await page.keyboard.down('KeyA');
    expect((await walked(page)).across).toBeLessThan(0);
    await forgetHeldKeys();
    await expectStandingAsTimePasses(page);
    await page.keyboard.up('KeyA');
  }
  expect(problems).toEqual([]);
});

const watchCloseness = (page: Page) =>
  page.evaluate(() => {
    const seen = { closest: Infinity };
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const { farmer, hens }: FarmState = JSON.parse(document.body.dataset.state!);
      for (const hen of hens) {
        seen.closest = Math.min(seen.closest, Math.hypot(hen.x - farmer.x, hen.z - farmer.z));
      }
    }).observe(document.body, { attributeFilter: ['data-state'] });
  });

const closest = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { closest: number } }).seen.closest);

const away = async (page: Page, id: number) => {
  const { farmer, hens } = await state(page);
  return Math.hypot(hens[id]!.x - farmer.x, hens[id]!.z - farmer.z);
};

const TOUCHING = FARMER_ROOM + 0.15;
const PUSHED_FRAMES = 20;
const HENS_WALKED_AT = [0, 1];

const walkAt = (page: Page, id: number) =>
  page.waitForFunction(
    ({ id, touching, frames }) => {
      const { side, farmer, hens }: FarmState = JSON.parse(document.body.dataset.state!);
      const x = hens[id]!.x - farmer.x;
      const z = hens[id]!.z - farmer.z;
      const held = window as unknown as { pushed?: number };
      held.pushed = (held.pushed ?? 0) + (Math.hypot(x, z) < touching ? 1 : 0);
      const done = held.pushed >= frames;
      if (done) held.pushed = 0;
      const wanted =
        side === 'short'
          ? { ArrowLeft: -x, ArrowRight: x, ArrowUp: -z, ArrowDown: z }
          : { ArrowLeft: z, ArrowRight: -z, ArrowUp: -x, ArrowDown: x };
      for (const [code, distance] of Object.entries(wanted)) {
        const type = !done && distance > 0.1 ? 'keydown' : 'keyup';
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
      return done;
    },
    { id, touching: TOUCHING, frames: PUSHED_FRAMES },
  );

test('walking at a hen by key or by finger, the farmer never stands in her', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.setViewportSize(PHONE);
  if (!process.env.EVIDENCE_DIR) await skipDrawing(page);
  await open(page, process.env.EVIDENCE_DIR ? 'full' : 'lighter');
  await watchCloseness(page);
  for (const id of HENS_WALKED_AT) await walkAt(page, id);
  await evidence(page, 'round-a-hen');

  await page.mouse.move(0, PHONE.height - 1);
  await page.mouse.down();
  for (const id of HENS_WALKED_AT) {
    await expect(async () => {
      const { screen } = (await state(page)).hens[id]!;
      await page.mouse.move(screen.x, screen.y);
      expect(await away(page, id)).toBeLessThan(TOUCHING);
    }).toPass({ intervals: [50] });
    await frames(page, PUSHED_FRAMES / 2);
  }
  await page.mouse.up();
  expect(await closest(page)).toBeGreaterThanOrEqual(FARMER_ROOM - 1e-9);
  expect(problems).toEqual([]);
});
