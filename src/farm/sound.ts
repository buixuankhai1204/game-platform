import type { Sky } from '../logic/hens/daylight';
import type { Save } from '../logic/hens/save';
import { createMusic, type Heard, type Music, type Outlets, type Render } from './music';

export const SOUND_NAMES = ['pick', 'win', 'lose', 'stone', 'gust', 'bird', 'press'] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

export type Volumes = Pick<Save, 'music' | 'effects'>;

export interface Sounds {
  ready: Promise<void>;
  unlock(): void;
  play(name: SoundName): void;
  stop(): void;
  setMuted(muted: boolean): void;
  setHidden(hidden: boolean): void;
  setVolumes(volumes: Volumes): void;
  setSky(sky: Sky): void;
  setPaused(paused: boolean): void;
  muted(): boolean;
  last(): SoundName | null;
  heard(): { music: Heard['tune']; farmyard: Heard['farmyard'] };
}

export interface Audio {
  load(url: string): Promise<Response>;
  decoder(): BaseAudioContext;
  speaker(): AudioContext;
  render?: Render;
}

export interface Desk {
  outlets: Outlets;
  shorts: AudioNode;
  setVolumes(volumes: Volumes): void;
}

const LOUDEST = 10;
const TURN_SECONDS = 0.02;
const LIMIT = { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.15 };
const MAKE_UP_SHARE = 0.6;
const MAKE_UP_DECIBELS = -LIMIT.threshold * (1 - 1 / LIMIT.ratio) * MAKE_UP_SHARE;

const inBrowser: Audio = {
  load: (url) => fetch(url),
  decoder: () => new OfflineAudioContext(1, 1, 22050),
  speaker: () => new AudioContext(),
};

const shareOf = (volume: number) => volume / LOUDEST;

export function createDesk(context: BaseAudioContext, volumes: Volumes): Desk {
  const music = context.createGain();
  const effects = context.createGain();
  const limiter = context.createDynamicsCompressor();
  const withoutMakeUp = context.createGain();
  music.gain.value = shareOf(volumes.music);
  effects.gain.value = shareOf(volumes.effects);
  limiter.threshold.value = LIMIT.threshold;
  limiter.knee.value = LIMIT.knee;
  limiter.ratio.value = LIMIT.ratio;
  limiter.attack.value = LIMIT.attack;
  limiter.release.value = LIMIT.release;
  withoutMakeUp.gain.value = 10 ** (-MAKE_UP_DECIBELS / 20);
  music.connect(limiter);
  effects.connect(limiter);
  limiter.connect(withoutMakeUp).connect(context.destination);
  const turn = ({ gain }: GainNode, volume: number) =>
    gain.setTargetAtTime(shareOf(volume), context.currentTime, TURN_SECONDS);
  return {
    outlets: { tune: music, farmyard: effects },
    shorts: effects,
    setVolumes(next) {
      turn(music, next.music);
      turn(effects, next.effects);
    },
  };
}

export function createSounds(audio: Audio = inBrowser): Sounds {
  const buffers = new Map<SoundName, AudioBuffer>();
  const playing = new Set<AudioBufferSourceNode>();
  let opened: { speaker: AudioContext; desk: Desk; music: Music } | null = null;
  let unusable = false;
  let pressed = false;
  let muted = false;
  let hidden = false;
  let paused = false;
  let sky: Sky | null = null;
  let volumes: Volumes = { music: LOUDEST, effects: LOUDEST };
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

  function openUp() {
    const speaker = audio.speaker();
    try {
      const desk = createDesk(speaker, volumes);
      const music = createMusic(speaker, desk.outlets, audio.render);
      music.setPaused(paused);
      begin(music);
      return { speaker, desk, music };
    } catch {
      unusable = true;
      speaker.close().catch(() => {});
      return null;
    }
  }

  function begin(music: Music) {
    if (!sky) return;
    music.setSky(sky);
    music.start();
  }

  function follow() {
    const allowed = pressed && !muted && !hidden;
    try {
      if (allowed && !unusable) opened ??= openUp();
      const speaker = opened?.speaker;
      const asked = allowed ? speaker?.resume() : speaker?.suspend();
      asked?.catch(() => {});
    } catch {
      return null;
    }
    return allowed ? opened : null;
  }

  function stop() {
    for (const source of playing) source.stop();
    playing.clear();
  }

  function unlock() {
    pressed = true;
    return follow();
  }

  return {
    ready: Promise.all(SOUND_NAMES.map(read)).then(() => {}),
    unlock() {
      unlock();
    },
    play(name) {
      last = name;
      const buffer = buffers.get(name);
      const out = buffer && unlock();
      if (!out) return;
      if (out.speaker.state !== 'running') stop();
      try {
        const source = out.speaker.createBufferSource();
        source.buffer = buffer;
        source.connect(out.desk.shorts);
        source.onended = () => playing.delete(source);
        source.start();
        playing.add(source);
      } catch {
        return;
      }
    },
    stop,
    setMuted(next) {
      muted = next;
      if (muted) stop();
      follow();
    },
    setHidden(next) {
      hidden = next;
      if (hidden) stop();
      follow();
    },
    setVolumes(next) {
      volumes = { music: next.music, effects: next.effects };
      opened?.desk.setVolumes(volumes);
    },
    setSky(next) {
      sky = next;
      if (opened) begin(opened.music);
    },
    setPaused(next) {
      paused = next;
      opened?.music.setPaused(next);
    },
    muted: () => muted,
    last: () => last,
    heard() {
      const running = !muted && !hidden && opened?.speaker.state === 'running';
      const made = running ? opened!.music.heard() : null;
      const playing = !!made?.tune.playing && volumes.music > 0;
      return {
        music: { playing, loudness: playing ? made!.tune.loudness * shareOf(volumes.music) : 0 },
        farmyard: made && volumes.effects > 0 ? made.farmyard : 'none',
      };
    },
  };
}
