import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  careless,
  coloursIn,
  expectAllOnScreen,
  movesIn,
  nextFrame,
  open,
  PAUSE_BUTTON,
  PHONE,
  playUntil,
  press,
  state,
  picture,
  showToTheEnd,
  tapAt,
  tapSiding,
  words,
  yardOf,
  type Place,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const showing = async (page: Page) => (await state(page)).showing;
const heard = (page: Page) =>
  page.evaluate(() => JSON.parse(document.body.dataset.heard ?? '[]') as string[]);
const SOUNDS_OF: Record<string, string[]> = {
  moved: ['noise', 'noise'],
  refused: ['tone'],
  arrived: ['noise'],
  announced: [],
  trainLeft: ['tone', 'tone'],
  full: ['tone'],
};
const CLEARLY_APART = 0.015;
const WAGON_LENGTH = 116 / 1334;
const middleOf = ({ top, bottom }: Place) => (top + bottom) / 2;
const isOver = ({ phase }: State) => phase === 'over';

async function listen(page: Page) {
  await page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
    const started: string[] = [];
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
    for (const [name, { prototype }] of Object.entries({
      noise: AudioBufferSourceNode,
      tone: OscillatorNode,
    })) {
      prototype.start = new Proxy(prototype.start, {
        apply(begin, source: AudioScheduledSourceNode, when: [number?]) {
          started.push(reachesMute(source) ? name : `${name} past the mute`);
          document.body.dataset.heard = JSON.stringify(started);
          return Reflect.apply(begin, source, when);
        },
      });
    }
  });
}

async function soundsOf(page: Page, act: () => Promise<void>) {
  const before = (await heard(page)).length;
  const kinds: string[] = [];
  await act();
  for (let kind = await showing(page); kind; kind = await showing(page)) {
    if (kinds.at(-1) !== kind) kinds.push(kind);
    await nextFrame(page);
  }
  return { kinds, sounds: (await heard(page)).slice(before) };
}

function writeWide() {
  const { prototype } = CanvasRenderingContext2D;
  const font = Object.getOwnPropertyDescriptor(prototype, 'font')!;
  Object.defineProperty(prototype, 'font', {
    ...font,
    set(value: string) {
      font.set!.call(this, value.replace('system-ui', "Verdana, 'DejaVu Sans'"));
    },
  });
}

async function expectTextsApart(page: Page) {
  await expectAllOnScreen(page);
  const { texts } = await state(page);
  expect(texts.length).toBeGreaterThan(1);
  const down = [...texts].sort((a, b) => a.top - b.top);
  down.slice(1).forEach(({ top }, nth) => {
    expect(top - down[nth]!.bottom).toBeGreaterThan(CLEARLY_APART);
  });
}

async function refusal(page: Page) {
  const now = await state(page);
  const ends = now.sidings.map(({ wagons }) => wagons.at(-1)?.colour);
  const from = ends.findIndex((colour) => colour !== undefined);
  const to = ends.findIndex((colour) => colour !== undefined && colour !== ends[from]);
  return { from, to };
}

async function playUntilShown(
  page: Page,
  wanted: string,
  isDone: (now: State) => boolean = () => true,
) {
  for (;;) {
    const { from, to } = careless(await state(page));
    await tapSiding(page, from);
    await tapSiding(page, to);
    for (let kind = await showing(page); kind; kind = await showing(page)) {
      if (kind === wanted && isDone(await state(page))) return;
      await nextFrame(page);
    }
  }
}

test('every happening is shown in its turn and heard through the node that mutes', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await listen(page);
  await open(page);
  await tapSiding(page, 0);
  const { from, to } = await refusal(page);
  await tapSiding(page, from);
  const seen = new Set<string>();
  const check = async (act: () => Promise<void>) => {
    const { kinds, sounds } = await soundsOf(page, act);
    expect(sounds).toEqual(kinds.flatMap((kind) => SOUNDS_OF[kind]));
    for (const kind of kinds) seen.add(kind);
  };
  await check(() => tapSiding(page, to));
  await tapSiding(page, to);
  await playUntil(page, isOver, (_page, siding) => check(() => tapSiding(page, siding)));
  expect([...seen].sort()).toEqual(Object.keys(SOUNDS_OF).sort());
  expect(problems).toEqual([]);
});

