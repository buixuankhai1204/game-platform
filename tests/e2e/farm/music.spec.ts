import { expect, test, type Page, type Route } from '@playwright/test';
import { resolve } from 'node:path';
import { build, type Rolldown } from 'vite';
import type * as Farmyard from '../../../src/farm/farmyard';
import type * as Music from '../../../src/farm/music';
import type * as Sound from '../../../src/farm/sound';
import type { Sky } from '../../../src/logic/hens/daylight';
import { readSave, SAVE_KEY } from '../../../src/logic/hens/save';
import { watchForProblems } from '../support';
import {
  atHome,
  hideTab,
  open,
  pickByKeys,
  playButton,
  pressApart,
  skipDrawing,
  state,
} from './support';

type Audio = typeof Farmyard & typeof Music & typeof Sound;

const SKIES: readonly Sky[] = ['day', 'evening', 'night'];
const CLIPS_AT = 1;
const LOUDEST_SAMPLE = 0.9;
const LARGEST_SEAM = 0.02;
const ENTRY = 'farm-audio';

let code = '';

test.beforeAll(async () => {
  const files = ['farmyard', 'music', 'sound'].map((name) => resolve(`src/farm/${name}.ts`));
  const built = (await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    build: { write: false, lib: { entry: ENTRY, formats: ['es'] } },
    plugins: [
      {
        name: ENTRY,
        enforce: 'pre',
        resolveId: (id) => (id.endsWith(ENTRY) ? `\0${ENTRY}` : null),
        load: (id) =>
          id === `\0${ENTRY}`
            ? files.map((file) => `export * from ${JSON.stringify(file)};`).join('\n')
            : null,
      },
    ],
  })) as Rolldown.RolldownOutput[];
  code = built[0]!.output[0].code;
});

async function openBlank(page: Page) {
  await page.route('**/blank.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.route(`**/${ENTRY}.js`, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: code }),
  );
  await page.goto('/blank.html');
}

const measure = (page: Page) =>
  page.evaluate(
    async ({ skies, module }) => {
      const audio: Audio = await import(module);
      const { renderLoop, tuneLoop, farmyardLoop } = audio;
      const loops = { tune: tuneLoop() } as Record<string, Farmyard.Loop>;
      for (const sky of skies) loops[sky] = farmyardLoop(sky);
      const measured = [];
      for (const [name, loop] of Object.entries(loops)) {
        const samples = (await renderLoop(loop)).getChannelData(0);
        let peak = 0;
        let power = 0;
        for (const sample of samples) {
          peak = Math.max(peak, Math.abs(sample));
          power += sample ** 2;
        }
        const seam = Math.abs(samples[0]! - samples.at(-1)!);
        measured.push({ name, peak, seam, rms: Math.sqrt(power / samples.length) });
      }
      return measured;
    },
    { skies: SKIES, module: `/${ENTRY}.js` },
  );

test('the tune and each farmyard are heard, never too loud, and join without a click', async ({
  page,
}) => {
  await openBlank(page);
  const measured = await measure(page);
  if (process.env.LOUDNESS) console.log(JSON.stringify(measured));
  expect(measured.map(({ name }) => name)).toEqual(['tune', ...SKIES]);
  for (const { name, peak, seam, rms } of measured) {
    expect(rms, name).toBeGreaterThan(0.002);
    expect(peak, name).toBeLessThan(LOUDEST_SAMPLE);
    expect(seam, name).toBeLessThan(LARGEST_SEAM);
  }
});

interface Mix {
  volume: number;
  shorts: (readonly [name: Sound.SoundName, at: number])[];
}

const peakOf = (page: Page, mix: Mix) =>
  page.evaluate(
    async ({ volume, shorts, module }) => {
      const { createDesk, createMusic }: Audio = await import(module);
      const context = new OfflineAudioContext(1, 12 * 44100, 44100);
      const desk = createDesk(context, { music: volume, effects: volume });
      const music = createMusic(context, desk.outlets);
      music.start();
      await music.ready();
      for (const [name, at] of shorts) {
        const file = await fetch(`/assets/audio/${name}.wav`);
        const short = context.createBufferSource();
        short.buffer = await context.decodeAudioData(await file.arrayBuffer());
        short.connect(desk.shorts);
        short.start(at);
      }
      const samples = (await context.startRendering()).getChannelData(0);
      return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
    },
    { ...mix, module: `/${ENTRY}.js` },
  );

