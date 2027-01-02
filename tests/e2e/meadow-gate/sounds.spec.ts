import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  begin,
  easiest,
  open,
  PHONE,
  playToEnd,
  pressKey,
  sendUntil,
  state,
  tapBoard,
  thirstiest,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const PLUCKS = [523, 587, 659, 740, 831];
const HUM = [185, 190];
const HOME = [784, 1175];
const END = [392];
const RUSTLE = ['rustle'];

const heard = (page: Page) =>
  page.evaluate(() => JSON.parse(document.body.dataset.heard ?? '[]') as (number | string)[]);

async function listen(page: Page) {
  await page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
    const started: (number | string)[] = [];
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
    const pitches = new Map<AudioParam, number>();
    AudioParam.prototype.setValueAtTime = new Proxy(AudioParam.prototype.setValueAtTime, {
      apply(set, param: AudioParam, how: [number, number]) {
        pitches.set(param, Math.round(how[0]));
        return Reflect.apply(set, param, how);
      },
    });
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      prototype.start = new Proxy(prototype.start, {
        apply(begin, source: AudioScheduledSourceNode, when: [number?]) {
          const name = source instanceof OscillatorNode ? pitches.get(source.frequency)! : 'rustle';
          started.push(reachesMute(source) ? name : `${name} past the mute`);
          document.body.dataset.heard = JSON.stringify(started);
          return Reflect.apply(begin, source, when);
        },
      });
    }
  });
}

async function heardDuring(page: Page, act: () => Promise<unknown>) {
  const before = (await heard(page)).length;
  await act();
  return (await heard(page)).slice(before);
}

test('each happening has its own sound, through the node that mutes the game', async ({ page }) => {
  const problems = watchForProblems(page);
  await listen(page);
  await open(page);
  await begin(page);
  const sendAndListen = async (board: number) => {
    const { wants } = (await state(page)).offers[board]!;
    const sounds = await heardDuring(page, async () => {
      await tapBoard(page, board);
      await page.clock.runFor(750);
    });
    return { wants, sounds };
  };
  const first = await sendAndListen(easiest(await state(page)));
  expect(first.sounds).toEqual([...PLUCKS.slice(0, first.wants), ...HOME]);
  const second = await sendAndListen(easiest(await state(page)));
  expect(second.sounds).toEqual(expect.arrayContaining(RUSTLE));

  const waiting = await heardDuring(page, () =>
    sendUntil(page, ({ bees }) => bees.length > 0, thirstiest),
  );
  expect(waiting).toEqual(expect.arrayContaining(HUM));
  await playToEnd(page);
  expect((await heard(page)).slice(-1)).toEqual(END);
  expect((await heard(page)).filter((sound) => `${sound}`.includes('past'))).toEqual([]);
  expect(problems).toEqual([]);
});

test('a pause holds the sounds back, and a bee sent early lets the rest be heard', async ({
  page,
}) => {
  await listen(page);
  await open(page);
  await begin(page);
  const board = easiest(await state(page));
  const { wants } = (await state(page)).offers[board]!;
  await tapBoard(page, board);
  await page.clock.runFor(50);
  await pressKey(page, 'p');
  expect(await heardDuring(page, () => page.clock.runFor(1000))).toEqual([]);
  await pressKey(page, 'p');
  await page.clock.runFor(240);
  const sofar = await heard(page);
  expect(sofar.length).toBeLessThan(wants);
  const rest = await heardDuring(page, () => tapBoard(page, (board + 1) % 3));
  expect(rest).toEqual([PLUCKS[0], ...HOME]);
});

test('a round without Web Audio plays on', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });
  await open(page);
  await begin(page);
  await sendUntil(page, ({ home }) => home > 0, easiest);
  await playToEnd(page);
  expect((await state(page)).home).toBeGreaterThan(0);
  expect(problems).toEqual([]);
});
