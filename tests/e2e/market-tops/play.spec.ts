import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  createFinger,
  nextFrame,
  open,
  PHONE,
  phase,
  sellFirstTop,
  spoilByHolding,
  state,
  tap,
  untilMounted,
  words,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('tops are sold, split and cut too thin by touch, and a tap restarts', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const finger = await createFinger(page);
  await tap(page);

  const thin = await spoilByHolding(page, finger);
  expect(thin).toMatchObject({ spoilt: 1, sold: 0, chisel: 'up', result: { kind: 'thin' } });
  expect(Math.min(...thin.piece.wood)).toBeCloseTo(thin.piece.inner, 3);
  expect(thin.drawn!.crossedOut).toBe(1);
  expect(await words(page)).toContain('Cut too thin');

  const mounted = await untilMounted(page);
  await page.clock.runFor(900);
  const untouched = await state(page);
  expect(untouched).toMatchObject({ stage: 'turning', chisel: 'up' });
  expect(untouched.piece.wood).toEqual(mounted.piece.wood);
  await finger.lift();

  const sold = await sellFirstTop(page, finger);
  const { coins } = sold;
  const praise = { 1: 'Sold: 1 coin', 2: 'Round: 2 coins', 3: 'Very round: 3 coins' }[coins];
  expect(sold).toMatchObject({ sold: 1, stage: 'done', result: { kind: 'sold', coins } });
  expect((await words(page)).split('\n')).toEqual(
    expect.arrayContaining([praise, `${coins} coin${coins === 1 ? '' : 's'}`, '1 top sold']),
  );

  await untilMounted(page);
  const split = await spoilByHolding(page, finger);
  expect(split).toMatchObject({ phase: 'playing', spoilt: 2, result: { kind: 'split' } });
  expect(await words(page)).toContain('Split on a knot');
  await finger.lift();
  await untilMounted(page);
  const over = await spoilByHolding(page, finger);
  expect(over).toMatchObject({ phase: 'over', spoilt: 3, sold: 1, coins, best: coins });
  expect(over.drawn!.crossedOut).toBe(3);
  await finger.lift();
  for (const shown of ['Split on a knot', 'Three tops spoilt', '1 top sold', 'for the start'])
    expect(await words(page)).toContain(shown);

  await page.clock.runFor(600);
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', sold: 0, spoilt: 0, best: coins });
  await tap(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', coins: 0, drawn: { crossedOut: 0 } });
  expect(problems).toEqual([]);
});

test('the ready screen says what to do, and Space starts a round', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  expect(await state(page)).toMatchObject({ phase: 'ready', drawn: null });
  const shown = await words(page);
  for (const part of ['Tops for Market Day', 'Hold a finger or Space', 'to start', 'P to pause'])
    expect(shown).toContain(part);
  expect(shown).toContain('Best: 0 coins');
  await page.keyboard.press('Space');
  await nextFrame(page);
  expect(await state(page)).toMatchObject({ phase: 'playing', chisel: 'up' });
  expect(await words(page)).toBe('0 coins\n0 tops sold\nII');
  expect(problems).toEqual([]);
});

test('wood goes while a finger is held and not after, and the edge tells which', async ({
  page,
}) => {
  await open(page);
  const finger = await createFinger(page);
  await tap(page);
  const fresh = await state(page);
  expect(fresh.drawn!.edges.every((edge) => edge === 'rough')).toBe(true);
  expect(fresh.drawn!.ring).toEqual([[0, 360]]);
  await finger.down();
  await page.clock.runFor(1500);
  const cutting = await state(page);
  expect(cutting.chisel).toBe('down');
  expect(Math.min(...cutting.piece.wood)).toBeLessThan(Math.min(...fresh.piece.wood) - 5);
  await finger.lift();
  const lifted = await state(page);
  expect(lifted.chisel).toBe('up');
  await page.clock.runFor(500);
  const later = await state(page);
  expect(later.piece.wood).toEqual(lifted.piece.wood);
  expect(later.piece.turned).toBeGreaterThan(lifted.piece.turned);
  await sellFirstTop(page, finger);
  const { drawn, standingOut } = await state(page);
  expect(drawn!.edges.filter((edge) => edge === 'rough')).toHaveLength(standingOut / 2);
  expect(drawn!.edges).toContain('smooth');
});

test('a press made after a sale and held on cuts nothing until it is made again', async ({
  page,
}) => {
  await open(page);
  const finger = await createFinger(page);
  await tap(page);
  await sellFirstTop(page, finger);
  await finger.down();
  const { piece, drawn } = await untilMounted(page);
  const knot = piece.knots[0]!;
  expect(drawn!.knots).toEqual([[knot - 8, knot + 8]]);
  expect(drawn!.ring).toEqual([[knot + 30, knot + 330]]);
  expect(drawn!.edges.filter((edge) => edge === 'calm')).toHaveLength(37);
  await page.clock.runFor(900);
  const untouched = await state(page);
  expect(untouched).toMatchObject({ stage: 'turning', chisel: 'up' });
  expect(untouched.piece.wood).toEqual(piece.wood);
  await finger.lift();
  await finger.down();
  await page.clock.runFor(200);
  expect((await state(page)).piece.wood).not.toEqual(piece.wood);
  expect(await phase(page)).toBe('playing');
});
