import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  careful,
  careless,
  createFinger,
  layAt,
  open,
  phase,
  PHONE,
  playUntil,
  press,
  sewnBy,
  sorting,
  state,
  tap,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

async function listen(page: Page) {
  await page.addInitScript(() => {
    const next = new Map<AudioNode, AudioNode>();
    const pitches = new Map<AudioParam, number>();
    let muteNode: AudioNode | undefined;
    const way = (node: AudioNode): AudioNode[] => {
      const after = next.get(node);
      return after ? [node, ...way(after)] : [node];
    };
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, from: AudioNode, to: [AudioNode]) {
        muteNode ??= from;
        next.set(from, to[0]);
        return Reflect.apply(connect, from, to);
      },
    });
    AudioParam.prototype.setValueAtTime = new Proxy(AudioParam.prototype.setValueAtTime, {
      apply(set, param: AudioParam, how: [number, number]) {
        pitches.set(param, how[0]);
        return Reflect.apply(set, param, how);
      },
    });
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      prototype.start = new Proxy(prototype.start, {
        apply(begin, sound: AudioScheduledSourceNode, when: [number?]) {
          const nodes = way(sound);
          const pitched = nodes.find(
            (node) => node instanceof OscillatorNode || node instanceof BiquadFilterNode,
          )!;
          const pitch = pitches.get(pitched.frequency);
          const heard = nodes.includes(muteNode!) ? `${pitch}` : `${pitch} past the mute`;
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

const LAID = ['420'];
const REFUSED = ['120'];
const FINISHED = ['3200', '3200', '523', '784'];
const LOOSENED = ['700'];
const TIED = ['196'];
const END = ['330'];

test('each thing that happens has its own sound, through the node that mutes the game', async ({
  page,
}) => {
  const heard = await listen(page);
  await open(page, 5);
  await tap(page);
  const finger = await createFinger(page);
  expect(await heard()).toEqual([]);
  const at = { x: 2, y: 2 };
  await layAt(page, finger, { offer: 0, at });
  expect(await heard()).toEqual(LAID);
  await layAt(page, finger, { offer: 1, at: { x: 2, y: 7 } });
  expect(await heard()).toEqual(REFUSED);

  const isTying = ({ table }: State) => table.piecesToKnot === 1;
  await playUntil(page, finger, careful, isTying);
  await heard();
  const before = await state(page);
  const { quilt } = (await layAt(page, finger, careful(before))).table;
  expect(quilt[before.table.sign.y]![before.table.sign.x]).toBe('knot');
  expect(await heard()).toEqual([...LAID, ...TIED]);

  await press(page, 'p');
  await page.clock.runFor(1000);
  expect(await heard()).toEqual([]);
  await press(page, 'p');
  await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  expect((await heard()).slice(-1)).toEqual(END);
});

test('a row of one cloth is cut free, then unzips the knot beside it', async ({ page }) => {
  const heard = await listen(page);
  await open(page, 5);
  await tap(page);
  const finger = await createFinger(page);
  const wouldLoosen = (now: State) => sewnBy(now, sorting(now)).loosened.length > 0;
  const before = await playUntil(page, finger, sorting, wouldLoosen);
  await heard();
  await layAt(page, finger, sorting(before));
  expect(await heard()).toEqual([...LAID, ...FINISHED, ...LOOSENED]);
});

test('a round without Web Audio is played to its end', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'AudioContext');
    Reflect.deleteProperty(window, 'webkitAudioContext');
  });
  await open(page);
  await tap(page);
  const finger = await createFinger(page);
  await layAt(page, finger, { offer: 1, at: { x: 2, y: 7 } });
  await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  await page.clock.runFor(600);
  await tap(page);
  expect(await phase(page)).toBe('ready');
  expect(problems).toEqual([]);
});