test('at the volumes of a new player the tune leaves room for the farmyard', async ({ page }) => {
  await openBlank(page);
  const { music, effects } = readSave(() => ({ getItem: () => null, setItem() {} }));
  const [tune, ...farmyards] = await measure(page);
  for (const { name, rms } of farmyards) {
    const timesAsLoud = (tune!.rms * music) / (rms * effects);
    expect(timesAsLoud, name).toBeGreaterThan(1.2);
    expect(timesAsLoud, name).toBeLessThan(2.2);
  }
});

test('short sounds on top of tune and farmyard do not clip at full volume', async ({ page }) => {
  await openBlank(page);
  const together = ['pick', 'stone', 'bird', 'win'] as const;
  const shorts = [1, 4, 7].flatMap((at) => together.map((name) => [name, at] as const));
  expect(await peakOf(page, { volume: 10, shorts })).toBeLessThan(CLIPS_AT);
});

const RENDERED_WITHIN_MS = 15_000;
const SILENT = { music: { playing: false, loudness: 0 }, farmyard: 'none' };
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const tapSpeaker = (page: Page) =>
  page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (to: AudioNode | AudioParam) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const ear = this.context.createAnalyser();
        connect.call(this, ear);
        Object.assign(window, { ear });
      }
      return connect.call(this, to);
    } as AudioNode['connect'];
  });

const loudnessNow = (page: Page) =>
  page.evaluate(() => {
    const { ear } = window as unknown as { ear: AnalyserNode };
    const samples = new Float32Array(ear.fftSize);
    ear.getFloatTimeDomainData(samples);
    return Math.max(...samples.map(Math.abs));
  });

async function expectHeard(page: Page, loudness: number, farmyard: Sky | 'none') {
  const music = { playing: loudness > 0, loudness: expect.closeTo(loudness) };
  await expect
    .poll(
      async () => {
        const { music, farmyard } = await state(page);
        return { music, farmyard };
      },
      { timeout: RENDERED_WITHIN_MS },
    )
    .toEqual({ music, farmyard });
}

async function openHome(page: Page, save: object = {}) {
  await skipDrawing(page);
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
  await page.goto('/?quality=lighter&surprise=none');
  await atHome(page);
}

test('the tune plays from the first press on, softer in a pause, never in a hidden tab', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    const speakers: AudioContext[] = [];
    const Real = AudioContext;
    Object.assign(window, {
      speakers,
      AudioContext: class extends Real {
        constructor(options?: AudioContextOptions) {
          super(options);
          speakers.push(this);
        }
      },
    });
  });
  const expectSpeakers = (now: AudioContextState) =>
    expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { speakers: AudioContext[] }).speakers.map(({ state }) => state),
        ),
      )
      .toEqual([now]);
  await openHome(page);
  expect(await state(page)).toMatchObject(SILENT);
  await page.keyboard.press('ArrowLeft');
  await expectHeard(page, 0.5, 'day');
  await expectSpeakers('running');
  await hideTab(page, true);
  await expectHeard(page, 0, 'none');
  await expectSpeakers('suspended');
  await hideTab(page, false);
  await expectHeard(page, 0.5, 'day');
  await expectSpeakers('running');

  await pressApart(page, playButton(page));
  await expect.poll(async () => (await state(page)).name).toBe('Playing');
  await expectHeard(page, 0.5, 'day');
  await page.keyboard.press('p');
  await expectHeard(page, 0.25, 'day');
  await pressApart(page, button(page, 'Go on'));
  await expectHeard(page, 0.5, 'day');
  await hideTab(page, true);
  await expectHeard(page, 0, 'none');
  await hideTab(page, false);
  await expect.poll(async () => (await state(page)).name).toBe('Paused');
  await expectHeard(page, 0.25, 'day');
  await pressApart(page, button(page, 'Start again'));
  await expectHeard(page, 0.5, 'day');
  await page.keyboard.press('p');
  await pressApart(page, button(page, 'Home'));
  await expectHeard(page, 0.5, 'day');
  expect(problems).toEqual([]);
});

