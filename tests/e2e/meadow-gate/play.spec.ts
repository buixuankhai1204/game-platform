import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  easiest,
  expectAllOnScreen,
  open,
  openOfKind,
  PHONE,
  picture,
  sendUntil,
  state,
  tapAt,
  tapBoard,
  thirstiest,
  words,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const inColumns = ({ flowers }: State) =>
  Array.from({ length: 8 }, (_, column) =>
    flowers.filter((flower) => flower.column === column).map(({ kind }) => kind),
  );

test('a round is played to its end and started again by touch', async ({ page }) => {
  const problems = watchForProblems(page);
  const look = async (name: string) => {
    await picture(page, name);
    await expectAllOnScreen(page);
  };
  await open(page);
  expect(await words(page)).toContain('Bees at the Meadow Gate');
  expect(await words(page)).toContain('Press P or tap II to pause');
  expect(await state(page)).toMatchObject({ flowers: [], places: [], ground: [], offering: [] });
  await look('meadow-gate-ready');

  await tapBoard(page, 1);
  await page.clock.runFor(300);
  const begun = await state(page);
  expect(begun).toMatchObject({ phase: 'playing', home: 0, bees: [] });
  expect(begun.offers.map(({ id }) => id)).toEqual([0, 1, 2]);
  expect(begun.flowers).toHaveLength(48);
  expect(begun.places).toHaveLength(3);
  expect(begun.offering).toHaveLength(4);
  await tapAt(page, 187, 400);
  expect((await state(page)).bees).toEqual([]);

  await sendUntil(page, ({ home }) => home >= 2, easiest);
  await look('meadow-gate-playing');
  await page.keyboard.press('p');
  await look('meadow-gate-paused');
  expect(await words(page)).toContain('Paused');
  const before = await state(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  expect(await state(page)).toMatchObject({
    phase: 'playing',
    bees: before.bees,
    offers: before.offers,
    plate: null,
  });

  const losing = await sendUntil(page, ({ offers }) => offers.length < 3, thirstiest, 300);
  expect(losing.phase).toBe('playing');
  expect(losing.offers).toHaveLength(2);
  await page.clock.runFor(450);
  const last = await state(page);
  const lost = last.bees.find(({ isLost }) => isLost)!;
  expect(losing.offers.map(({ id }) => id)).not.toContain(lost.id);
  expect(last.phase).toBe('over');
  expect(last.bees).toHaveLength(4);
  expect(last).toMatchObject({ best: last.home, offers: [], next: [], offering: [] });
  expect(last.home).toBeGreaterThanOrEqual(2);
  expect(await words(page)).toContain(`Bees home ${last.home}`);
  expect(await words(page)).toContain('No free place at the gate');
  await look('meadow-gate-over');
  await tapBoard(page, 1);
  expect((await state(page)).phase).toBe('over');
  await page.clock.runFor(500);
  await tapBoard(page, 1);
  await page.clock.runFor(48);
  expect(await state(page)).toMatchObject({ phase: 'ready', best: last.home, flowers: [] });
  await tapBoard(page, 1);
  await page.clock.runFor(48);
  const again = await state(page);
  expect(again).toMatchObject({ phase: 'playing', home: 0, bees: [], best: last.home });
  expect(again.flowers).toHaveLength(48);
  expect(problems).toEqual([]);
});

test('a bee takes open flowers one by one, and the next one sent ends its flight', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await open(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  const before = await state(page);
  const board = easiest(before);
  const sent = before.offers[board]!;
  expect(openOfKind(before, sent.kind)).toBeGreaterThan(1);
  await tapBoard(page, board);
  expect((await state(page)).offers[board]!.id).toBe(3);

  const wants: number[] = [];
  const counts: number[] = [];
  for (let ms = 0; ms < 240; ms += 16) {
    const now = await state(page);
    wants.push(now.bees.find(({ id }) => id === sent.id)!.wants);
    counts.push(now.flowers.length);
    await page.clock.runFor(16);
  }
  expect([...new Set(counts)].slice(0, 2)).toEqual([48, 47]);
  expect([...new Set(wants)].slice(0, 2)).toEqual([sent.wants, sent.wants - 1]);

  await page.clock.runFor(32);
  expect((await state(page)).isShowing).toBe(true);
  const other = (board + 1) % 3;
  const second = (await state(page)).offers[other]!;
  await tapBoard(page, other);
  const { bees, flowers } = await state(page);
  expect(bees.map(({ id }) => id)).toContain(second.id);
  expect(bees.find(({ id }) => id === sent.id)?.wants ?? 0).toBeLessThan(sent.wants - 1);
  expect(flowers.length).toBeLessThan(47);
  expect(problems).toEqual([]);
});

test('the row that was shown pushes in behind the columns after the second bee', async ({
  page,
}) => {
  await open(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  const before = await state(page);
  expect(before.dots).toHaveLength(2);
  await tapBoard(page, easiest(before));
  await page.clock.runFor(750);
  const shown = await state(page);
  expect(shown.dots).toHaveLength(1);
  expect(shown.next.map(({ kind }) => kind)).toEqual(before.next.map(({ kind }) => kind));
  await tapBoard(page, easiest(shown));
  await page.clock.runFor(750);
  const after = await state(page);
  expect(after.dots).toHaveLength(2);
  const columns = inColumns(after);
  shown.next.forEach(({ kind, hasRoom }, column) => {
    expect(hasRoom).toBe(true);
    const grown = [...inColumns(shown)[column]!, kind];
    expect(grown.slice(grown.length - columns[column]!.length)).toEqual(columns[column]);
  });
});

test('a flower of the next row without room is marked', async ({ page }) => {
  await open(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  const isFull = ({ next }: State) => next.some(({ hasRoom }) => !hasRoom);
  const full = await sendUntil(page, isFull, thirstiest);
  const columns = inColumns(full);
  full.next.forEach(({ hasRoom }, column) => expect(hasRoom).toBe(columns[column]!.length < 8));
  expect(full.phase).toBe('playing');
});

test('a bee without enough flowers waits, and flies home when others opened them', async ({
  page,
}) => {
  await open(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  const waiting = await sendUntil(page, ({ bees }) => bees.length === 1, thirstiest);
  const [bee] = waiting.bees;
  const place = waiting.places[0]!;
  expect(bee!.left).toBeGreaterThanOrEqual(place.left);
  expect(bee!.right).toBeLessThanOrEqual(place.right);
  expect(bee!.top).toBeGreaterThanOrEqual(place.top);
  expect(bee!.bottom).toBeLessThanOrEqual(place.bottom);
  const later = await sendUntil(
    page,
    ({ bees }) => bees.every(({ id }) => id !== bee!.id),
    easiest,
  );
  expect(later.phase).toBe('playing');
  expect(later.home).toBeGreaterThan(waiting.home);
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
  await open(page);
  await tapBoard(page, 1);
  await page.clock.runFor(300);
  await sendUntil(page, ({ home }) => home >= 1, easiest);
  await sendUntil(page, ({ phase }) => phase === 'over', thirstiest);
  const tones = JSON.parse((await page.evaluate(() => document.body.dataset.tones)) ?? '[]');
  expect(tones.length).toBeGreaterThan(1);
  expect(tones).not.toContain(false);
});
