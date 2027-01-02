import { expect, test } from '@playwright/test';
import type { Box } from '../../../src/games/winter-patches/view';
import { watchForProblems, writeInWideLetters } from '../support';
import {
  careful,
  careless,
  createFinger,
  dragTo,
  expectOnScreen,
  fingerFor,
  layAt,
  middleOf,
  movesIn,
  nextFrame,
  open,
  PAUSE_BUTTON,
  PHONE,
  phase,
  PIECE_ABOVE_FINGER,
  playUntil,
  sewnBy,
  sorting,
  state,
  tap,
  tapAt,
  words,
  type Move,
  type State,
} from './playing';

const SQUARE = 46;

test.use({ viewport: PHONE, hasTouch: true });

const covers = ({ table }: State, { offer, at }: Move, { x, y }: { x: number; y: number }) =>
  table.offers[offer].cells.some((cell) => at.x + cell.x === x && at.y + cell.y === y);

const isClear = (one: Box, other: Box) =>
  one.right <= other.left ||
  other.right <= one.left ||
  one.bottom <= other.top ||
  other.bottom <= one.top;

const shownIn = ({ squares, offers, sign, texts }: State) => [
  ...squares.flat(),
  ...offers.flatMap(({ cells, ...place }) => [place, ...cells]),
  ...(sign ? [sign] : []),
  ...texts,
];

test('a round is played to its end and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page, 7);
  expect(await words(page)).toContain('Patches for a Long Winter');
  expect(await words(page)).toMatch(
    /Drag patches .* Space to start\nPress P or tap II .*\nBest 0/s,
  );
  expect((await state(page)).offers).toEqual([]);
  expectOnScreen(shownIn(await state(page)));

  const finger = await createFinger(page);
  const overFirstPiece = { x: 77, y: 540 };
  const overTheQuilt = { x: 187, y: 400 };
  await finger.down(overFirstPiece);
  await finger.move(overTheQuilt);
  expect(await state(page)).toMatchObject({ phase: 'playing', held: null, marks: null });
  await finger.lift();
  await nextFrame(page);
  expect((await state(page)).table.laid).toBe(0);
  expectOnScreen(shownIn(await state(page)));

  await layAt(page, finger, careless(await state(page)));
  const before = await state(page);
  await tapAt(page, PAUSE_BUTTON);
  expect(await state(page)).toMatchObject({ phase: 'paused', table: before.table });
  await finger.down(overFirstPiece);
  await finger.move(overTheQuilt);
  expect(await state(page)).toMatchObject({ phase: 'playing', held: null });
  await finger.lift();
  await nextFrame(page);
  expect((await state(page)).table).toEqual(before.table);

  const over = await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  const { score } = over.table;
  expect(score).toBeGreaterThan(0);
  expect(movesIn(over)).toEqual([]);
  expect(over).toMatchObject({ sign: null, best: score });
  expect(await words(page)).toContain(
    `No patch fits any more\nRows and columns ${score}\nBest ${score}`,
  );
  expectOnScreen(shownIn(over));
  await page.clock.runFor(200);
  await tap(page);
  expect(await phase(page)).toBe('over');
  await page.clock.runFor(500);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: score, table: { laid: 0 } });
  await tap(page);
  const again = await layAt(page, finger, careless(await state(page)));
  expect(again).toMatchObject({ phase: 'playing', held: null, table: { laid: 1, score: 0 } });
  expect(problems).toEqual([]);
});

