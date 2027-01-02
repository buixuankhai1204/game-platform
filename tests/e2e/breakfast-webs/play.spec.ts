import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems, widthOfLetters, writeInWideLetters } from '../support';

interface State {
  phase: 'ready' | 'playing' | 'paused' | 'over';
  score: number;
  best: number;
  marker: number;
  zone: { start: number; width: number };
  texts: { text: string; left: number; right: number; top: number; bottom: number }[];
}

const PHONE = { width: 375, height: 667 };
const PAUSE_BUTTON = { x: 340, y: 35 };

test.use({ viewport: PHONE, hasTouch: true });

const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(document.body.dataset.state ?? '{}'));
const phase = async (page: Page) => (await state(page)).phase;
const words = async (page: Page) => (await state(page)).texts.map(({ text }) => text).join('\n');

const press = (page: Page) => page.keyboard.press('Space');
const tap = (page: Page) => page.touchscreen.tap(PHONE.width / 2, 600);

async function start(page: Page) {
  await page.clock.install();
  await page.goto('/breakfast-webs.html');
  await expect.poll(() => phase(page)).toBe('ready');
  await page.clock.pauseAt(Date.now() + 60_000);
}

async function runUntil(page: Page, wanted: (state: State) => boolean) {
  await expect(async () => {
    await page.clock.runFor(48);
    expect(wanted(await state(page))).toBe(true);
  }).toPass({ timeout: 10_000, intervals: [1] });
}

const inLight = ({ marker, zone }: State) =>
  marker > zone.start && marker < zone.start + zone.width;

async function hit(page: Page, act: typeof tap) {
  await runUntil(page, inLight);
  await act(page);
}

async function miss(page: Page, act: typeof tap) {
  await runUntil(page, (now) => !inLight(now));
  await act(page);
}