test('a press while the farm loads is silent until it has loaded, then all is heard', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await skipDrawing(page);
  await page.addInitScript(() => {
    const rendered = { loops: 0 };
    Object.assign(window, { rendered });
    const { startRendering } = OfflineAudioContext.prototype;
    OfflineAudioContext.prototype.startRendering = function () {
      rendered.loops++;
      return startRendering.call(this);
    };
  });
  const loops = () =>
    page.evaluate(() => (window as unknown as { rendered: { loops: number } }).rendered.loops);
  let held: Route | undefined;
  await page.route('**/sky.hdr', (route) => {
    held = route;
  });
  await page.goto('/?quality=lighter&surprise=none');
  await expect.poll(() => held).toBeDefined();
  await expect.poll(async () => (await state(page)).name).toBe('Loading');
  await page.keyboard.press('ArrowLeft');
  expect(await loops()).toBe(0);
  expect(await state(page)).toMatchObject({ name: 'Loading', ...SILENT });
  await held!.continue();
  await atHome(page);
  await expectHeard(page, 0.5, 'day');
  expect(await loops()).toBe(4);
  expect(problems).toEqual([]);
});

test('the farmyard follows the light of the level', async ({ page }) => {
  const problems = watchForProblems(page);
  await openHome(page, { level: 3 });
  await page.keyboard.press('ArrowLeft');
  await expectHeard(page, 0.5, 'night');
  for (const [level, sky] of SKIES.entries()) {
    await pressApart(page, button(page, 'Levels'));
    await pressApart(page, button(page, `Level ${level + 1}`));
    await expect.poll(async () => (await state(page)).level).toBe(level + 1);
    await expectHeard(page, 0.5, sky);
    await page.keyboard.press('p');
    await pressApart(page, button(page, 'Home'));
    await expectHeard(page, 0.5, 'night');
  }
  expect(problems).toEqual([]);
});

test('both sliders, the switch, the sound button and M are heard at once', async ({ page }) => {
  const problems = watchForProblems(page);
  await tapSpeaker(page);
  await openHome(page);
  await pressApart(page, button(page, 'Settings'));
  await expectHeard(page, 0.5, 'day');
  await expect.poll(() => loudnessNow(page)).toBeGreaterThan(0.001);
  const music = page.getByRole('slider', { name: 'Music' });
  const effects = page.getByRole('slider', { name: 'Sounds' });
  await music.press('End');
  await expectHeard(page, 1, 'day');
  await effects.press('Home');
  await expectHeard(page, 1, 'none');
  await expect.poll(() => loudnessNow(page)).toBeGreaterThan(0.001);
  await music.press('Home');
  await expectHeard(page, 0, 'none');
  await expect.poll(() => loudnessNow(page)).toBeLessThan(0.0001);
  await effects.press('ArrowRight');
  await expectHeard(page, 0, 'day');
  await music.press('ArrowRight');
  await expectHeard(page, 0.1, 'day');

  const allSound = page.getByRole('switch', { name: 'All sound' });
  await pressApart(page, allSound);
  await expectHeard(page, 0, 'none');
  await pressApart(page, allSound);
  await expectHeard(page, 0.1, 'day');
  await page.keyboard.press('m');
  await expectHeard(page, 0, 'none');
  await page.keyboard.press('m');
  await expectHeard(page, 0.1, 'day');

  await pressApart(page, button(page, 'Back'));
  await pressApart(page, playButton(page));
  await button(page, 'Sound').click();
  await expectHeard(page, 0, 'none');
  await page.reload();
  await atHome(page);
  await page.keyboard.press('ArrowLeft');
  await pressApart(page, button(page, 'Settings'));
  await expect(allSound).not.toBeChecked();
  await expectHeard(page, 0, 'none');
  await pressApart(page, allSound);
  await expectHeard(page, 0.1, 'day');
  expect(problems).toEqual([]);
});

test('with all audio blocked a round is won in silence and without an error', async ({ page }) => {
  test.slow();
  const problems = watchForProblems(page);
  await page.addInitScript(() => {
    const blocked = class {
      constructor() {
        throw new Error('audio is blocked');
      }
    };
    Object.assign(window, { AudioContext: blocked, OfflineAudioContext: blocked });
  });
  await skipDrawing(page);
  await open(page);
  for (const { id } of (await state(page)).hens) await pickByKeys(page, id);
  await expect.poll(async () => (await state(page)).name).toBe('Won');
  expect(await state(page)).toMatchObject({ ...SILENT, lastSound: 'win' });
  expect(problems).toEqual([]);
});