for (const letters of ['usual', 'wide']) {
  test(`the three pieces that do not fit stay in sight at the end, in ${letters} letters`, async ({
    page,
  }) => {
    if (letters === 'wide') await writeInWideLetters(page);
    await open(page);
    await tap(page);
    const finger = await createFinger(page);
    const over = await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
    expectOnScreen(shownIn(over));
    const around = [...over.squares.flat(), ...over.texts];
    expect(over.offers).toHaveLength(3);
    over.offers.forEach(({ cells, ...place }, index) => {
      const offered = over.table.offers[index]!.cells;
      const first = middleOf(cells[0]!);
      cells.map(middleOf).forEach((cell, nth) => {
        expect(cell.x - first.x).toBeCloseTo(10 * (offered[nth]!.x - offered[0]!.x), 1);
        expect(cell.y - first.y).toBeCloseTo(10 * (offered[nth]!.y - offered[0]!.y), 1);
      });
      expect(cells).toHaveLength(offered.length);
      for (const box of [place, ...cells])
        for (const other of around) expect(isClear(box, other)).toBe(true);
    });
    await finger.down(middleOf(over.offers[0]!));
    expect(await state(page)).toMatchObject({ phase: 'over', held: null });
  });
}

test('a round that is over is drawn once', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  await page.evaluate(() => delete document.body.dataset.state);
  await page.clock.runFor(700);
  expect(await state(page)).toEqual({});
  await tap(page);
  expect(await phase(page)).toBe('ready');
});

test('a dragged piece hangs above the finger, marks the nearest squares and is laid there', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await tap(page);
  const start = await state(page);
  const finger = await createFinger(page);
  const move = { offer: 1, at: { x: 2, y: 2 } } as const;
  const exact = fingerFor(start, move);

  await finger.down(middleOf(start.offers[1]!));
  await finger.move({ x: exact.x + 0.6 * SQUARE, y: exact.y });
  const { cells } = start.table.offers[1];
  const squaresFrom = (left: number) => cells.map(({ x, y }) => ({ x: left + x, y: 2 + y }));
  expect((await state(page)).marks?.squares).toEqual(squaresFrom(3));
  const point = { x: exact.x + 0.4 * SQUARE, y: exact.y - 0.4 * SQUARE };
  await finger.move(point);
  const held = await state(page);
  expect(held).toMatchObject({ held: 1, marks: { squares: squaresFrom(2), lines: [] } });
  const drawn = held.offers[1]!.cells;
  const lowerEdge = Math.max(...drawn.map(({ bottom }) => bottom)) * PHONE.height;
  expect(lowerEdge).toBeCloseTo(point.y - PIECE_ABOVE_FINGER, 0);
  expect((drawn[0]!.right - drawn[0]!.left) * PHONE.width).toBeCloseTo(SQUARE, 0);
  held.marks!.places.forEach((place, nth) => {
    const [marked, cell] = [middleOf(place), middleOf(drawn[nth]!)];
    expect(cell.x - marked.x).toBeCloseTo(0.4 * SQUARE, 0);
    expect(cell.y - marked.y).toBeCloseTo(-0.4 * SQUARE, 0);
  });

  await finger.lift();
  const laid = await state(page);
  expect(laid).toMatchObject({ held: null, marks: null, table: { laid: 1 } });
  for (const { x, y } of squaresFrom(2))
    expect(laid.table.quilt[y]![x]).toBe(start.table.offers[1].pattern);
  expect(laid.table.offers.map(({ id }) => id)).toEqual([0, 3, 2]);
  expect(problems).toEqual([]);
});

test('a piece goes back when it is refused or only tapped', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const move = { offer: 0, at: { x: 2, y: 2 } } as const;
  const before = await layAt(page, finger, move);
  const expectAsBefore = async () => {
    const now = await state(page);
    expect(now).toMatchObject({ held: null, marks: null, table: before.table });
    expect(now.offers).toEqual(before.offers);
  };
  const taken = before.table.offers.flatMap(({ cells }, index) => {
    const offer = index as Move['offer'];
    return cells.some(({ x, y }) => before.table.quilt[2 + y]![2 + x] !== null)
      ? [{ ...move, offer }]
      : [];
  })[0]!;
  expect((await dragTo(page, finger, taken)).marks).toBeNull();
  await finger.lift();
  await expectAsBefore();

  for (const at of [
    { x: 2, y: 7 },
    { x: -1, y: 3 },
  ]) {
    expect(await dragTo(page, finger, { offer: 1, at })).toMatchObject({ held: 1, marks: null });
    await finger.lift();
    await expectAsBefore();
  }

  for (const { left, right, top, bottom } of before.offers) {
    for (const y of [top * PHONE.height + 1, bottom * PHONE.height - 1]) {
      await finger.down({ x: ((left + right) / 2) * PHONE.width, y });
      expect(await state(page)).toMatchObject({ marks: null });
      expect((await state(page)).held).not.toBeNull();
      await finger.lift();
      await expectAsBefore();
    }
  }

  expect(problems).toEqual([]);
});

