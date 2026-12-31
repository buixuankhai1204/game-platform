import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  HUD_BAR_PX,
  PICK_GAP_SECONDS,
  ROUND_OVER_WAIT_SECONDS,
  SMALLEST_BUTTON_PX,
  SMALLEST_TEXT_PX,
} from '../../../src/logic/hens/rules';
import { SAVE_KEY } from '../../../src/logic/hens/save';
import { contrast, type Rgb } from '../../contrast';
import { watchForProblems } from '../support';
import {
  atHome,
  open,
  pickByKeys,
  playButton,
  skipDrawing,
  state,
  walkUpAndTap,
  writeWide,
} from './support';

const PHONE = { width: 375, height: 667 };
const SIDEWAYS = { width: 667, height: 375 };
const DESKTOP = { width: 1440, height: 900 };
const WINDOWS = [
  PHONE,
  SIDEWAYS,
  { width: 768, height: 1024 },
  DESKTOP,
  { width: 320, height: 568 },
  { width: 568, height: 320 },
];
const PANELS = ['Levels', 'Settings', 'How to play', 'Credits'];
const LEAST_CONTRAST = 4.5;
const FARMER_CLEAR_PX = 20;
const FARMER_HALF_WIDTH_PX = 16;

test.use({ viewport: PHONE, hasTouch: true });
test.beforeEach(({ page }) => skipDrawing(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const expectNamed = (page: Page, name: string) =>
  expect.poll(async () => (await state(page)).name).toBe(name);
const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000 + 50);
const settled = (page: Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));

async function resize(page: Page, size: typeof PHONE) {
  await page.setViewportSize(size);
  await expect.poll(async () => (await state(page)).width).toBe(size.width);
  await settled(page);
}

async function openHome(page: Page, save = {}) {
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
}

const KNOT_PX = 44;
const WIDER_LETTERS = '18px/1.4 Verdana, "DejaVu Sans", sans-serif';

const writtenIn = (page: Page, screen: string) =>
  page.evaluate((selector) => {
    const colours = (css: string) =>
      [...css.matchAll(/rgba?\(([^)]+)\)/g)].map(([, inside]) => inside!.split(', ').map(Number));
    const opaque = (css: string) => colours(css).filter(([, , , share = 1]) => share === 1);
    const drawnBehind = (one: Element) =>
      getComputedStyle(one, one.matches('button') ? '::before' : null);
    const groundsOf = (one: Element): number[][] => {
      const { backgroundImage, backgroundColor } = drawnBehind(one);
      const painted = opaque(backgroundImage);
      if (painted.length > 0) return painted;
      const plain = opaque(backgroundColor);
      return plain.length > 0 ? plain : groundsOf(one.parentElement!);
    };
    const edgesOf = ({ left, top, right, bottom }: DOMRect) => ({ left, top, right, bottom });
    const contentOf = (one: Element) => {
      const { left, top, right, bottom } = one.getBoundingClientRect();
      const style = getComputedStyle(one);
      const inset = (side: string) =>
        ['', '-width'].reduce((sum, end) => {
          const name = end ? `border-${side}-width` : `padding-${side}`;
          return sum + parseFloat(style.getPropertyValue(name)) * one.currentCSSZoom;
        }, 0);
      return {
        left: left + inset('left'),
        top: top + inset('top'),
        right: right - inset('right'),
        bottom: bottom - inset('bottom'),
      };
    };
    const texts = document.createTreeWalker(
      document.querySelector(selector)!,
      NodeFilter.SHOW_TEXT,
      (node) =>
        node.textContent!.trim() && node.parentElement!.checkVisibility()
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP,
    );
    const written = [];
    while (texts.nextNode()) {
      const one = texts.currentNode.parentElement!;
      const range = document.createRange();
      range.selectNodeContents(texts.currentNode);
      const { color, fontSize } = getComputedStyle(one);
      const holder = one.closest('button, .paper');
      written.push({
        text: texts.currentNode.textContent!,
        font: parseFloat(fontSize),
        letters: colours(color)[0]!,
        grounds: groundsOf(one),
        words: edgesOf(range.getBoundingClientRect()),
        within: [edgesOf(one.getBoundingClientRect()), ...(holder ? [contentOf(holder)] : [])],
        zoom: one.currentCSSZoom,
        knotAtRight: drawnBehind(one).backgroundSize.startsWith('34px')
          ? one.getBoundingClientRect().right
          : null,
      });
    }
    return written;
  }, screen);

