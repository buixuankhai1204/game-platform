import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  careless,
  createFinger,
  dragTo,
  layAt,
  layByKeys,
  middleOf,
  movesIn,
  nextFrame,
  open,
  phase,
  PHONE,
  playUntil,
  press,
  state,
  tap,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const ARROWS = [
  ['ArrowLeft', -1, 0],
  ['ArrowRight', 1, 0],
  ['ArrowUp', 0, -1],
  ['ArrowDown', 0, 1],
] as const;

const markOf = async (page: Page) => (await state(page)).chosen!.at;

test('a round is played to its end and started again by keyboard', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: null, marks: null });
  await press(page, 'Space');
  const first = await state(page);
  expect(first).toMatchObject({ chosen: { offer: 0 }, table: { laid: 0 } });
  expect(first.marks).not.toBeNull();

  await press(page, 'p');
  await press(page, 'ArrowLeft', '2');
  const paused = await state(page);
  expect(paused).toMatchObject({ phase: 'paused', chosen: first.chosen, table: first.table });
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', table: first.table });

  const over = await playUntil(page, 'keys', careless, ({ phase }) => phase === 'over');
  const { score } = over.table;
  expect(movesIn(over)).toEqual([]);
  expect(over).toMatchObject({ marks: null, best: score });
  await page.clock.runFor(200);
  await press(page, 'Space');
  expect(await phase(page)).toBe('over');
  await page.clock.runFor(500);
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'ready', best: score, table: { laid: 0 } });
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ phase: 'playing', chosen: null });
  const again = await layByKeys(page, careless(await state(page)));
  expect(again.table.laid).toBe(1);
  expect(problems).toEqual([]);
});

test('each number chooses its piece and each arrow moves it by one square', async ({ page }) => {
  await open(page);
  await tap(page);
  for (const [nth, key] of [
    '1',
    '2',
    '3',
    'Shift+Numpad1',
    'Shift+Numpad2',
    'Shift+Numpad3',
  ].entries()) {
    await press(page, key);
    expect((await state(page)).chosen!.offer).toBe(nth % 3);
  }
  await press(page, '1');
  for (const [arrow, across, down] of ARROWS) {
    const { x, y } = await markOf(page);
    await press(page, arrow);
    expect(await markOf(page)).toEqual({ x: x + across, y: y + down });
  }

  const { chosen, marks, offers, squares, table } = await state(page);
  const { cells } = table.offers[0];
  const under = cells.map(({ x, y }) => squares[chosen!.at.y + y]![chosen!.at.x + x]!);
  expect(marks!.places).toEqual(under);
  offers[0]!.cells.forEach((cell, nth) => {
    expect(middleOf(cell).x).toBeCloseTo(middleOf(under[nth]!).x, 1);
    expect(middleOf(cell).y).toBeCloseTo(middleOf(under[nth]!).y, 1);
  });
});

test('Space lays the chosen piece only where it fits', async ({ page }) => {
  await open(page);
  await tap(page);
  const start = await state(page);
  const laid = await layByKeys(page, { offer: 1, at: { x: 2, y: 2 } });
  expect(laid.table.laid).toBe(1);
  for (const { x, y } of start.table.offers[1].cells)
    expect(laid.table.quilt[2 + y]![2 + x]).toBe(start.table.offers[1].pattern);
  expect(laid).toMatchObject({ chosen: { offer: 1, at: { x: 2, y: 2 } }, marks: null });
  await press(page, 'Space');
  expect(await state(page)).toEqual(laid);
});

test('a drag hides the mark, and keys do nothing until it ends', async ({ page }) => {
  await open(page);
  await tap(page);
  await press(page, '2');
  const finger = await createFinger(page);
  const dragged = await dragTo(page, finger, { offer: 0, at: { x: 1, y: 1 } });
  expect(dragged).toMatchObject({ held: 0, chosen: null });
  await nextFrame(page);
  for (const key of ['3', 'ArrowLeft', 'Space']) {
    await press(page, key);
    expect(await state(page)).toEqual(dragged);
  }
  await finger.lift();
  await nextFrame(page);
  const laid = await state(page);
  expect(laid).toMatchObject({ held: null, chosen: null, table: { laid: 1 } });
  await press(page, 'Space');
  expect(await state(page)).toMatchObject({ chosen: { offer: 1 }, table: laid.table });
  const last = await layAt(page, finger, careless(await state(page)));
  expect(last).toMatchObject({ chosen: null, table: { laid: 2 } });
});

test('a held key acts once, and a shortcut of the browser is no key of the game', async ({
  page,
}) => {
  await open(page);
  await tap(page);
  await press(page, '1');
  const { x, y } = await markOf(page);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowLeft');
  await nextFrame(page);
  expect(await markOf(page)).toEqual({ x: x - 1, y });
  await page.keyboard.up('ArrowLeft');

  const before = await state(page);
  for (const modifier of ['Meta', 'Control', 'Alt']) {
    for (const code of ['Digit2', 'ArrowRight', 'Space', 'KeyP']) {
      await page.evaluate(
        ([key, held]) => {
          const keyCode = { Digit2: 50, ArrowRight: 39, Space: 32, KeyP: 80 }[key!];
          const event = new KeyboardEvent('keydown', { [`${held}Key`]: true });
          Object.defineProperty(event, 'keyCode', { value: keyCode });
          window.dispatchEvent(event);
        },
        [code, { Meta: 'meta', Control: 'ctrl', Alt: 'alt' }[modifier]!],
      );
      await nextFrame(page);
      expect(await state(page)).toEqual(before);
    }
  }
});

test('an arrow and Space in one frame both count', async ({ page }) => {
  await open(page);
  await tap(page);
  await press(page, '1');
  const { chosen, table } = await state(page);
  await press(page, 'ArrowLeft', 'Space');
  const after = await state(page);
  expect(after.table.laid).toBe(1);
  const { cells, pattern } = table.offers[0];
  for (const { x, y } of cells)
    expect(after.table.quilt[chosen!.at.y + y]![chosen!.at.x - 1 + x]).toBe(pattern);
});
