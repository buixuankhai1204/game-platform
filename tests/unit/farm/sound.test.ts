import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createSounds, SOUND_NAMES, type Audio } from '../../../src/farm/sound';

function fakeAudio(load: Audio['load']) {
  const started = vi.fn();
  const stopped = vi.fn();
  const resume = vi.fn(() => Promise.reject(new Error('not allowed')));
  const speaker = vi.fn(() => ({
    state: 'suspended',
    resume,
    createBufferSource: () => ({
      buffer: '',
      connect() {},
      start() {
        started(this.buffer);
      },
      stop: stopped,
    }),
  }));
  const audio = {
    load,
    decoder: () => ({
      decodeAudioData: async (bytes: ArrayBuffer) => new TextDecoder().decode(bytes),
    }),
    speaker,
  } as unknown as Audio;
  return { audio, started, stopped, speaker, resume };
}

describe('sounds', () => {
  it('are asked for where the files are served from', async () => {
    const asked: string[] = [];
    const { audio } = fakeAudio(async (url) => {
      asked.push(url);
      return new Response('x');
    });
    await createSounds(audio).ready;
    expect(asked.map((url) => url.split('/').pop())).toEqual([
      'pick.wav',
      'win.wav',
      'lose.wav',
      'stone.wav',
      'gust.wav',
      'bird.wav',
    ]);
    for (const url of asked) expect(existsSync(`public/${url}`), url).toBe(true);
  });

  it('play on in silence when a file cannot be loaded', async () => {
    for (const load of [
      () => Promise.reject(new Error('blocked')),
      async () => new Response('', { status: 404 }),
    ]) {
      const { audio, started } = fakeAudio(load);
      const sounds = createSounds(audio);
      await sounds.ready;
      sounds.play('pick');
      expect(started).not.toHaveBeenCalled();
      expect(sounds.last()).toBe('pick');
    }
  });

  it('each play their own file', async () => {
    const { audio, started } = fakeAudio(async (url) => new Response(url));
    const sounds = createSounds(audio);
    await sounds.ready;
    for (const name of SOUND_NAMES) {
      sounds.play(name);
      expect(started).toHaveBeenLastCalledWith(`assets/audio/${name}.wav`);
    }
  });

  it('wake the speaker on a press, before anything is played', () => {
    const { audio, speaker, resume } = fakeAudio(async () => new Response('x'));
    createSounds(audio).unlock();
    expect(speaker).toHaveBeenCalledOnce();
    expect(resume).toHaveBeenCalledOnce();
  });

  it('never stop the game when no speaker can be opened', async () => {
    const { audio } = fakeAudio(async () => new Response('x'));
    const sounds = createSounds({
      ...audio,
      speaker: () => {
        throw new Error('no audio device');
      },
    });
    await sounds.ready;
    expect(() => sounds.unlock()).not.toThrow();
    expect(() => sounds.play('pick')).not.toThrow();
  });

  it('are cut off when stopped', async () => {
    const { audio, stopped } = fakeAudio(async () => new Response('x'));
    const sounds = createSounds(audio);
    await sounds.ready;
    sounds.play('win');
    sounds.stop();
    expect(stopped).toHaveBeenCalledOnce();
  });

  it('never stop the game when the speaker fails', async () => {
    const { audio } = fakeAudio(async () => new Response('x'));
    const broken = {
      state: 'running',
      createBufferSource: () => {
        throw new Error('no sound card');
      },
    } as unknown as AudioContext;
    const sounds = createSounds({ ...audio, speaker: () => broken });
    await sounds.ready;
    expect(() => sounds.play('pick')).not.toThrow();
  });

  it('open no speaker while muted, and play once sound is back', async () => {
    const { audio, started, speaker } = fakeAudio(async () => new Response('x'));
    const sounds = createSounds(audio);
    await sounds.ready;
    sounds.setMuted(true);
    sounds.unlock();
    sounds.play('win');
    expect(speaker).not.toHaveBeenCalled();
    sounds.setMuted(false);
    sounds.play('lose');
    expect(started).toHaveBeenCalledOnce();
  });
});
