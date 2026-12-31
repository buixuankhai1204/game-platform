import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  careless,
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
  tapAt,
  tapSiding,
  words,
  yardOf,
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
