import { describe, expect, it } from 'vitest';
import { farmyardLoop, type Loop } from '../../../src/farm/farmyard';
import { createMusic, foldEnding, tuneLoop, type Render } from '../../../src/farm/music';

function fakeSpeaker() {
  const sources: { buffer: unknown; loop: boolean; stopped: boolean; level: number }[] = [];
  const createGain = () => {
    const node = {
      feeds: null as { level: number } | null,
      gain: {
        value: 1,
        cancelScheduledValues() {},
        setTargetAtTime(to: number) {
          if (node.feeds) node.feeds.level = to;
        },
      },
      connect: () => node,
      disconnect() {},
    };
    return node;
  };
  const context = {
    currentTime: 0,
    destination: {},
    createGain,
    createBufferSource: () => {
      const source = {
        buffer: null,
        loop: false,
        stopped: false,
        level: 0,
        connect(gain: ReturnType<typeof createGain>) {
          gain.feeds = source;
          return gain;
        },
        start() {
          sources.push(source);
        },
        stop() {
          source.stopped = true;
        },
      };
      return source;
    },
  } as unknown as AudioContext;
  const playing = () =>
    sources.filter(({ stopped }) => !stopped).map(({ buffer, level }) => [buffer, level]);
  return { context, sources, playing };
}

const SECONDS_TO_NAME = new Map([
  [tuneLoop().seconds, 'tune'],
  ...(['day', 'evening', 'night'] as const).map((sky) => [farmyardLoop(sky).seconds, sky] as const),
]);
const named: Render = async (loop) =>
  SECONDS_TO_NAME.get(loop.seconds) as unknown as Promise<AudioBuffer>;

describe('a loop', () => {
  it('has what rings past its end mixed into its start', () => {
    const folded = foldEnding(Float32Array.from([1, 2, 3, 4, 10, 20]), 4);
    expect([...folded]).toEqual([11, 22, 3, 4]);
  });
});

describe('music', () => {
  it('renders nothing before it is started, and each loop only once', async () => {
    const { context } = fakeSpeaker();
    const rendered: Loop[] = [];
    const music = createMusic(context, (loop) => {
      rendered.push(loop);
      return named(loop);
    });
    music.setSky('night');
    expect(rendered).toHaveLength(0);
    music.start();
    music.stop();
    music.start();
    await music.ready();
    expect(rendered).toHaveLength(4);
  });

  it('repeats the tune and the farmyard of this light, at their loudness', async () => {
    const { context, sources, playing } = fakeSpeaker();
    const music = createMusic(context, named);
    music.setLoudness({ tune: 0.5, farmyard: 0.8 });
    music.start();
    expect(music.heard().tune.playing).toBe(false);
    await music.ready();
    expect(playing()).toEqual([
      ['tune', 0.5],
      ['day', 0.8],
    ]);
    expect(sources.every(({ loop }) => loop)).toBe(true);
    expect(music.heard()).toEqual({ tune: { playing: true, loudness: 0.5 }, farmyard: 'day' });
  });

  it('changes the farmyard with the light and lets the tune run on', async () => {
    const { context, sources, playing } = fakeSpeaker();
    const music = createMusic(context, named);
    music.start();
    await music.ready();
    music.setSky('evening');
    music.setSky('night');
    music.setSky('night');
    expect(playing()).toEqual([
      ['tune', 1],
      ['night', 1],
    ]);
    expect(sources.filter(({ buffer }) => buffer === 'tune')).toHaveLength(1);
  });

  it('halves the tune alone while paused, whatever its loudness becomes', async () => {
    const { context, playing } = fakeSpeaker();
    const music = createMusic(context, named);
    music.start();
    await music.ready();
    music.setPaused(true);
    music.setLoudness({ tune: 0.6, farmyard: 0.4 });
    expect(playing()).toEqual([
      ['tune', 0.3],
      ['day', 0.4],
    ]);
    music.setPaused(false);
    expect(playing()[0]).toEqual(['tune', 0.6]);
  });

  it('stays silent when stopped before it was rendered, and plays when started again', async () => {
    const { context, playing } = fakeSpeaker();
    const music = createMusic(context, named);
    music.start();
    music.stop();
    await music.ready();
    expect(playing()).toEqual([]);
    expect(music.heard()).toMatchObject({ tune: { playing: false }, farmyard: 'none' });
    music.start();
    music.start();
    expect(playing()).toHaveLength(2);
    music.stop();
    expect(playing()).toEqual([]);
  });

  it('plays what could be rendered when the rest could not', async () => {
    const { context, playing } = fakeSpeaker();
    const music = createMusic(context, (loop) =>
      loop.seconds === tuneLoop().seconds ? Promise.reject(new Error('no memory')) : named(loop),
    );
    music.start();
    await music.ready();
    expect(playing()).toEqual([['day', 1]]);
  });

  it('is silent without an error when the browser refuses', async () => {
    const refusing = {
      createBufferSource() {
        throw new Error('no sound card');
      },
    } as unknown as AudioContext;
    for (const music of [createMusic(refusing, named), createMusic(fakeSpeaker().context)]) {
      music.start();
      await expect(music.ready()).resolves.toBeUndefined();
      music.setSky('night');
      music.setPaused(true);
      music.setLoudness({ tune: 1, farmyard: 1 });
      music.stop();
      expect(music.heard()).toMatchObject({ tune: { playing: false }, farmyard: 'none' });
    }
  });
});