async function expectWordsInPlace(page: Page, screen: string, letters: string) {
  const { width, height } = page.viewportSize()!;
  const written = await writtenIn(page, screen);
  expect(written).not.toEqual([]);
  for (const { text, words, within, knotAtRight, zoom } of written) {
    for (const edges of [{ left: 0, top: 0, right: width, bottom: height }, ...within]) {
      const out = Math.max(
        edges.left - words.left,
        edges.top - words.top,
        words.right - edges.right,
        words.bottom - edges.bottom,
      );
      expect.soft(out, `"${text}" in ${letters} letters at ${width}`).toBeLessThanOrEqual(1);
    }
    if (knotAtRight !== null) {
      expect.soft(words.right, `${text} at ${width}`).toBeLessThan(knotAtRight - KNOT_PX * zoom);
    }
  }
  return written;
}

async function expectPartsWhole(page: Page, screen: string) {
  const { width, height } = page.viewportSize()!;
  const parts = page.locator(`${screen} :is(.paper, .title, button, input, progress):visible`);
  for (const part of await parts.all()) {
    const { isControl, box } = await part.evaluate((one) => ({
      isControl: one.matches('button, input[type=range]'),
      box: one.getBoundingClientRect().toJSON() as DOMRect,
    }));
    expect.soft(Math.min(box.left, box.top), `${screen} at ${width}`).toBeGreaterThanOrEqual(0);
    expect.soft(box.right, `${screen} at ${width}`).toBeLessThanOrEqual(width);
    expect.soft(box.bottom, `${screen} at ${width}`).toBeLessThanOrEqual(height);
    if (isControl) expect(box.height).toBeGreaterThanOrEqual(SMALLEST_BUTTON_PX);
  }
}

async function expectWholeAndReadable(page: Page, screen = '#menu') {
  for (const { text, font, letters, grounds } of await expectWordsInPlace(page, screen, 'own')) {
    expect(font, text).toBeGreaterThanOrEqual(SMALLEST_TEXT_PX);
    for (const ground of grounds) {
      const stands = contrast(letters as unknown as Rgb, ground as unknown as Rgb);
      expect(stands, text).toBeGreaterThanOrEqual(LEAST_CONTRAST);
    }
  }
  await expectPartsWhole(page, screen);
  const write = (letters: string) =>
    page.evaluate((font) => document.documentElement.style.setProperty('--letters', font), letters);
  await write(WIDER_LETTERS);
  await expectWordsInPlace(page, screen, 'wider');
  await expectPartsWhole(page, screen);
  await write('');
}

test('home and its panels are whole, readable and in the look of the game in every window', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  const bests = Object.fromEntries(
    Array.from({ length: 23 }, (_, i) => [i + 1, 21_300 + i * 2_700]),
  );
  await openHome(page, { level: 24, bests, wilderBests: { lively: bests, wild: {} } });
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
    const title = (await page.getByRole('heading', { name: 'Same Hen Twice' }).boundingBox())!;
    const play = (await playButton(page).boundingBox())!;
    if (size.height < 400) expect(title.x + title.width).toBeLessThanOrEqual(play.x);
    else expect(title.y + title.height + 30).toBeLessThanOrEqual(play.y);
    const { corners, farmer } = await state(page);
    const [top, bottom] = [Math.min, Math.max].map((most) => most(...corners.map(({ y }) => y)));
    const covered = (Math.min(bottom!, size.height) - play.y) / (bottom! - top!);
    if (size.height > size.width) {
      expect(farmer.screen.y).toBeLessThan(play.y - FARMER_CLEAR_PX);
      expect(covered).toBeLessThan(0.5);
    } else if (size.height < 400) {
      expect(title.x + title.width).toBeLessThan(farmer.screen.x - FARMER_HALF_WIDTH_PX);
      expect(play.x).toBeGreaterThan(farmer.screen.x + FARMER_HALF_WIDTH_PX);
    }
  }
  await resize(page, PHONE);
  for (const name of PANELS) {
    await button(page, name).press('Enter');
    for (const size of WINDOWS) {
      await resize(page, size);
      await expectWholeAndReadable(page);
    }
    await resize(page, PHONE);
    await page.keyboard.press('Escape');
  }
  expect(problems).toEqual([]);
});

