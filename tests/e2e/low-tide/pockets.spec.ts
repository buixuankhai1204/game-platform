import { expect, test, type Page } from '@playwright/test';
import {
  isWanted,
  middleOf,
  open,
  PHONE,
  pickFirst,
  state,
  tap,
  unwanted,
  wanted,
  untilCalm,
  type Choose,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const flightsOf = async (page: Page, kind: number) =>
  (await state(page)).flights.filter((flight) => flight.kind === kind).map((one) => middleOf(one));
const shown = async (page: Page) => (await state(page)).pockets.map((pocket) => pocket.shown);

test('a thing for the first pocket flies at once while the first jar says farewell', async ({
  page,
}) => {
  await open(page, 11);
  await tap(page);
  const asked = (await state(page)).jars[0]!.kind;
  const forFirstJar: Choose = ({ things, jars }) =>
    things.find(({ kind, covered }) => !covered && kind === jars[0]!.kind);
  while ((await state(page)).filled === 0) await pickFirst(page, forFirstJar, wanted);
  const { jars, pockets } = await state(page);
  expect(jars[0]!.kind).not.toBe(asked);
  expect(pockets[0]!.kind).toBeNull();

  const { kind } = await pickFirst(page, unwanted);
  const start = (await flightsOf(page, kind)).at(-1);
  await page.clock.runFor(100);
  const later = (await flightsOf(page, kind)).at(-1);
  expect(later!.y - start!.y).toBeGreaterThan(20);
});

const oneAroundAnother: Choose = (now) => {
  const [first, second, third] = now.pockets.map(({ kind }) => kind);
  if (now.filled < 3 || third !== null) return undefined;
  return now.things.find(({ kind, covered }) => {
    if (covered || isWanted(now, { kind })) return false;
    return first === null || (second === null ? kind !== first : kind === first);
  });
};

async function untilNewJarTakesTwoAroundAnother(page: Page): Promise<State> {
  for (;;) {
    await page.clock.runFor(300);
    await untilCalm(page);
    const before = await state(page);
    await pickFirst(page, oneAroundAnother, wanted, unwanted);
    const [first, second, third] = before.pockets.map(({ kind }) => kind);
    const kept = (await state(page)).pockets.filter(({ kind }) => kind !== null);
    if (first !== null && first === third && first !== second && kept.length === 1) return before;
  }
}

test('things leave for a new jar from the pockets they lay in, and the rest waits', async ({
  page,
}) => {
  await open(page, 11);
  await tap(page);
  const { pockets } = await untilNewJarTakesTwoAroundAnother(page);
  const [first, second] = pockets.map(({ kind }) => kind);
  const places = pockets.map((pocket) => middleOf(pocket).x);

  const leaving = await flightsOf(page, first!);
  expect(leaving.map(({ x }) => Math.round(x))).toEqual([
    Math.round(places[0]!),
    Math.round(places[2]!),
  ]);
  expect(await shown(page)).toEqual([null, second, null, null]);
  await page.clock.runFor(1000);
  expect(await shown(page)).toEqual([second, null, null, null]);
  expect((await state(page)).flights).toEqual([]);
});
