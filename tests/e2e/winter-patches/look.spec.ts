import { expect, test, type Page } from '@playwright/test';
import { watchForProblems, writeInWideLetters } from '../support';
import {
  careful,
  careless,
  createFinger,
  dragTo,
  drawn,
  expectOnScreen,
  isClear,
  layAt,
  movesIn,
  layByKeys,
  nextFrame,
  open,
  PHONE,
  picture,
  playUntil,
  press,
  sewnBy,
  sorting,
  state,
  tap,
  words,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const knotsIn = ({ table }: State) => table.quilt.flat().filter((square) => square === 'knot');

async function settle(page: Page) {
  await page.clock.runFor(500);
  await nextFrame(page);
}

test('every screen is drawn without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page, 5);
  await nextFrame(page);
  await picture(page, 'winter-patches-ready');
  await tap(page);
  const finger = await createFinger(page);
  const wouldLoosen = (now: State) => sewnBy(now, sorting(now)).loosened.length > 0;
  await playUntil(page, finger, sorting, (now) => knotsIn(now).length === 2);
  await settle(page);
  await picture(page, 'winter-patches-knots');
  await playUntil(page, finger, sorting, wouldLoosen);
  await settle(page);
  await dragTo(page, finger, sorting(await state(page)));
  await nextFrame(page);
  await picture(page, 'winter-patches-dragging');
  await finger.lift();
  await page.clock.runFor(250);
  await picture(page, 'winter-patches-finished');
  await settle(page);
  await layByKeys(page, careful(await state(page)));
  await press(page, '1');
  await settle(page);
  await picture(page, 'winter-patches-keys');
  await press(page, 'p');
  await picture(page, 'winter-patches-paused');
  await press(page, 'p');

  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await picture(page, 'winter-patches-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  await settle(page);
  await picture(page, 'winter-patches-over');
  expect(problems).toEqual([]);
});

const isOver = ({ phase }: State) => phase === 'over';
const ONE_FRAME = 20;

async function greysOf(png: string) {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = new OffscreenCanvas(image.width, image.height);
  const pen = canvas.getContext('2d')!;
  pen.drawImage(image, 0, 0);
  const { data } = pen.getImageData(0, 0, image.width, image.height);
  const greys = [];
  for (let at = 0; at < data.length; at += 4)
    greys.push(Math.round((data[at]! + data[at + 1]! + data[at + 2]!) / 3));
  const mean = greys.reduce((sum, grey) => sum + grey, 0) / greys.length;
  return { mean, greys: new Set(greys).size };
}

async function expectStillWhilePaused(page: Page) {
  await press(page, 'p');
  const { veil, ...still } = await drawn(page);
  expect(veil).toBeGreaterThan(0.5);
  await page.clock.runFor(1000);
  expect(await drawn(page)).toEqual({ veil, ...still });
  await press(page, 'p');
  expect((await drawn(page)).veil).toBe(0);
}

test('a finished row slides away by elapsed time, and a paused round stands still and dimmed', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  expect((await drawn(page)).veil).toBe(0);
  const finger = await createFinger(page);
  const finishes = (now: State) => sewnBy(now, careful(now)).lines.length === 1;
  const before = await playUntil(page, finger, careful, finishes);
  const [line] = sewnBy(before, careful(before)).lines;
  await settle(page);
  expect(await drawn(page)).toMatchObject({ strips: null, moving: [] });
  await layAt(page, finger, careful(before));
  const from = (await drawn(page)).strips!;
  const wayOf = ({ left, top }: { left: number; top: number }) =>
    line!.along === 'row' ? left - from.left : from.top - top;
  await page.clock.runFor(200);
  const halfway = await drawn(page);
  expect(wayOf(halfway.strips!)).toBeGreaterThan(0.05);
  expect(halfway.moving).toContain('finished');
  await expectStillWhilePaused(page);
  await page.clock.runFor(100);
  expect(wayOf((await drawn(page)).strips!)).toBeGreaterThan(wayOf(halfway.strips!));
  await page.clock.runFor(200);
  expect(await drawn(page)).toMatchObject({ strips: null, moving: [] });
});

test('a refused piece slides back to its place, one laid by keys is shaken', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const first = await layAt(page, finger, { offer: 0, at: { x: 2, y: 2 } });
  await settle(page);
  const dragged = await dragTo(page, finger, { offer: 1, at: { x: 2, y: 7 } });
  const held = (await drawn(page)).held!;
  await finger.lift();
  await page.clock.runFor(100);
  const back = (await drawn(page)).held!;
  expect(back.right - back.left).toBeLessThan(held.right - held.left);
  expect(dragged.table).toEqual(first.table);
  await expectStillWhilePaused(page);
  await settle(page);
  expect(await drawn(page)).toMatchObject({ held: null, moving: [] });

  await layByKeys(page, { offer: 2, at: { x: 2, y: 2 } });
  const shaken = (await drawn(page)).held!;
  await page.clock.runFor(ONE_FRAME);
  expect((await drawn(page)).held!.left).not.toBe(shaken.left);
  await settle(page);
  const still = (await drawn(page)).held!;
  expect(still.left).toBeCloseTo((await state(page)).squares[2]![2]!.left);
});