test('the pause card and both result cards wear the look, and no button leaves a gap', async ({
  page,
}) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  const soundInRound = await button(page, 'Sound').boundingBox();
  await page.keyboard.press('p');
  await expect(button(page, 'Go on')).toBeVisible();
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
  }
  await resize(page, PHONE);
  await page.keyboard.press('p');
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expectNamed(page, 'Won');
  await settled(page);
  await expectWholeAndReadable(page);
  const card = page.getByRole('region', { name: 'Result' });
  await page.evaluate(() => {
    const longest = { h2: 'Level 100 done!', p: '10:00.0', strong: 'New best!' };
    for (const [part, text] of Object.entries(longest)) {
      document.querySelector(`#result-card ${part}`)!.textContent = text;
    }
  });
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
    const { x, width } = (await card.boundingBox())!;
    expect(Math.min(x, size.width - x - width)).toBeGreaterThanOrEqual(4);
    const lefts = await card
      .locator('h2, p')
      .evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().left));
    expect(new Set(lefts).size).toBe(1);
  }
  await resize(page, PHONE);
  const sound = (await button(page, 'Sound').boundingBox())!;
  expect(sound).toEqual(soundInRound);
  expect(sound.x + sound.width).toBeGreaterThanOrEqual(PHONE.width - 12);
  await wait(page, ROUND_OVER_WAIT_SECONDS);
  await page.keyboard.press('Space');
  await expectNamed(page, 'Playing');
  await resize(page, DESKTOP);
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  await expectNamed(page, 'Lost');
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
  }
  expect(problems).toEqual([]);
});

async function expectFocusSeen(control: Locator) {
  await expect(control).toBeFocused();
  const { outline, boxShadow } = await control.evaluate((one) => {
    const style = getComputedStyle(one);
    return { outline: style.outline, boxShadow: style.boxShadow };
  });
  expect(outline).toContain('3px solid');
  expect(boxShadow).toMatch(/^rgb\(255, 244, 216\) 0px 0px 0px 7px/);
}

test('the focus is seen on every other kind of control too', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page, { level: 2, hens: 'calm' });
  await button(page, 'Settings').press('Enter');
  for (const control of [
    page.getByRole('slider', { name: 'Music' }),
    page.getByRole('slider', { name: 'Sounds' }),
    page.getByRole('switch', { name: 'All sound' }),
    page.getByRole('radio', { name: 'Calm' }),
    button(page, 'Back'),
  ]) {
    await page.keyboard.press('ArrowDown');
    await expectFocusSeen(control);
  }
  await page.keyboard.press('Escape');
  await button(page, 'Levels').press('Enter');
  await page.keyboard.press('ArrowRight');
  await expectFocusSeen(button(page, 'Level 1'));
  await page.keyboard.press('Enter');
  await expectNamed(page, 'Playing');
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  await expectNamed(page, 'Lost');
  for (const name of ['Try again', 'Home']) {
    await page.keyboard.press('ArrowDown');
    await expectFocusSeen(button(page, name));
  }
  expect(problems).toEqual([]);
});

