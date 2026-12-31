import { Math as PhaserMath, Sound, type Scene } from 'phaser';
import type { Happening } from '../../logic/low-tide/beach';
import { WAVE_MS } from '../../logic/low-tide/round';

interface Tone {
  from: number;
  to: number;
  seconds: number;
  after?: number;
  wave?: OscillatorType;
}

const TONES: Record<Exclude<Happening['type'], 'wave'>, Tone[]> = {
  picked: [{ from: 1500, to: 700, seconds: 0.06, wave: 'triangle' }],
  refused: [{ from: 140, to: 70, seconds: 0.14, wave: 'triangle' }],
  fromPocket: [],
  jarFull: [
    { from: 523, to: 523, seconds: 0.18, after: 0.08 },
    { from: 784, to: 784, seconds: 0.32, after: 0.2 },
  ],
  lost: [{ from: 330, to: 80, seconds: 0.7 }],
};
const TONE_LOUDNESS = 0.2;
const WATER_LOUDNESS = 0.25;
const WATER_SECONDS = (WAVE_MS / 1000) * 2;
const SILENCE = 0.001;

export function playSounds({ sound }: Scene, happened: readonly Happening[]) {
  if (!(sound instanceof Sound.WebAudioSoundManager)) return;
  const { context, destination } = sound;
  for (const { type } of happened) {
    if (type === 'wave') playWater(context, destination);
    else for (const tone of TONES[type]) playTone(context, destination, tone);
  }
}

function playTone(context: AudioContext, output: AudioNode, tone: Tone) {
  const { from, to, seconds, after = 0, wave = 'sine' } = tone;
  const start = context.currentTime + after;
  const end = start + seconds;
  const source = context.createOscillator();
  source.type = wave;
  source.frequency.value = from;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, end);
  const volume = context.createGain();
  volume.gain.setValueAtTime(TONE_LOUDNESS, start);
  volume.gain.exponentialRampToValueAtTime(SILENCE, end);
  source.connect(volume).connect(output);
  source.start(start);
  source.stop(end);
}

function playWater(context: AudioContext, output: AudioNode) {
  const start = context.currentTime;
  const crest = start + WATER_SECONDS / 3;
  const end = start + WATER_SECONDS;
  const hiss = new PhaserMath.RandomDataGenerator(['water']);
  const buffer = context.createBuffer(1, context.sampleRate * WATER_SECONDS, context.sampleRate);
  const samples = buffer.getChannelData(0);
  samples.forEach((_, at) => (samples[at] = hiss.realInRange(-1, 1)));
  const source = context.createBufferSource();
  source.buffer = buffer;
  const muffled = context.createBiquadFilter();
  muffled.type = 'lowpass';
  muffled.frequency.setValueAtTime(300, start);
  muffled.frequency.exponentialRampToValueAtTime(1600, crest);
  muffled.frequency.exponentialRampToValueAtTime(300, end);
  const volume = context.createGain();
  volume.gain.setValueAtTime(SILENCE, start);
  volume.gain.exponentialRampToValueAtTime(WATER_LOUDNESS, crest);
  volume.gain.exponentialRampToValueAtTime(SILENCE, end);
  source.connect(muffled).connect(volume).connect(output);
  source.start(start);
}
