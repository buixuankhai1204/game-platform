import { describe, expect, it, vi } from 'vitest';
import { createSounds, type Audio } from '../../../src/farm/sound';

function fakeAudio(load: Audio['load']) {
  const started = vi.fn();
  const speaker = vi.fn(() => ({
    state: 'suspended',
    resume: () => Promise.reject(new Error('not allowed')),
    createBufferSource: () => ({ connect() {}, start: started, stop() {} }),
  }));
  const audio = {
    load,
    decoder: () => ({ decodeAudioData: async () => ({}) }),
    speaker,
  } as unknown as Audio;
  return { audio, started, speaker };
}

describe('sounds', () => {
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
