import { Sound, type Scene } from 'phaser';

export interface Sounds {
  notches(turned: number): void;
  freed(): void;
  beat(): void;
  end(): void;
}

const MOST_TICKS = 3;
const BETWEEN_TICKS = 0.035;
const SILENT = 0.001;
const FLUTTER_BEATS = [0, 0.05, 0.1, 0.15, 0.2, 0.25];

export function createSounds({ sound }: Scene): Sounds {
  if (!(sound instanceof Sound.WebAudioSoundManager)) {
    const nothing = () => {};
    return { notches: nothing, freed: nothing, beat: nothing, end: nothing };
  }
  const { context, destination } = sound;
  const rustle = context.createBuffer(1, context.sampleRate / 20, context.sampleRate);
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
  const paper = (pitch: number, loudness: number, seconds: number, wait = 0) => {
    const start = context.currentTime + wait;
    const noise = context.createBufferSource();
    const band = context.createBiquadFilter();
    noise.buffer = rustle;
    band.type = 'bandpass';
    band.frequency.value = pitch;
    noise.connect(band).connect(fading(loudness, start, start + seconds));
    noise.start(start);
    noise.stop(start + seconds);
  };
  const tone = (from: number, to: number, loudness: number, seconds: number, wait = 0) => {
    const start = context.currentTime + wait;
    const pitch = context.createOscillator();
    pitch.frequency.setValueAtTime(from, start);
    pitch.frequency.exponentialRampToValueAtTime(to, start + seconds);
    pitch.connect(fading(loudness, start, start + seconds));
    pitch.start(start);
    pitch.stop(start + seconds);
  };

  return {
    notches(turned) {
      for (let tick = 0; tick < Math.min(MOST_TICKS, turned); tick++)
        paper(2600, 0.5, 0.03, tick * BETWEEN_TICKS);
    },
    freed() {
      for (const wait of FLUTTER_BEATS) paper(900, 0.35, 0.04, wait);
      tone(587, 600, 0.15, 0.16);
      tone(880, 900, 0.15, 0.3, 0.12);
    },
    beat: () => tone(190, 130, 0.14, 0.12),
    end: () => tone(330, 82, 0.2, 0.8),
  };
}
