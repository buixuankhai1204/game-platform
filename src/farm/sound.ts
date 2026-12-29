export const SOUND_NAMES = ['pick', 'win', 'lose', 'stone', 'gust', 'bird'] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

export interface Sounds {
  ready: Promise<void>;
  unlock(): void;
  play(name: SoundName): void;
  stop(): void;
  setMuted(muted: boolean): void;
  muted(): boolean;
  last(): SoundName | null;
}

export interface Audio {
  load(url: string): Promise<Response>;
  decoder(): BaseAudioContext;
  speaker(): AudioContext;
}

const inBrowser: Audio = {
  load: (url) => fetch(url),
  decoder: () => new OfflineAudioContext(1, 1, 22050),
  speaker: () => new AudioContext(),
};

export function createSounds(audio: Audio = inBrowser): Sounds {
  const buffers = new Map<SoundName, AudioBuffer>();
  let speaker: AudioContext | null = null;
  let playing: AudioBufferSourceNode | null = null;
  let muted = false;
  let last: SoundName | null = null;

  async function read(name: SoundName) {
    try {
      const response = await audio.load(`assets/audio/${name}.wav`);
      if (!response.ok) return;
      buffers.set(name, await audio.decoder().decodeAudioData(await response.arrayBuffer()));
    } catch {
      buffers.delete(name);
    }
  }

  function awake(): AudioContext | null {
    try {
      speaker ??= audio.speaker();
      if (speaker.state !== 'running') speaker.resume().catch(() => {});
      return speaker;
    } catch {
      return null;
    }
  }

  function stop() {
    playing?.stop();
    playing = null;
  }

  return {
    ready: Promise.all(SOUND_NAMES.map(read)).then(() => {}),
    unlock() {
      if (!muted) awake();
    },
    play(name) {
      last = name;
      const buffer = buffers.get(name);
      const context = muted || !buffer ? null : awake();
      if (!context || !buffer) return;
      stop();
      try {
        playing = context.createBufferSource();
        playing.buffer = buffer;
        playing.connect(context.destination);
        playing.start();
      } catch {
        playing = null;
      }
    },
    stop,
    setMuted(next) {
      muted = next;
      if (muted) stop();
    },
    muted: () => muted,
    last: () => last,
  };
}