test('arrows and Tab go through home by row and column, and the focus is always seen', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await openHome(page);
  for (const [key, name] of [
    ['Tab', 'Levels'],
    ['ArrowRight', 'Settings'],
    ['ArrowDown', 'Credits'],
    ['ArrowLeft', 'How to play'],
    ['ArrowUp', 'Levels'],
    ['ArrowUp', 'Play level 1'],
    ['ArrowDown', 'Levels'],
    ['ArrowDown', 'How to play'],
    ['ArrowDown', 'Play level 1'],
    ['ArrowUp', 'Credits'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(button(page, name)).toBeFocused();
    await expectFocusSeen(button(page, name));
  }
  expect(problems).toEqual([]);
});

test('menus fade and rise within 0.2 seconds, and not at all with less motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openHome(page);
  const motion = (name: string) =>
    page.getByRole('region', { name }).evaluate((one) => {
      const [moving] = one.getAnimations();
      return moving ? Number(moving.effect!.getComputedTiming().endTime) : null;
    });
  await settled(page);
  await page.addStyleTag({ content: '#menu section { animation-play-state: paused; }' });
  await button(page, 'Credits').press('Enter');
  expect(await motion('Credits')).toBe(200);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('Escape');
  await expect(playButton(page)).toBeVisible();
  expect(await motion('Home')).toBeNull();
});

test('the loading and failure screens wear the look', async ({ page }) => {
  let fail = () => {};
  const failed = new Promise<void>((done) => (fail = done));
  await page.route('**/grass_nor.jpg', async (route) => {
    await failed;
    await route.abort();
  });
  await page.goto('/?quality=lighter', { waitUntil: 'domcontentloaded' });
  await expectNamed(page, 'Loading');
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page, '#loading');
  }
  fail();
  await expectNamed(page, 'LoadFailed');
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page, '#failed');
  }
});

test('a new player sees the paper shrink to a single level', async ({ page }) => {
  await openHome(page);
  await button(page, 'Levels').press('Enter');
  await expect(page.locator('#levels .whose')).toBeHidden();
  for (const size of WINDOWS) {
    await resize(page, size);
    const paper = (await page.getByRole('region', { name: 'Levels' }).boundingBox())!;
    const tile = (await button(page, 'Level 1').boundingBox())!;
    expect(tile.x + tile.width / 2).toBeCloseTo(paper.x + paper.width / 2, 0);
    expect(paper.width).toBeLessThan(3 * tile.width);
  }
});

type Hold = (x: number, y: number) => Promise<void>;

const HINT_BELOW_BAR_PX = 12;
const HELD_MS = 150;
const INSIDE_PX = 0.5;

async function holdsOf(page: Page): Promise<Record<string, Hold>> {
  const touch = await page.context().newCDPSession(page);
  return {
    mouse: async (x, y) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.waitForTimeout(HELD_MS);
      await page.mouse.up();
    },
    touch: async (x, y) => {
      const touchPoints = [{ x, y }];
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
      await page.waitForTimeout(HELD_MS);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
  };
}

async function atBothEdges(
  page: Page,
  one: Locator,
  press: (hold: () => Promise<void>, where: string) => unknown,
) {
  await settled(page);
  const { x, y, width, height } = (await one.boundingBox())!;
  const edges = { top: y + INSIDE_PX, bottom: y + height - INSIDE_PX };
  for (const [by, hold] of Object.entries(await holdsOf(page))) {
    for (const [edge, at] of Object.entries(edges)) {
      await press(() => hold(x + width / 2, at), `${by} at the ${edge}`);
    }
  }
}

async function expectEdgesTaken(page: Page, wanted: RegExp = /./) {
  const buttons = page.locator('#menu button:visible').filter({ hasText: wanted });
  for (const one of await buttons.all()) {
    const name = await one.evaluate((pressed) => {
      pressed.addEventListener(
        'click',
        (event) => {
          pressed.dataset.taken = 'yes';
          event.stopImmediatePropagation();
        },
        true,
      );
      return pressed.textContent;
    });
    await atBothEdges(page, one, async (hold, where) => {
      await one.evaluate((pressed) => (pressed.dataset.taken = 'no'));
      await hold();
      const taken = expect.soft(one, `${name} by ${where}`);
      await taken.toHaveAttribute('data-taken', 'yes', { timeout: 1000 });
    });
  }
}

