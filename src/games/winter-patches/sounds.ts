import { Sound, type Scene } from 'phaser';
import type { Happening } from '../../logic/winter-patches/turn';

export interface Sounds {
  happened(type: Happening['type']): void;
  end(): void;
}

const SILENT = 0.001;
const NOISE_SECONDS = 0.3;

export function createSounds({ sound }: Scene): Sounds {
  if (!(sound instanceof Sound.WebAudioSoundManager)) {
    return { happened: () => {}, end: () => {} };
  }
  const { context, destination } = sound;
  const rustle = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  rustle.getChannelData(0).forEach((_, at, samples) => {
    samples[at] = Math.sin(at * at);
  });

  const fading = (loudness: number, start: number, end: number) => {
    const volume = context.createGain();
    volume.gain.setValueAtTime(loudness, start);
    volume.gain.exponentialRampToValueAtTime(SILENT, end);
    volume.connect(destination);
    return volume;
  };
  const cloth = (from: number, to: number, loudness: number, seconds: number, wait = 0) => {
    const start = context.currentTime + wait;
    const noise = context.createBufferSource();
    const band = context.createBiquadFilter();
    noise.buffer = rustle;
    band.type = 'bandpass';
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, start + seconds);
    noise.connect(band).connect(fading(loudness, start, start + seconds));
    noise.start(start);
    noise.stop(start + seconds);
  };
  const tone = (from: number, to: number, loudness: number, seconds: number, wait = 0) => {
    const start = context.currentTime + wait;
    const pitch = context.createOscillator();
    pitch.type = 'triangle';
    pitch.frequency.setValueAtTime(from, start);
    pitch.frequency.exponentialRampToValueAtTime(to, start + seconds);
    pitch.connect(fading(loudness, start, start + seconds));
    pitch.start(start);
    pitch.stop(start + seconds);
  };

  const sounds: Partial<Record<Happening['type'], () => void>> = {
    laid: () => cloth(420, 260, 0.7, 0.09),
    refused: () => tone(120, 75, 0.35, 0.11),
    finished() {
      for (const wait of [0.05, 0.13]) cloth(3200, 5200, 0.4, 0.05, wait);
      tone(523, 530, 0.16, 0.16, 0.12);
      tone(784, 794, 0.16, 0.28, 0.24);
    },
    loosened: () => cloth(700, 4200, 0.45, 0.26, 0.14),
    knot: () => tone(196, 185, 0.3, 0.35, 0.1),
  };
  return {
    happened: (type) => sounds[type]?.(),
    end: () => tone(330, 98, 0.22, 0.8, 0.3),
  };
}
