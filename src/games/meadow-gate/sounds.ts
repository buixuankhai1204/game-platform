import { Math as PhaserMath, Sound, type Scene } from 'phaser';
import type { Heard } from '../../logic/meadow-gate/showing';

interface Tone {
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly after?: number;
  readonly wave?: OscillatorType;
  readonly loudness?: number;
}

const SEMITONE = 2 ** (1 / 12);
const PLUCK = 523;
const SILENCE = 0.001;
const RUSTLE = { seconds: 0.32, loudness: 0.22, low: 1400, high: 3600 };
const TONES: Record<Exclude<Heard['what'], 'took' | 'row'> | 'over', readonly Tone[]> = {
  waits: [
    { from: 185, to: 175, seconds: 0.4, wave: 'sawtooth', loudness: 0.07 },
    { from: 190, to: 181, seconds: 0.4, wave: 'sawtooth', loudness: 0.07 },
  ],
  home: [
    { from: 784, to: 784, seconds: 0.12 },
    { from: 1175, to: 1175, seconds: 0.26, after: 0.09 },
  ],
  lost: [],
  over: [{ from: 392, to: 98, seconds: 0.7, wave: 'triangle' }],
};

export function playSound({ sound }: Scene, what: Heard['what'] | 'over', nthOfBee = 0) {
  if (!(sound instanceof Sound.WebAudioSoundManager)) return;
  const { context, destination } = sound;
  if (what === 'row') {
    playRustle(context, destination);
  } else if (what === 'took') {
    const from = PLUCK * SEMITONE ** (nthOfBee * 2);
    playTone(context, destination, { from, to: from * 0.98, seconds: 0.16, wave: 'triangle' });
  } else {
    for (const tone of TONES[what]) playTone(context, destination, tone);
  }
}

function playTone(context: AudioContext, output: AudioNode, tone: Tone) {
  const { from, to, seconds, after = 0, wave = 'sine', loudness = 0.2 } = tone;
  const start = context.currentTime + after;
  const end = start + seconds;
  const source = context.createOscillator();
  source.type = wave;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, end);
  source.connect(fade(context, loudness, start, end)).connect(output);
  source.start(start);
  source.stop(end);
}

function playRustle(context: AudioContext, output: AudioNode) {
  const { seconds, loudness, low, high } = RUSTLE;
  const start = context.currentTime;
  const end = start + seconds;
  const leaves = new PhaserMath.RandomDataGenerator(['leaves']);
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const samples = buffer.getChannelData(0);
  samples.forEach((_, at) => (samples[at] = leaves.realInRange(-1, 1)));
  const source = context.createBufferSource();
  source.buffer = buffer;
  const dry = context.createBiquadFilter();
  dry.type = 'bandpass';
  dry.frequency.setValueAtTime(low, start);
  dry.frequency.exponentialRampToValueAtTime(high, end);
  source
    .connect(dry)
    .connect(fade(context, loudness, start, end))
    .connect(output);
  source.start(start);
}

function fade(context: AudioContext, loudness: number, start: number, end: number) {
  const volume = context.createGain();
  volume.gain.setValueAtTime(loudness, start);
  volume.gain.exponentialRampToValueAtTime(SILENCE, end);
  return volume;
}