test('a laid patch settles into its squares and the next piece grows in its place', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const { squares } = await layAt(page, finger, { offer: 0, at: { x: 2, y: 2 } });
  const pressed = await drawn(page);
  await page.clock.runFor(80);
  await expectStillWhilePaused(page);
  expect((await drawn(page)).patches!.left).toBeGreaterThan(pressed.patches!.left);
  await page.clock.runFor(100);
  const growing = await drawn(page);
  await settle(page);
  const { patches, offers } = await drawn(page);
  expect(patches!.left).toBeCloseTo(squares[2]![2]!.left);
  expect(patches!.top).toBeCloseTo(squares[2]![2]!.top);
  expect(growing.offers!.left).toBeLessThan(pressed.offers!.left);
  expect(offers!.left).toBeLessThan(growing.offers!.left);
});

test('a piece laid right after it was refused does not come back from there', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  await layAt(page, finger, { offer: 0, at: { x: 2, y: 7 } });
  await page.clock.runFor(ONE_FRAME);
  expect((await drawn(page)).held).not.toBeNull();
  const { table } = await layAt(page, finger, { offer: 0, at: { x: 2, y: 2 } });
  expect(table.laid).toBe(1);
  expect((await drawn(page)).held).toBeNull();
});

test('a knot is wound, and later unwound, before the eyes of the player', async ({ page }) => {
  await open(page, 5);
  await tap(page);
  const finger = await createFinger(page);
  await playUntil(page, finger, sorting, (now) => knotsIn(now).length > 0);
  expect((await drawn(page)).woolOnQuilt).toBeGreaterThan(0);
  await page.clock.runFor(110);
  const begun = await drawn(page);
  await page.clock.runFor(60);
  expect((await drawn(page)).woolOnQuilt).toBeGreaterThan(begun.woolOnQuilt);
  await expectStillWhilePaused(page);

  const loosens = (now: State) => sewnBy(now, sorting(now)).loosened.length > 0;
  const before = await playUntil(page, finger, sorting, loosens);
  await settle(page);
  expect((await drawn(page)).woolPulled).toBe(0);
  await layAt(page, finger, sorting(before));
  const whole = await drawn(page);
  await page.clock.runFor(220);
  const pulled = await drawn(page);
  expect(pulled.woolPulled).toBeLessThan(whole.woolPulled);
  await expectStillWhilePaused(page);
  await page.clock.runFor(80);
  expect((await drawn(page)).woolPulled).toBeLessThan(pulled.woolPulled);
  await settle(page);
  expect(await drawn(page)).toMatchObject({ woolPulled: 0, moving: [] });
});

test('the table and the veil reach both edges of a long phone on its side', async ({ page }) => {
  await open(page);
  await tap(page);
  const long = { width: 844, height: 390 };
  await page.setViewportSize(long);
  await page.clock.runFor(1000);
  const edges = async () => {
    await page.evaluate(() => (document.body.dataset.draws = 'yes'));
    await nextFrame(page);
    const seen = [];
    for (const x of [0, long.width - 10]) {
      const clip = { x, y: 0, width: 10, height: long.height };
      const png = (await page.screenshot({ clip })).toString('base64');
      seen.push(await page.evaluate(greysOf, png));
    }
    return seen;
  };
  const playing = await edges();
  await press(page, 'p');
  const paused = await edges();
  playing.forEach(({ mean, greys }, side) => {
    expect(greys).toBeGreaterThan(8);
    expect(paused[side]!.mean).toBeLessThan(0.7 * mean);
  });
});

test('at the end the last pieces shrink, move up to the quilt and grow dim', async ({ page }) => {
  await open(page);
  await tap(page);
  const over = await playUntil(page, await createFinger(page), careless, isOver);
  expect(movesIn(over)).toEqual([]);
  const first = await drawn(page);
  expect(first.offersAlpha).toBe(1);
  await page.clock.runFor(200);
  const halfway = await drawn(page);
  expect(await words(page)).toBe('');
  await settle(page);
  expect(await words(page)).toContain('No patch fits any more');
  const last = await drawn(page);
  expect(halfway.offers!.top).toBeLessThan(first.offers!.top);
  expect(last.offers!.top).toBeLessThan(halfway.offers!.top);
  expect(last.offersAlpha).toBeCloseTo(0.75);
  const cells = over.offers.flatMap((offer) => offer.cells);
  expect(last.offers!.bottom).toBeCloseTo(Math.max(...cells.map(({ bottom }) => bottom)));
});

for (const letters of ['usual', 'wide']) {
  test(`the still picture stands clear of the words in ${letters} letters and leaves with the start`, async ({
    page,
  }) => {
    if (letters === 'wide') await writeInWideLetters(page);
    await open(page);
    const finger = await createFinger(page);
    for (let round = 0; round < 2; round++) {
      const ready = await drawn(page);
      const { texts } = await state(page);
      expect(ready).toMatchObject({ strips: null, offers: null, held: null, veil: 0 });
      expectOnScreen([ready.picture!]);
      for (const text of texts) expect(isClear(text, ready.picture!), text.text).toBe(true);
      await page.clock.runFor(1000);
      expect(await drawn(page)).toEqual(ready);
      await tap(page);
      expect((await drawn(page)).picture).toBeNull();
      expect((await drawn(page)).offers).not.toBeNull();
      await playUntil(page, finger, careless, isOver);
      expect((await drawn(page)).picture).toBeNull();
      await page.clock.runFor(600);
      await tap(page);
    }
  });
}