test('every button of home and the panels takes a held press on its edges', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await openHome(page, { level: 24 });
  for (const [name, first] of [
    ['Levels', /^(1|‹|›|Back)$/],
    ['Settings', /./],
  ] as const) {
    await button(page, name).press('Enter');
    await expectEdgesTaken(page, first);
    await page.keyboard.press('Escape');
  }
  await expectEdgesTaken(page);
  expect(problems).toEqual([]);
});

test('every button of the bar and the cards takes a held press on its edges', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await open(page);
  let soundOn = true;
  await atBothEdges(page, button(page, 'Sound'), async (hold, where) => {
    await hold();
    soundOn = !soundOn;
    await expect.poll(async () => (await state(page)).soundOn, `Sound by ${where}`).toBe(soundOn);
  });
  await atBothEdges(page, button(page, 'Pause'), async (hold) => {
    await hold();
    await expectNamed(page, 'Paused');
    await page.keyboard.press('p');
    await expectNamed(page, 'Playing');
  });
  await page.keyboard.press('p');
  await expect(button(page, 'Go on')).toBeVisible();
  await expectEdgesTaken(page);
  await page.keyboard.press('p');
  await walkUpAndTap(page);
  await wait(page, PICK_GAP_SECONDS);
  await walkUpAndTap(page);
  await expectNamed(page, 'Lost');
  await expectEdgesTaken(page);
  expect(problems).toEqual([]);
});

for (const letters of ['its own', 'wide'])
  test(`the first hint in ${letters} letters wears the look, beside the bar and never over the yard`, async ({
    page,
  }) => {
    const problems = watchForProblems(page);
    await open(page);
    if (letters === 'wide') await writeWide(page);
    const hint = page.locator('#hint');
    await expect(hint).toHaveText(
      /Pick every hen once\s+WASD or arrows \+ space,\s+or hold \+ tap/,
    );
    for (const size of WINDOWS) {
      await resize(page, size);
      await expectWholeAndReadable(page, '#hint');
      const paper = (await hint.boundingBox())!;
      const { corners } = await state(page);
      expect(paper.y).toBeLessThanOrEqual(HUD_BAR_PX + HINT_BELOW_BAR_PX);
      expect(paper.y + paper.height).toBeLessThan(Math.min(...corners.map(({ y }) => y)));
      const onBar = await page.locator('#bar span:visible, #buttons button').all();
      for (const one of onBar) {
        const box = (await one.boundingBox())!;
        const beside = box.x + box.width <= paper.x || paper.x + paper.width <= box.x;
        expect(beside || box.y + box.height <= paper.y, `hint at ${size.width}`).toBe(true);
      }
    }
    expect(problems).toEqual([]);
  });

test('nothing that gives the round up lies under Back of the settings', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await page.keyboard.press('p');
  await expect(button(page, 'Go on')).toBeVisible();
  for (const size of WINDOWS) {
    await resize(page, size);
    const leaving = [];
    for (const name of ['Start again', 'Home']) {
      leaving.push((await button(page, name).boundingBox())!);
    }
    await button(page, 'Settings').press('Enter');
    await settled(page);
    const back = (await button(page, 'Back').boundingBox())!;
    for (const { x, y, width, height } of leaving) {
      const across = Math.min(x + width, back.x + back.width) - Math.max(x, back.x);
      const down = Math.min(y + height, back.y + back.height) - Math.max(y, back.y);
      expect(Math.min(across, down), `at ${size.width}`).toBeLessThanOrEqual(0);
    }
    await page.keyboard.press('Escape');
    await expect(button(page, 'Settings')).toBeFocused();
  }
  expect(problems).toEqual([]);
});

test('Levels says where the times are when the chosen hens have none', async ({ page }) => {
  await openHome(page, { level: 13, bests: { 1: 12_300 } });
  await button(page, 'Levels').press('Enter');
  await expect(page.getByText('No lively times yet, see calm')).toBeVisible();
  for (const size of WINDOWS) {
    await resize(page, size);
    await expectWholeAndReadable(page);
  }
});
