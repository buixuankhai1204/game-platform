import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createSounds, SOUND_NAMES, type Audio } from '../../../src/farm/sound';

interface Started {
  buffer: unknown;
  loop: boolean;
  gain: { level: number } | null;
  stopped: boolean;
  onended?: () => void;
}

function fakeAudio(load: Audio['load'] = async (url) => new Response(url), allowed = true) {
  const started: Started[] = [];
  const createGain = () => {
    const node = {
      level: 1,
      gain: {
        set value(to: number) {
          node.level = to;
        },
        cancelScheduledValues() {},
        setTargetAtTime(to: number) {
          node.level = to;
        },
      },
      connect: (next: unknown) => next,
      disconnect() {},
    };
    return node;
  };
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => {
      if (!allowed) throw new Error('not allowed');
      context.state = 'running';
    }),
    suspend: vi.fn(async () => {
      context.state = 'suspended';
    }),
    createGain,
    createDynamicsCompressor: () => ({
      threshold: {},
      knee: {},
      ratio: {},
      attack: {},
      release: {},
      connect: (next: unknown) => next,
    }),
    createBufferSource: () => {
      const source = {
        buffer: '',
        loop: false,
        stopped: false,
        gain: null as Started['gain'],
        connect(next: Started['gain']) {
          source.gain = next;
          return next;
        },
        start: () => started.push(source),
        stop() {
          source.stopped = true;
        },
      };
      return source;
    },
  };
  const speaker = vi.fn(() => context);
  const audio = {
    load,
    decoder: () => ({
      decodeAudioData: async (bytes: ArrayBuffer) => new TextDecoder().decode(bytes),
    }),
    speaker,
    render: async () => 'loop',
  } as unknown as Audio;
  const shorts = () => started.filter(({ loop }) => !loop);
  const heard = () =>
    shorts()
      .filter(({ stopped }) => !stopped)
      .map(({ buffer }) => String(buffer).split('/').pop());
  return { audio, context, speaker, started, shorts, heard };
}

async function loadedSounds(audio: Audio) {
  const sounds = createSounds(audio);
  await sounds.ready;
  return sounds;
}

type Request = 'resume' | 'suspend';

function answerLater(context: ReturnType<typeof fakeAudio>['context'], refused?: Request) {
  const answer = (request: Request, state: string) => async () => {
    await settled();
    if (request === refused) throw new Error('refused');
    context.state = state;
  };
  Object.assign(context, {
    resume: answer('resume', 'running'),
    suspend: answer('suspend', 'suspended'),
  });
}

const settled = () => new Promise((done) => setTimeout(done));