async function fingers(page: Page) {
  const touch = await page.context().newCDPSession(page);
  type Finger = { x: number; y: number; id: number };
  return (type: 'touchStart' | 'touchEnd', touchPoints: Finger[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function expectAllOnScreen(page: Page) {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const screen = page.viewportSize()!;
  expect(Math.min(canvas.x, canvas.y)).toBeGreaterThanOrEqual(0);
  expect(canvas.x + canvas.width).toBeLessThanOrEqual(screen.width);
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(screen.height);
  const { texts } = await state(page);
  expect(texts.length).toBeGreaterThan(0);
  for (const { left, right, top, bottom } of texts) {
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(Math.max(right, bottom)).toBeLessThanOrEqual(1);
  }
}

async function expectNoTextOverAnother(page: Page) {
  await page.clock.runFor(48);
  await expectAllOnScreen(page);
  const { texts } = await state(page);
  texts.forEach((one, nth) => {
    for (const other of texts.slice(nth + 1)) {
      const besides = one.right <= other.left || other.right <= one.left;
      const above = one.bottom <= other.top || other.bottom <= one.top;
      expect(besides || above, `"${one.text}" lies over "${other.text}"`).toBe(true);
    }
  });
}

const WAYS = [
  {
    name: 'touch',
    act: tap,
    pause: (page: Page) => page.touchscreen.tap(PAUSE_BUTTON.x, PAUSE_BUTTON.y),
  },
  { name: 'keyboard', act: press, pause: (page: Page) => page.keyboard.press('p') },
];

for (const { name, act, pause } of WAYS) {
  test(`a round is played, paused, ended and started again by ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    const look = async (picture: string) => {
      await page.clock.runFor(48);
      await expectAllOnScreen(page);
      if (name === 'touch') await evidence(page, picture);
    };
    await start(page);
    await look('breakfast-webs-ready');
    expect(await words(page)).toContain('Press P to pause');
    await act(page);
    await hit(page, act);
    await look('breakfast-webs-playing');
    expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });

    await pause(page);
    const { marker } = await state(page);
    await look('breakfast-webs-paused');
    await page.clock.runFor(1000);
    expect(await state(page)).toMatchObject({ phase: 'paused', marker, score: 1 });
    await act(page);
    expect(await phase(page)).toBe('playing');

    await miss(page, act);
    expect(await state(page)).toMatchObject({ phase: 'over', score: 1, best: 1 });
    await page.clock.runFor(200);
    await act(page);
    await look('breakfast-webs-over');
    expect(await words(page)).toContain('for the start screen');
    expect(await phase(page)).toBe('over');
    await page.clock.runFor(600);
    await act(page);
    await page.clock.runFor(48);
    expect(await state(page)).toMatchObject({ phase: 'ready', score: 0, best: 1 });
    await act(page);
    await page.clock.runFor(48);
    expect(await state(page)).toMatchObject({ phase: 'playing', score: 0, best: 1 });
    expect(problems).toEqual([]);
  });
}

test('hiding the tab pauses, and coming back does not resume', async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  await tap(page);
  await page.clock.runFor(100);
  await setHidden(page, true);
  const { marker } = await state(page);
  await page.clock.runFor(1000);
  await setHidden(page, false);
  await page.clock.runFor(1000);
  expect(await state(page)).toMatchObject({ phase: 'paused', marker });
  await page.keyboard.press('p');
  expect(await phase(page)).toBe('playing');
  expect(problems).toEqual([]);
});

test('after three restarts one tap scores once and a held key starts nothing', async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  for (let round = 0; round < 3; round++) {
    await tap(page);
    await miss(page, tap);
    await page.clock.runFor(600);
    await page.keyboard.down('Space');
    await page.clock.runFor(48);
    await page.keyboard.down('Space');
    expect(await phase(page)).toBe('ready');
    await page.keyboard.up('Space');
  }
  await tap(page);
  await hit(page, tap);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
  expect(problems).toEqual([]);
});

test('a tap and Space in one frame act once', async ({ page }) => {
  await start(page);
  await tap(page);
  await press(page);
  expect(await phase(page)).toBe('playing');
  await hit(page, tap);
  await press(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
});

test('a second finger plays and pauses while the first one rests', async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  const setFingers = await fingers(page);
  const resting = { x: 80, y: 500, id: 0 };
  const second = { x: 200, y: 600, id: 1 };
  await setFingers('touchStart', [resting]);
  expect(await phase(page)).toBe('playing');
  await runUntil(page, inLight);
  await setFingers('touchStart', [resting, second]);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
  await setFingers('touchEnd', [second]);
  await page.clock.runFor(48);
  await setFingers('touchStart', [resting, { ...PAUSE_BUTTON, id: 1 }]);
  expect(await state(page)).toMatchObject({ phase: 'paused', score: 1 });
  expect(problems).toEqual([]);
});

test('two fingers in one frame act once', async ({ page }) => {
  await start(page);
  const setFingers = await fingers(page);
  const left = { x: 80, y: 600, id: 0 };
  const right = { x: 300, y: 600, id: 1 };
  await setFingers('touchStart', [left, right]);
  expect(await phase(page)).toBe('playing');
  await setFingers('touchEnd', []);
  await runUntil(page, inLight);
  await setFingers('touchStart', [left, right]);
  expect(await state(page)).toMatchObject({ phase: 'playing', score: 1 });
  await setFingers('touchEnd', []);
  await page.clock.runFor(48);
  await setFingers('touchStart', [{ ...PAUSE_BUTTON, id: 0 }, right]);
  expect(await state(page)).toMatchObject({ phase: 'paused', score: 1 });
});

test('the tones pass the node that mutes the game', async ({ page }) => {
  await page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
    const tones: boolean[] = [];
    let muteNode: AudioNode | undefined;
    const reachesMute = (node?: AudioNode): boolean =>
      node !== undefined && (node === muteNode || reachesMute(next.get(node)));
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, from: AudioNode, to: [AudioNode]) {
        muteNode ??= from;
        next.set(from, to[0]);
        return Reflect.apply(connect, from, to);
      },
    });
    OscillatorNode.prototype.start = new Proxy(OscillatorNode.prototype.start, {
      apply(begin, tone: OscillatorNode, when: [number?]) {
        tones.push(reachesMute(tone));
        document.body.dataset.tones = JSON.stringify(tones);
        return Reflect.apply(begin, tone, when);
      },
    });
  });
  await start(page);
  await tap(page);
  await hit(page, tap);
  await miss(page, tap);
  expect(await page.evaluate(() => document.body.dataset.tones)).toBe('[true,true]');
});

test('the best score survives a reload', async ({ page }) => {
  await start(page);
  await tap(page);
  await hit(page, tap);
  await miss(page, tap);
  await page.clock.resume();
  await page.reload();
  await expect.poll(() => phase(page)).toBe('ready');
  expect((await state(page)).best).toBe(1);
});

test('the game plays on when storage refuses', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refused', 'SecurityError');
      },
    }),
  );
  await start(page);
  await tap(page);
  await hit(page, tap);
  await miss(page, tap);
  await page.clock.runFor(600);
  await tap(page);
  await page.clock.runFor(48);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: 1 });
  expect(problems).toEqual([]);
});

test('turning the phone in a round keeps the game in the middle', async ({ page }) => {
  await start(page);
  await tap(page);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  const [score] = (await state(page)).texts;
  expect((score!.left + score!.right) / 2).toBeCloseTo(0.5);
  expect(await phase(page)).toBe('playing');
});

test('no words lie over others where the system font is wide', async ({ page }) => {
  await writeInWideLetters(page);
  await start(page);
  expect(await widthOfLetters(page, 'system-ui')).toBeGreaterThan(
    (await widthOfLetters(page, 'Arial')) * 1.05,
  );
  await expectNoTextOverAnother(page);
  await tap(page);
  await expectNoTextOverAnother(page);
  await page.keyboard.press('p');
  await expectNoTextOverAnother(page);
  await page.keyboard.press('p');
  await miss(page, tap);
  await expectNoTextOverAnother(page);
});
