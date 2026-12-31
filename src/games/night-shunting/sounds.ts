import { Math as PhaserMath, Sound, type Scene } from 'phaser';
import type { Happening } from '../../logic/night-shunting/yard';

export type Sounds = Record<Happening['kind'], () => void>;

interface Shape {
  readonly loudness: number;
  readonly seconds: number;
  readonly wait?: number;
}

const SILENT = 0.001;
const ATTACK_SECONDS = 0.01;

export function createSounds({ sound }: Scene): Sounds {
  const nothing = () => {};
  if (!(sound instanceof Sound.WebAudioSoundManager)) {
    return {
      moved: nothing,
      refused: nothing,
      arrived: nothing,
      announced: nothing,
      trainLeft: nothing,
      full: nothing,
    };
  }
  const { context, destination } = sound;
  const hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
  const grain = new PhaserMath.RandomDataGenerator(['gravel']);
  hiss.getChannelData(0).forEach((_, at, samples) => {
    samples[at] = grain.realInRange(-1, 1);
  });

  const play = (
    source: AudioScheduledSourceNode,
    filter: BiquadFilterOptions,
    { loudness, seconds, wait = 0 }: Shape,
  ) => {
    const start = context.currentTime + wait;
    const volume = context.createGain();
    volume.gain.setValueAtTime(SILENT, start);
    volume.gain.exponentialRampToValueAtTime(loudness, start + ATTACK_SECONDS);
    volume.gain.exponentialRampToValueAtTime(SILENT, start + seconds);
    source.connect(new BiquadFilterNode(context, filter)).connect(volume).connect(destination);
    source.start(start);
    source.stop(start + seconds);
  };
  const noise = (frequency: number, shape: Shape) =>
    play(
      new AudioBufferSourceNode(context, { buffer: hiss }),
      { type: 'bandpass', frequency },
      shape,
    );
  const tone = (type: OscillatorType, from: number, to: number, shape: Shape) => {
    const pitch = new OscillatorNode(context, { type, frequency: from });
    const start = context.currentTime + (shape.wait ?? 0);
    pitch.frequency.setValueAtTime(from, start);
    pitch.frequency.exponentialRampToValueAtTime(to, start + shape.seconds);
    play(pitch, { type: 'lowpass', frequency: 900 }, shape);
  };

  return {
    moved() {
      noise(1900, { loudness: 0.5, seconds: 0.05 });
      noise(1300, { loudness: 0.5, seconds: 0.06, wait: 0.12 });
    },
    refused: () => tone('sine', 130, 70, { loudness: 0.5, seconds: 0.16 }),
    arrived: () => noise(320, { loudness: 0.7, seconds: 0.4 }),
    announced: nothing,
    trainLeft() {
      tone('sawtooth', 311, 311, { loudness: 0.16, seconds: 0.35 });
      tone('sawtooth', 392, 392, { loudness: 0.16, seconds: 0.55, wait: 0.16 });
    },
    full: () => tone('triangle', 240, 70, { loudness: 0.35, seconds: 0.8 }),
  };
}
