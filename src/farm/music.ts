import type { Sky } from '../logic/hens/daylight';
import { composeTune, type Note, type Voice } from '../logic/hens/tune';
import { farmyardLoop, type Loop } from './farmyard';

export interface Outlets {
  tune: AudioNode;
  farmyard: AudioNode;
}

export interface Heard {
  tune: { playing: boolean; loudness: number };
  farmyard: Sky | 'none';
}

export interface Music {
  ready(): Promise<void>;
  start(): void;
  stop(): void;
  setSky(sky: Sky): void;
  setPaused(paused: boolean): void;
  heard(): Heard;
}

export type Render = (loop: Loop) => Promise<AudioBuffer>;

type Track = 'tune' | Sky;

interface Player {
  source: AudioBufferSourceNode;
  level: GainNode;
}

const TRACKS: readonly Track[] = ['tune', 'day', 'evening', 'night'];
const SAMPLE_RATE = 22050;
const PAUSED_SHARE = 0.5;
const TUNE_SHARE = 0.6;
const FADE_SECONDS = 0.4;
const TURN_SECONDS = 0.05;
const PLUCK_SECONDS = 0.006;
const FADED = 0.0003;

const TIMBRE: Record<Voice, { partials: number[]; bright: number; dull: number }> = {
  string: { partials: [0, 1, 0.42, 0.2, 0.09, 0.05, 0.02], bright: 2600, dull: 500 },
  bass: { partials: [0, 1, 0.3, 0.1], bright: 700, dull: 220 },
};

function drawNote(
  context: BaseAudioContext,
  outlet: AudioNode,
  wave: PeriodicWave,
  { voice, hertz, at, rings, loudness }: Note,
) {
  const string = context.createOscillator();
  const softened = context.createBiquadFilter();
  const level = context.createGain();
  const { bright, dull } = TIMBRE[voice];
  string.setPeriodicWave(wave);
  string.frequency.value = hertz;
  softened.type = 'lowpass';
  softened.frequency.setValueAtTime(bright, at);
  softened.frequency.exponentialRampToValueAtTime(dull, at + rings);
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(loudness, at + PLUCK_SECONDS);
  level.gain.exponentialRampToValueAtTime(FADED, at + rings);
  string.connect(softened).connect(level).connect(outlet);
  string.start(at);
  string.stop(at + rings);
}

export function tuneLoop(): Loop {
  const { seconds, notes } = composeTune();
  return {
    seconds,
    ringsOn: Math.max(...notes.map(({ at, rings }) => at + rings)) - seconds,
    draw(context) {
      const waveOf = (voice: Voice) => {
        const { partials } = TIMBRE[voice];
        return context.createPeriodicWave(
          new Float32Array(partials.length),
          Float32Array.from(partials),
        );
      };
      const waves = { string: waveOf('string'), bass: waveOf('bass') };
      const quieter = context.createGain();
      quieter.gain.value = TUNE_SHARE;
      quieter.connect(context.destination);
      for (const note of notes) drawNote(context, quieter, waves[note.voice], note);
    },
  };
}

export function foldEnding(samples: Float32Array, length: number): Float32Array<ArrayBuffer> {
  const folded = new Float32Array(samples.subarray(0, length));
  samples.subarray(length).forEach((sample, i) => {
    folded[i % length]! += sample;
  });
  return folded;
}

export const renderLoop: Render = async ({ seconds, ringsOn, draw }) => {
  const length = Math.round(seconds * SAMPLE_RATE);
  const context = new OfflineAudioContext(
    1,
    length + Math.ceil(ringsOn * SAMPLE_RATE),
    SAMPLE_RATE,
  );
  draw(context);
  const rendered = await context.startRendering();
  const loop = context.createBuffer(1, length, SAMPLE_RATE);
  loop.copyToChannel(foldEnding(rendered.getChannelData(0), length), 0);
  return loop;
};

export function createMusic(
  context: BaseAudioContext,
  outlets: Outlets,
  render: Render = renderLoop,
): Music {
  const buffers = new Map<Track, AudioBuffer>();
  const players = new Map<Track, Player>();
  let rendering: Promise<void> | null = null;
  let started = false;
  let paused = false;
  let sky: Sky = 'day';

  const wanted = (track: Track) => started && (track === 'tune' || track === sky);
  const loudnessOf = (track: Track) => (track === 'tune' && paused ? PAUSED_SHARE : 1);

  function glide({ gain }: GainNode, to: number, seconds: number) {
    const now = context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(to, now, seconds / 4);
  }

  function begin(track: Track, buffer: AudioBuffer) {
    const source = context.createBufferSource();
    const level = context.createGain();
    players.set(track, { source, level });
    source.buffer = buffer;
    source.loop = true;
    level.gain.value = 0;
    source.connect(level).connect(track === 'tune' ? outlets.tune : outlets.farmyard);
    source.onended = () => level.disconnect();
    source.start();
    glide(level, loudnessOf(track), FADE_SECONDS);
  }

  function end(track: Track, { source, level }: Player) {
    glide(level, 0, FADE_SECONDS);
    source.stop(context.currentTime + FADE_SECONDS * 2);
    players.delete(track);
  }

  function silence(track: Track) {
    const player = players.get(track);
    players.delete(track);
    if (!player) return;
    player.source.loop = false;
    player.level.disconnect();
  }

  function follow(track: Track) {
    const player = players.get(track);
    const buffer = buffers.get(track);
    try {
      if (!wanted(track)) {
        if (player) end(track, player);
      } else if (player) {
        glide(player.level, loudnessOf(track), TURN_SECONDS);
      } else if (buffer) {
        begin(track, buffer);
      }
    } catch {
      silence(track);
    }
  }

  const followAll = () => TRACKS.forEach(follow);

  async function make(track: Track) {
    try {
      buffers.set(track, await render(track === 'tune' ? tuneLoop() : farmyardLoop(track)));
      follow(track);
    } catch {
      buffers.delete(track);
    }
  }

  return {
    ready: () => rendering ?? Promise.resolve(),
    start() {
      started = true;
      rendering ??= Promise.all(TRACKS.map(make)).then(() => {});
      followAll();
    },
    stop() {
      started = false;
      followAll();
    },
    setSky(next) {
      sky = next;
      followAll();
    },
    setPaused(next) {
      paused = next;
      followAll();
    },
    heard: () => ({
      tune: { playing: players.has('tune'), loudness: loudnessOf('tune') },
      farmyard: players.has(sky) ? sky : 'none',
    }),
  };
}
