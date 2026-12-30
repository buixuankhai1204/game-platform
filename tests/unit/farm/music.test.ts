import { describe, expect, it } from 'vitest';
import { farmyardLoop, type Loop } from '../../../src/farm/farmyard';
import { composeTune } from '../../../src/logic/hens/tune';
import {
  createMusic,
  foldEnding,
  tuneLoop,
  type Outlets,
  type Render,
} from '../../../src/farm/music';

const OUTLETS = { tune: 'music', farmyard: 'sounds' } as unknown as Outlets;

interface Source {
  buffer: unknown;
  loop: boolean;
  stopped: boolean;
  level: number;
  outlet: unknown;
}

function fakeSpeaker() {
  const sources: Source[] = [];
  let broken = false;
  const createGain = () => {
    const node = {
      feeds: null as Source | null,
      gain: {
        value: 1,
        cancelScheduledValues() {},
        setTargetAtTime(to: number) {
          if (broken) throw new Error('lost');
          if (node.feeds) node.feeds.level = to;
        },
      },
      connect(outlet: unknown) {
        if (node.feeds) node.feeds.outlet = outlet;
      },
      disconnect() {
        if (node.feeds) node.feeds.outlet = null;
      },
    };
    return node;
  };
  const context = {
    currentTime: 0,
    createGain,
    createBufferSource: () => {
      const source = {
        buffer: null,
        loop: false,
        stopped: false,
        level: 0,
        outlet: null as unknown,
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
    sources
      .filter(({ stopped, outlet }) => !stopped && outlet)
      .map(({ buffer, level }) => [buffer, level]);
  const breakDown = (now: boolean) => (broken = now);
  return { context, sources, playing, breakDown };
}

interface FakeNode {
  into: unknown;
  connect(next: unknown): unknown;
}

function fakePaper() {
  const destination = {};
  const voices: { from: number; until: number; reachesSpeaker(): boolean }[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const node = (): FakeNode => ({
    into: null,
    connect(next) {
      this.into = next;
      return next;
    },
  });
  const context = {
    destination,
    createPeriodicWave: () => ({}),
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), frequency: param() }),
    createOscillator: () => {
      const voice = {
        ...node(),
        frequency: param(),
        from: NaN,
        until: NaN,
        setPeriodicWave() {},
        start(at: number) {
          voice.from = at;
        },
        stop(at: number) {
          voice.until = at;
        },
        reachesSpeaker() {
          let at: unknown = voice;
          while (at && at !== destination) at = (at as FakeNode).into;
          return at === destination;
        },
      };
      voices.push(voice);
      return voice;
    },
  } as unknown as BaseAudioContext;
  return { context, voices };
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

  it('plays every note of the tune into the speaker, to the end of the last one', () => {
    const { notes } = composeTune();
    const { seconds, ringsOn, draw } = tuneLoop();
    const { context, voices } = fakePaper();
    draw(context);
    expect(voices.map(({ from, until }) => [from, until])).toEqual(
      notes.map(({ at, rings }) => [at, at + rings]),
    );
    expect(voices.every(({ reachesSpeaker }) => reachesSpeaker())).toBe(true);
    expect(Math.max(...voices.map(({ until }) => until))).toBeCloseTo(seconds + ringsOn);
  });
});

describe('music', () => {
  it('renders nothing before it is started, and each loop only once', async () => {
    const { context } = fakeSpeaker();
    const rendered: Loop[] = [];
    const music = createMusic(context, OUTLETS, (loop) => {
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

  it('repeats the tune and the farmyard of this light, each through its own outlet', async () => {
    const { context, sources, playing } = fakeSpeaker();
    const music = createMusic(context, OUTLETS, named);
    music.start();
    expect(music.heard().tune.playing).toBe(false);
    await music.ready();
    expect(playing()).toEqual([
      ['tune', 1],
      ['day', 1],
    ]);
    expect(sources.map(({ outlet }) => outlet)).toEqual(['music', 'sounds']);
    expect(sources.every(({ loop }) => loop)).toBe(true);
    expect(music.heard()).toEqual({ tune: { playing: true, loudness: 1 }, farmyard: 'day' });
  });

  it('changes the farmyard with the light and lets the tune run on', async () => {
    const { context, sources, playing } = fakeSpeaker();
    const music = createMusic(context, OUTLETS, named);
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

  it('halves the tune alone while paused, also when the light changes', async () => {
    const { context, playing } = fakeSpeaker();
    const music = createMusic(context, OUTLETS, named);
    music.start();
    await music.ready();
    music.setPaused(true);
    music.setSky('night');
    expect(playing()).toEqual([
      ['tune', 0.5],
      ['night', 1],
    ]);
    music.setPaused(false);
    expect(playing()[0]).toEqual(['tune', 1]);
  });

  it('stays silent when stopped before it was rendered, and plays when started again', async () => {
    const { context, playing } = fakeSpeaker();
    const music = createMusic(context, OUTLETS, named);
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
    const music = createMusic(context, OUTLETS, (loop) =>
      loop.seconds === tuneLoop().seconds ? Promise.reject(new Error('no memory')) : named(loop),
    );
    music.start();
    await music.ready();
    expect(playing()).toEqual([['day', 1]]);
  });

  it('never plays a second tune over one that failed', async () => {
    const { context, playing, breakDown } = fakeSpeaker();
    const music = createMusic(context, OUTLETS, named);
    music.start();
    await music.ready();
    breakDown(true);
    music.setPaused(true);
    expect(playing()).toEqual([]);
    music.stop();
    music.start();
    expect(playing()).toEqual([]);
    breakDown(false);
    music.setPaused(false);
    expect(playing()).toEqual([
      ['tune', 1],
      ['day', 1],
    ]);
    breakDown(true);
    music.stop();
    expect(playing()).toEqual([]);
  });

  it('is silent without an error when the browser refuses', async () => {
    const refusing = {
      createBufferSource() {
        throw new Error('no sound card');
      },
    } as unknown as AudioContext;
    for (const music of [
      createMusic(refusing, OUTLETS, named),
      createMusic(fakeSpeaker().context, OUTLETS),
    ]) {
      music.start();
      await expect(music.ready()).resolves.toBeUndefined();
      music.setSky('night');
      music.setPaused(true);
      music.stop();
      expect(music.heard()).toMatchObject({ tune: { playing: false }, farmyard: 'none' });
    }
  });
});
