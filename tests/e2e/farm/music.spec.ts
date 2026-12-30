import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { build, type Rolldown } from 'vite';
import type * as Farmyard from '../../../src/farm/farmyard';
import type * as Music from '../../../src/farm/music';
import type * as Sound from '../../../src/farm/sound';
import type { Sky } from '../../../src/logic/hens/daylight';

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

test('short sounds on top of tune and farmyard do not clip at full volume', async ({ page }) => {
  await openBlank(page);
  const together = ['pick', 'stone', 'bird', 'win'] as const;
  const shorts = [1, 4, 7].flatMap((at) => together.map((name) => [name, at] as const));
  expect(await peakOf(page, { volume: 10, shorts })).toBeLessThan(CLIPS_AT);
});