test('the fourth wagon rolls up to a full siding, and its train leaves with it', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await listen(page);
  await open(page);
  await tapSiding(page, 0);
  await page.evaluate(() => (Math.random = () => 0.7));
  for (const [from, to] of [
    [0, 1],
    [0, 4],
    [1, 0],
    [1, 3],
    [2, 0],
  ] as const) {
    await tapSiding(page, from);
    await tapSiding(page, to);
    await showToTheEnd(page);
  }
  expect(await state(page)).toMatchObject({
    trains: 0,
    next: { siding: 3, colour: 2, movesLeft: 1 },
  });
  expect(coloursIn(await state(page))).toEqual([[1, 1], [], [1, 2], [2, 0, 2, 2], [0]]);
  await tapSiding(page, 2);

  const before = (await heard(page)).length;
  await tapSiding(page, 3);
  const frames: State[] = [];
  for (let now = await state(page); now.showing; now = await state(page)) {
    frames.push(now);
    await nextFrame(page);
  }
  expect([...new Set(frames.map(({ showing }) => showing))]).toEqual([
    'moved',
    'arrived',
    'trainLeft',
    'announced',
  ]);
  expect((await heard(page)).slice(before)).toEqual([
    ...SOUNDS_OF.moved!,
    ...SOUNDS_OF.arrived!,
    ...SOUNDS_OF.trainLeft!,
  ]);

  const during = (kind: string) => frames.filter(({ showing }) => showing === kind);
  const inSiding = ({ drawnWagons, sidings }: State) =>
    drawnWagons
      .filter(
        ({ alpha, left }) => alpha > 0 && left > sidings[2]!.right && left < sidings[3]!.right,
      )
      .sort((a, b) => b.top - a.top);
  const lastOf = (kind: string) => inSiding(during(kind).at(-1)!).at(-1)!;
  for (const now of during('arrived')) expect(inSiding(now)).toHaveLength(6);
  expect(lastOf('arrived').top).toBeGreaterThan(inSiding(during('arrived')[0]!).at(-1)!.top);
  expect(inSiding(during('trainLeft')[0]!)).toHaveLength(6);
  const [behind, coupled, last] = inSiding(during('trainLeft')[0]!).slice(-3).map(middleOf);
  expect(coupled! - last!).toBeCloseTo(behind! - coupled!, 3);
  for (const now of [...during('arrived'), ...during('trainLeft')]) {
    const wagons = inSiding(now);
    const score = now.texts.find(({ text }) => text.startsWith('Trains'))!;
    expect(now.texts.map(({ text }) => text).sort()).toEqual(['II', score.text]);
    expect(wagons.at(-1)!.top).toBeGreaterThan(score.bottom);
    wagons.slice(1).forEach((wagon, nth) => {
      expect(middleOf(wagons[nth]!) - middleOf(wagon)).toBeGreaterThan(WAGON_LENGTH);
    });
  }
  const scoreIn = (kind: string) => during(kind)[0]!.texts.map(({ text }) => text);
  expect(scoreIn('arrived')).toContain('Trains 0');
  expect(scoreIn('trainLeft')).toContain('Trains 1');

  const after = await state(page);
  expect(coloursIn(after)).toEqual([[1, 1], [], [1], [2, 0], [0]]);
  expect(after).toMatchObject({ phase: 'playing', trains: 1 });
  expect(after.next).toMatchObject({ siding: 3, colour: 2, movesLeft: 3 });
  expect(after.drawnWagons).toHaveLength(7);
  expect(await words(page)).toContain('Trains 1');
  expect(problems).toEqual([]);
});

test('no two texts of the start screen touch in wide letters', async ({ page }) => {
  await page.addInitScript(writeWide);
  await open(page);
  await expectTextsApart(page);
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectTextsApart(page);
});

test('a pause holds the showing, and a tap ends it, is counted and lets a train be heard', async ({
  page,
}) => {
  await listen(page);
  await open(page);
  await tapSiding(page, 0);
  const { from, to } = movesIn(await state(page))[0]!;
  await tapSiding(page, from);
  await tapSiding(page, to);
  expect(await showing(page)).toBe('moved');
  await press(page, 'p');
  await page.clock.runFor(2000);
  expect(await state(page)).toMatchObject({ phase: 'paused', showing: 'moved' });
  await tapSiding(page, from);
  expect(await state(page)).toMatchObject({ phase: 'playing', showing: 'moved', chosen: null });
  await tapSiding(page, to);
  expect(await state(page)).toMatchObject({ showing: null, chosen: to });
  await tapSiding(page, to);

  await playUntilShown(page, 'moved', ({ trains }) => trains > 0);
  const { trains, next, sidings } = await state(page);
  expect(trains).toBe(1);
  const before = (await heard(page)).length;
  const waiting = sidings[next!.siding]!;
  await tapAt(page, ((waiting.left + waiting.right) / 2) * PHONE.width, 460);
  expect(await showing(page)).toBeNull();
  expect((await heard(page)).slice(before)).toEqual([
    ...SOUNDS_OF.arrived!,
    ...SOUNDS_OF.trainLeft!,
  ]);
});

test('the tap that ends the last showing only brings the over words', async ({ page }) => {
  await open(page);
  await tapSiding(page, 0);
  await playUntilShown(page, 'full');
  expect(await words(page)).not.toContain('No room');
  await tapSiding(page, 0);
  expect(await state(page)).toMatchObject({ phase: 'over', showing: null });
  expect(await words(page)).toContain('No room');
  await page.clock.runFor(400);
  await tapSiding(page, 0);
  expect((await state(page)).phase).toBe('over');
});

test('a round without Web Audio plays on', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });
  await open(page);
  await tapSiding(page, 0);
  await playUntil(page, isOver);
  expect((await state(page)).trains).toBeGreaterThan(0);
  expect(problems).toEqual([]);
});

test('every screen is drawn without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await picture(page, 'night-shunting-ready');
  await press(page);
  await picture(page, 'night-shunting-playing');
  const { from } = movesIn(await state(page))[0]!;
  await tapSiding(page, from);
  await picture(page, 'night-shunting-chosen');
  await tapSiding(page, from);
  await playUntilShown(page, 'trainLeft');
  await nextFrame(page);
  await picture(page, 'night-shunting-train');
  await tapAt(page, PAUSE_BUTTON.x, PAUSE_BUTTON.y);
  await picture(page, 'night-shunting-paused');
  await press(page);

  const before = yardOf(await state(page));
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  await picture(page, 'night-shunting-turned');
  expect(yardOf(await state(page))).toEqual(before);
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await playUntil(page, isOver);
  await picture(page, 'night-shunting-over');
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  const ending = (await state(page)).texts.find(({ text }) => text.startsWith('No room'))!;
  expect(((ending.bottom - ending.top) * PHONE.width) / 5).toBeGreaterThan(16);
  await picture(page, 'night-shunting-over-turned');
  expect(problems).toEqual([]);
});
