import { Sound, type Scene } from 'phaser';
import type { Happening } from '../../logic/before-noon/round';

export interface Sounds {
  react(happened: readonly Happening[]): void;
  end(): void;
}

const SILENT = 0.001;
const SHIMMER = [1320, 1760, 2340];
const DRIPS = [0.05, 0.15];
const CRUNCHES = [0, 0.06, 0.11, 0.18];
const TRICKLE = [0.45, 0.58, 0.68, 0.82, 0.93];

export function createSounds({ sound }: Scene): Sounds {
  if (!(sound instanceof Sound.WebAudioSoundManager)) return { react: () => {}, end: () => {} };
  const { context, destination } = sound;
  const rustle = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
  rustle.getChannelData(0).forEach((_, at, samples) => {
    samples[at] = Math.sin(at * at);
  });

  const swelling = (loudness: number, start: number, peak: number, end: number) => {
    const volume = context.createGain();
    volume.gain.setValueAtTime(SILENT, start);
    volume.gain.exponentialRampToValueAtTime(loudness, peak);
    volume.gain.exponentialRampToValueAtTime(SILENT, end);
    volume.connect(destination);
    return volume;
  };
  const noise = (
    { from, to, loudness, seconds }: Record<'from' | 'to' | 'loudness' | 'seconds', number>,
    wait = 0,
  ) => {
    const start = context.currentTime + wait;
    const end = start + seconds;
    const source = context.createBufferSource();
    const band = context.createBiquadFilter();
    source.buffer = rustle;
    band.type = 'bandpass';
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, end);
    source.connect(band).connect(swelling(loudness, start, start + 0.01, end));
    source.start(start);
    source.stop(end);
  };
  const tone = (from: number, to: number, loudness: number, seconds: number, wait = 0) => {
    const start = context.currentTime + wait;
    const end = start + seconds;
    const pitch = context.createOscillator();
    pitch.frequency.setValueAtTime(from, start);
    pitch.frequency.exponentialRampToValueAtTime(to, end);
    pitch.connect(swelling(loudness, start, start + seconds / 4, end));
    pitch.start(start);
    pitch.stop(end);
  };
  const drip = (wait: number) => tone(620, 1180, 0.16, 0.07, wait);

  return {
    react(happened) {
      for (const happening of happened) {
        if (happening.kind === 'announced')
          SHIMMER.forEach((pitch, nth) => tone(pitch, pitch * 1.06, 0.035, 0.28, nth * 0.06));
        if (happening.kind === 'patch')
          for (const wait of CRUNCHES)
            noise({ from: 1500, to: 700, loudness: 0.5, seconds: 0.05 }, wait);
        if (happening.kind !== 'struck') continue;
        noise({ from: 2600, to: 1100, loudness: 0.3, seconds: 0.22 });
        if (happening.lost > 0) DRIPS.forEach(drip);
      }
    },
    end() {
      tone(392, 98, 0.2, 0.7);
      TRICKLE.forEach(drip);
    },
  };
}