describe('sounds', () => {
  it('are asked for where the files are served from', async () => {
    const asked: string[] = [];
    const { audio } = fakeAudio(async (url) => {
      asked.push(url);
      return new Response('x');
    });
    await loadedSounds(audio);
    expect(asked).toEqual(SOUND_NAMES.map((name) => `assets/audio/${name}.wav`));
    for (const url of asked) expect(existsSync(`public/${url}`), url).toBe(true);
  });

  it('play on in silence when a file cannot be loaded', async () => {
    for (const load of [
      () => Promise.reject(new Error('blocked')),
      async () => new Response('', { status: 404 }),
    ]) {
      const { audio, started } = fakeAudio(load);
      const sounds = await loadedSounds(audio);
      sounds.play('pick');
      expect(started).toEqual([]);
      expect(sounds.last()).toBe('pick');
    }
  });

  it('overlap, each with its own file, and are all cut off when stopped', async () => {
    const { audio, heard } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.unlock();
    await settled();
    for (const name of SOUND_NAMES) sounds.play(name);
    sounds.play('pick');
    expect(heard()).toEqual([...SOUND_NAMES, 'pick'].map((name) => `${name}.wav`));
    sounds.stop();
    expect(heard()).toEqual([]);
  });

  it('are forgotten once they have ended', async () => {
    const { audio, shorts } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.play('win');
    shorts()[0]!.onended!();
    sounds.stop();
    expect(shorts()[0]!.stopped).toBe(false);
  });

  it('do not pile up while the browser holds the speaker back', async () => {
    const { audio, heard } = fakeAudio(undefined, false);
    const sounds = await loadedSounds(audio);
    sounds.play('pick');
    await settled();
    sounds.play('pick');
    sounds.play('win');
    expect(heard()).toEqual(['win.wav']);
  });

  it('share one speaker with the music, opened by the first press', async () => {
    const { audio, speaker, started } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.setSky('day');
    sounds.setPaused(false);
    sounds.setVolumes({ music: 5, effects: 5 });
    sounds.setHidden(true);
    sounds.setHidden(false);
    expect(speaker).not.toHaveBeenCalled();
    sounds.unlock();
    await settled();
    sounds.unlock();
    sounds.play('pick');
    expect(speaker).toHaveBeenCalledOnce();
    expect(started.map(({ loop }) => loop)).toEqual([true, true, false]);
  });

  it('are as loud as the volumes say, at once', async () => {
    const { audio, shorts } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.setSky('evening');
    sounds.setVolumes({ music: 4, effects: 6 });
    sounds.unlock();
    await settled();
    sounds.play('pick');
    expect(shorts()[0]!.gain!.level).toBe(0.6);
    expect(sounds.heard()).toEqual({
      music: { playing: true, loudness: 0.4 },
      farmyard: 'evening',
    });
    sounds.setPaused(true);
    sounds.setVolumes({ music: 8, effects: 3 });
    expect(shorts()[0]!.gain!.level).toBe(0.3);
    expect(sounds.heard().music.loudness).toBe(0.4);
    sounds.setVolumes({ music: 0, effects: 0 });
    expect(sounds.heard()).toEqual({ music: { playing: false, loudness: 0 }, farmyard: 'none' });
  });

  it('fall silent in a hidden tab, and the music goes on when it is seen again', async () => {
    const { audio, context, heard } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.setSky('night');
    sounds.unlock();
    await settled();
    sounds.play('win');
    sounds.setHidden(true);
    expect(context.state).toBe('suspended');
    expect(sounds.heard().farmyard).toBe('none');
    sounds.unlock();
    sounds.play('pick');
    expect(context.state).toBe('suspended');
    expect(heard()).toEqual([]);
    sounds.setMuted(true);
    sounds.setHidden(false);
    expect(context.state).toBe('suspended');
    sounds.setMuted(false);
    expect(context.state).toBe('running');
    expect(sounds.heard()).toMatchObject({ music: { playing: true }, farmyard: 'night' });
  });

  it.each(['setHidden', 'setMuted'] as const)(
    'go on after a quick %s and back, though the speaker answers later',
    async (turn) => {
      for (const refused of [undefined, 'suspend'] as const) {
        const { audio, context } = fakeAudio();
        answerLater(context, refused);
        const sounds = await loadedSounds(audio);
        sounds.setSky('day');
        sounds.unlock();
        await settled();
        await settled();
        expect(context.state).toBe('running');
        sounds[turn](true);
        sounds[turn](false);
        await settled();
        await settled();
        expect(context.state).toBe('running');
        expect(sounds.heard()).toMatchObject({ music: { playing: true }, farmyard: 'day' });
        sounds[turn](true);
        sounds[turn](false);
        sounds[turn](true);
        await settled();
        await settled();
        expect(context.state).toBe(refused ? 'running' : 'suspended');
        expect(sounds.heard()).toMatchObject({ music: { playing: false }, farmyard: 'none' });
      }
    },
  );

  it('ask again at the next press when the speaker refused to go on', async () => {
    const { audio, context } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.unlock();
    await settled();
    answerLater(context, 'resume');
    sounds.setHidden(true);
    sounds.setHidden(false);
    await settled();
    await settled();
    expect(context.state).toBe('suspended');
    answerLater(context);
    sounds.unlock();
    await settled();
    await settled();
    expect(context.state).toBe('running');
  });

  it('close a speaker they cannot use, and open no other', async () => {
    const { audio } = fakeAudio();
    let closed = 0;
    const close = async () => {
      closed++;
      throw new Error('closed already');
    };
    const speaker = vi.fn(() => ({ state: 'running', close }) as unknown as AudioContext);
    const sounds = await loadedSounds({ ...audio, speaker });
    sounds.unlock();
    sounds.unlock();
    sounds.play('pick');
    sounds.setHidden(true);
    sounds.setHidden(false);
    await settled();
    expect(speaker).toHaveBeenCalledOnce();
    expect(closed).toBe(1);
  });

  it('open no speaker while muted, and play once sound is back', async () => {
    const { audio, heard, speaker } = fakeAudio();
    const sounds = await loadedSounds(audio);
    sounds.setMuted(true);
    sounds.unlock();
    sounds.play('win');
    expect(speaker).not.toHaveBeenCalled();
    sounds.setMuted(false);
    sounds.play('lose');
    expect(heard()).toEqual(['lose.wav']);
  });

  it('never stop the game when no speaker can be opened or it fails', async () => {
    const { audio } = fakeAudio();
    const none = () => {
      throw new Error('no audio device');
    };
    const broken = () => ({ state: 'running' }) as unknown as AudioContext;
    for (const speaker of [none, broken]) {
      const sounds = await loadedSounds({ ...audio, speaker });
      sounds.setSky('day');
      sounds.unlock();
      sounds.play('pick');
      sounds.setPaused(true);
      sounds.setVolumes({ music: 1, effects: 1 });
      sounds.setHidden(true);
      sounds.setMuted(true);
      sounds.stop();
      expect(sounds.heard()).toEqual({ music: { playing: false, loudness: 0 }, farmyard: 'none' });
    }
  });
});
