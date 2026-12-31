import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  heldDown,
  loseRound,
  nextFrame,
  open,
  PHONE,
  pickFirst,
  state,
  tap,
  tapOn,
  untilFilled,
  unwanted,
  wanted,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

interface Heard {
  pitch: number | 'water';
  passesMute: boolean;
}

const listen = (page: Page) =>
  page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
    const heard: Heard[] = [];
    let muteNode: AudioNode | undefined;
    const passesMute = (node?: AudioNode): boolean =>
      node !== undefined && (node === muteNode || passesMute(next.get(node)));
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, from: AudioNode, to: [AudioNode]) {
        muteNode ??= from;
        next.set(from, to[0]);
        return Reflect.apply(connect, from, to);
      },
    });
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      prototype.start = new Proxy(prototype.start, {
        apply(begin, source: OscillatorNode | AudioBufferSourceNode, when: [number?]) {
          const pitch = 'frequency' in source ? Math.round(source.frequency.value) : 'water';
          heard.push({ pitch, passesMute: passesMute(source) });
          document.body.dataset.heard = JSON.stringify(heard);
          return Reflect.apply(begin, source, when);
        },
      });
    }
  });

test('every happening has its own sound, and all pass the node that mutes the game', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await listen(page);
  await open(page);
  await tap(page);
  const all = (): Promise<Heard[]> =>
    page.evaluate(() => JSON.parse(document.body.dataset.heard ?? '[]'));
  const heardIn = async (play: () => Promise<unknown>) => {
    const before = (await all()).length;
    await play();
    return (await all()).slice(before).map(({ pitch }) => pitch);
  };
  const pickUntil = async (done: (now: State) => boolean) => {
    let last: Heard['pitch'][] = [];
    while (!done(await state(page))) last = await heardIn(() => pickFirst(page, wanted, unwanted));
    return last;
  };

  expect(await heardIn(async () => tapOn(page, heldDown(await state(page))))).toEqual([140]);
  expect(await heardIn(() => pickFirst(page, unwanted))).toEqual([1500]);
  expect((await pickUntil(({ filled }) => filled > 0)).slice(0, 3)).toEqual([1500, 523, 784]);
  expect((await pickUntil(({ waveMs }) => waveMs > 0)).at(-1)).toBe('water');
  expect((await heardIn(() => loseRound(page))).at(-1)).toBe(330);
  expect((await all()).every(({ passesMute }) => passesMute)).toBe(true);
  expect(problems).toEqual([]);
});

test('a round without Web Audio is played to its end', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    for (const name of ['AudioContext', 'webkitAudioContext']) {
      Object.defineProperty(window, name, { value: undefined });
    }
  });
  await open(page);
  await tap(page);
  await tapOn(page, heldDown(await state(page)));
  await untilFilled(page, 1);
  await loseRound(page);
  await nextFrame(page);
  expect((await state(page)).phase).toBe('over');
  expect(problems).toEqual([]);
});