test('a piece goes back when the phone takes the touch away', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const { table } = await state(page);
  const move = { offer: 0, at: { x: 2, y: 2 } } as const;
  expect((await dragTo(page, finger, move)).marks).not.toBeNull();
  await finger.cancel();
  expect(await state(page)).toMatchObject({ held: null, marks: null, table });
  expect((await layAt(page, finger, move)).table.laid).toBe(1);
});

test('a mouse lays a piece too', async ({ page }) => {
  await open(page);
  await tap(page);
  const now = await state(page);
  const move = { offer: 2, at: { x: 0, y: 0 } } as const;
  const from = middleOf(now.offers[2]!);
  const to = fingerFor(now, move);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y);
  expect((await state(page)).marks).not.toBeNull();
  await page.mouse.up();
  expect(await state(page)).toMatchObject({ held: null, table: { laid: 1 } });
});

test('a row that would be finished is shown, then counted and cleared', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const finishing = (now: State) => sewnBy(now, careful(now));
  const before = await playUntil(page, finger, careful, (now) => finishing(now).lines.length > 0);
  const { lines, cleared } = finishing(before);
  const shown = await dragTo(page, finger, careful(before));
  expect(shown.marks?.lines).toEqual(lines);
  await finger.lift();
  const { table, texts } = await state(page);
  expect(table.score).toBe(before.table.score + lines.length);
  expect(texts.map(({ text }) => text)).toContain(`${table.score}`);
  for (const { x, y } of cleared) {
    const isNewKnot = x === before.table.sign.x && y === before.table.sign.y;
    if (!isNewKnot) expect(table.quilt[y]![x]).toBeNull();
  }
});

test('the sign counts down, moves when it is covered and becomes a knot', async ({ page }) => {
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  const start = await state(page);
  expect(start.sign).toEqual(start.squares[start.table.sign.y]![start.table.sign.x]);
  const covering = movesIn(start).find((move) => covers(start, move, start.table.sign))!;
  const moved = await layAt(page, finger, covering);
  expect(moved.table.piecesToKnot).toBe(start.table.piecesToKnot - 1);
  expect(moved.table.sign).not.toEqual(start.table.sign);
  expect(moved.sign).toEqual(moved.squares[moved.table.sign.y]![moved.table.sign.x]);

  const besides = (now: State) =>
    movesIn(now).find(
      (move) => !covers(now, move, now.table.sign) && sewnBy(now, move).lines.length === 0,
    )!;
  const last = await playUntil(page, finger, besides, ({ table }) => table.piecesToKnot === 1);
  expect(last.table.sign).toEqual(moved.table.sign);
  const { table } = await layAt(page, finger, besides(last));
  expect(table.quilt[last.table.sign.y]![last.table.sign.x]).toBe('knot');
  expect(table.sign).not.toEqual(last.table.sign);
  expect(table.piecesToKnot).toBeGreaterThan(1);
});

test('a row of one pattern loosens the knot beside it', async ({ page }) => {
  await open(page, 11);
  await tap(page);
  const finger = await createFinger(page);
  const loosening = (now: State) => sewnBy(now, sorting(now)).loosened;
  const before = await playUntil(page, finger, sorting, (now) => loosening(now).length > 0);
  const { table } = await layAt(page, finger, sorting(before));
  for (const { x, y } of loosening(before)) {
    expect(before.table.quilt[y]![x]).toBe('knot');
    expect(table.quilt[y]![x]).toBeNull();
  }
});
