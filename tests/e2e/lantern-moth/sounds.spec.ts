import { expect, test, type Page } from '@playwright/test';
import { turn } from '../../../src/logic/lantern-moth/lantern';
import { watchForProblems } from '../support';
import {
  awaitLantern,
  burnDown,
  fingers,
  frame,
  freeMothByKeys,
  open,
  phase,
  PHONE,
  pointOn,
  press,
  start,
  state,
  touchRing,
} from './support';

test.use({ viewport: PHONE, hasTouch: true });

async function listen(page: Page) {
  await page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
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
    for (const [name, { prototype }] of [
      ['tone', OscillatorNode],
      ['paper', AudioBufferSourceNode],
    ] as const) {
      prototype.start = new Proxy(prototype.start, {
        apply(begin, sound: AudioScheduledSourceNode, when: [number?]) {
          const heard = reachesMute(sound) ? name : `${name} past the mute`;
          document.body.dataset.heard = `${document.body.dataset.heard ?? ''},${heard}`;
          return Reflect.apply(begin, sound, when);
        },
      });
    }
  });
  return () =>
    page.evaluate(() => {
      const { heard = '' } = document.body.dataset;
      document.body.dataset.heard = '';
      return heard.split(',').filter((sound) => sound !== '');
    });
}

test('a notch, a freed moth, the last ten seconds and the end each sound', async ({ page }) => {
  const heard = await listen(page);
  await open(page);
  await press(page);
  await frame(page);
  expect(await heard()).toEqual([]);
  await page.keyboard.press('ArrowRight');
  expect(await heard()).toEqual(['paper']);
  await page.keyboard.press('ArrowLeft');
  await heard();
  await freeMothByKeys(page);
  expect((await heard()).slice(-9)).toEqual([...Array(7).fill('paper'), 'tone', 'tone']);
  await awaitLantern(page);
  const { candleMs } = await state(page);
  await page.clock.runFor(candleMs - 10_500);
  expect(await heard()).toEqual([]);
  await page.clock.runFor(5000);
  expect(await heard()).toEqual(Array(5).fill('tone'));
  await page.keyboard.press('p');
  await page.clock.runFor(3000);
  expect(await heard()).toEqual([]);
  await press(page);
  await burnDown(page);
  expect(await heard()).toEqual(Array(6).fill('tone'));
});

test('several notches in one move tick apart, at most three times', async ({ page }) => {
  const heard = await listen(page);
  await open(page);
  const setFingers = await fingers(page);
  await start(page);
  const { lantern } = await state(page);
  await touchRing(page, setFingers, 1);
  await setFingers('touchMove', [await pointOn(page, 260, 4.1)]);
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 4));
  expect(await heard()).toEqual(Array(3).fill('paper'));
  await setFingers('touchMove', [await pointOn(page, 260, 1.9)]);
  expect((await state(page)).lantern).toEqual(turn(lantern, 1, 2));
  expect(await heard()).toEqual(Array(2).fill('paper'));
});

test('a round without Web Audio plays on', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });
  await open(page);
  await press(page);
  await freeMothByKeys(page);
  await awaitLantern(page);
  await burnDown(page);
  await page.clock.runFor(600);
  await press(page);
  await frame(page);
  expect(await phase(page)).toBe('ready');
  expect(problems).toEqual([]);
});
