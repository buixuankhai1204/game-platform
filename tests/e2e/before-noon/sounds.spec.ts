import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import { middleOf, nextFrame, open, PHONE, putFingerDown, runUntil, state, tap } from './playing';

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
      ['noise', AudioBufferSourceNode],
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

const tones = (count: number) => Array<string>(count).fill('tone');
const noises = (count: number) => Array<string>(count).fill('noise');

test('a sign, a strike, lost snow, a heap and the end each sound through the mute', async ({
  page,
}) => {
  const heard = await listen(page);
  await open(page);
  const finger = await putFingerDown(page);
  await nextFrame(page);
  expect(await heard()).toEqual([]);
  const { waysOut, x } = await runUntil(page, ({ leftMs }) => leftMs !== null);
  expect(await heard()).toEqual(tones(3));
  await finger.dragBallTo(waysOut[0]!);
  await runUntil(page, ({ strikes }) => strikes === 1);
  expect(await heard()).toEqual(noises(1));
  await page.keyboard.press('p');
  await page.clock.runFor(3000);
  expect(await heard()).toEqual([]);
  await page.keyboard.press('p');
  await finger.lift();
  expect((await state(page)).x).not.toBe(x);

  await runUntil(page, ({ strikes, leftMs }) => strikes === 1 && leftMs !== null);
  await heard();
  await runUntil(page, ({ strikes }) => strikes === 2);
  expect(await heard()).toEqual([...noises(1), ...tones(2)]);
  const thumb = await putFingerDown(page);
  const { patch } = await state(page);
  await thumb.dragBallTo(middleOf(patch!) * 750);
  await runUntil(page, ({ clumps }) => clumps > 0);
  expect((await heard()).slice(-4)).toEqual(noises(4));

  await runUntil(page, ({ phase }) => phase === 'over');
  expect((await heard()).slice(-9)).toEqual([...noises(1), ...tones(8)]);
});

test('a round without Web Audio plays on', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });
  await open(page);
  await tap(page);
  await runUntil(page, ({ phase }) => phase === 'over');
  await page.clock.runFor(600);
  await tap(page);
  expect((await state(page)).phase).toBe('ready');
  expect(problems).toEqual([]);
});
