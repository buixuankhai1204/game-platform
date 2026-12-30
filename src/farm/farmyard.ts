import type { Sky } from '../logic/hens/daylight';
import { chances } from '../logic/hens/planting';
import { farmyardOf, type FarmyardSound } from '../logic/hens/tune';

export interface Loop {
  seconds: number;
  ringsOn: number;
  draw(context: BaseAudioContext): void;
}

interface Chirp {
  at: number;
  from: number;
  to: number;
  lasts: number;
  loudness: number;
}

interface Cricket {
  hertz: number;
  every: number;
  after: number;
  pulses: number;
  loudness: number;
}

const SECONDS: Record<Sky, number> = { day: 12, evening: 10, night: 9 };
const RINGS_ON = 1.5;
const RISES = 0.012;
const PULSE = 0.018;
const PULSE_EVERY = 0.034;
const BREEZE = { loudness: 0.16, swell: 0.07, hertz: 420 };
const CURVE_STEPS = 64;
const BREEZE_SEED = 87;

const trill = (at: number, hertz: number, times: number, loudness: number): Chirp[] =>
  Array.from({ length: times }, (_, i) => ({
    at: at + i * 0.11,
    from: hertz * (1 + 0.04 * (i % 2)),
    to: hertz * 0.86,
    lasts: 0.08,
    loudness,
  }));

const call = (at: number, hertz: number, loudness: number): Chirp[] => [
  { at, from: hertz * 0.88, to: hertz, lasts: 0.16, loudness },
  { at: at + 0.24, from: hertz * 1.12, to: hertz * 0.92, lasts: 0.22, loudness },
];

const BIRDSONG: readonly Chirp[] = [
  ...call(0.7, 2500, 0.09),
  ...trill(2.1, 3100, 5, 0.05),
  ...call(3.9, 2750, 0.05),
  ...trill(5.2, 2700, 3, 0.07),
  ...call(6.8, 2500, 0.08),
  ...trill(8.3, 3200, 6, 0.04),
  ...call(10.4, 2300, 0.06),
];

const FEW_BIRDS: readonly Chirp[] = [...call(1.6, 2150, 0.06), ...trill(6.7, 2500, 3, 0.04)];

const NEAR_CRICKET: Cricket = { hertz: 3900, every: 1, after: 0.3, pulses: 3, loudness: 0.03 };

const CRICKETS: readonly Cricket[] = [
  { hertz: 3900, every: 0.75, after: 0.1, pulses: 3, loudness: 0.045 },
  { hertz: 4250, every: 0.9, after: 0.4, pulses: 4, loudness: 0.028 },
  { hertz: 3600, every: 1.125, after: 0.65, pulses: 3, loudness: 0.022 },
];

function drawChirp(context: BaseAudioContext, { at, from, to, lasts, loudness }: Chirp) {
  const voice = context.createOscillator();
  const level = context.createGain();
  voice.frequency.setValueAtTime(from, at);
  voice.frequency.exponentialRampToValueAtTime(to, at + lasts);
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(loudness, at + RISES);
  level.gain.linearRampToValueAtTime(0, at + lasts);
  voice.connect(level).connect(context.destination);
  voice.start(at);
  voice.stop(at + lasts);
}

function drawCricket(context: BaseAudioContext, cricket: Cricket, seconds: number) {
  const { hertz, every, after, pulses, loudness } = cricket;
  const voice = context.createOscillator();
  const level = context.createGain();
  voice.frequency.value = hertz;
  level.gain.value = 0;
  for (let song = 0; song < Math.round(seconds / every); song++) {
    for (let pulse = 0; pulse < pulses; pulse++) {
      const at = after + song * every + pulse * PULSE_EVERY;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(loudness, at + PULSE / 2);
      level.gain.linearRampToValueAtTime(0, at + PULSE);
    }
  }
  voice.connect(level).connect(context.destination);
  voice.start(0);
}

const equalPower = (share: (step: number) => number) =>
  Float32Array.from({ length: CURVE_STEPS }, (_, i) =>
    Math.sin((share(i / (CURVE_STEPS - 1)) * Math.PI) / 2),
  );

function drawBreeze(context: BaseAudioContext, seconds: number, random: () => number) {
  const length = Math.ceil((seconds + RINGS_ON) * context.sampleRate);
  const noise = context.createBuffer(1, length, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = random() * 2 - 1;

  const air = context.createBufferSource();
  const muffled = context.createBiquadFilter();
  const swelling = context.createGain();
  const swell = context.createOscillator();
  const depth = context.createGain();
  const seam = context.createGain();
  air.buffer = noise;
  muffled.type = 'lowpass';
  muffled.frequency.value = BREEZE.hertz;
  swelling.gain.value = BREEZE.loudness;
  swell.frequency.value = 2 / seconds;
  depth.gain.value = BREEZE.swell;
  seam.gain.setValueCurveAtTime(
    equalPower((step) => step),
    0,
    RINGS_ON,
  );
  seam.gain.setValueCurveAtTime(
    equalPower((step) => 1 - step),
    seconds,
    RINGS_ON,
  );
  swell.connect(depth).connect(swelling.gain);
  air.connect(muffled).connect(swelling).connect(seam).connect(context.destination);
  air.start(0);
  swell.start(0);
}

export function farmyardLoop(sky: Sky, random = chances(BREEZE_SEED)): Loop {
  const seconds = SECONDS[sky];
  const drawn: Record<FarmyardSound, (context: BaseAudioContext) => void> = {
    birdsong: (context) => BIRDSONG.forEach((chirp) => drawChirp(context, chirp)),
    'few birds': (context) => FEW_BIRDS.forEach((chirp) => drawChirp(context, chirp)),
    'one cricket': (context) => drawCricket(context, NEAR_CRICKET, seconds),
    crickets: (context) => CRICKETS.forEach((cricket) => drawCricket(context, cricket, seconds)),
    breeze: (context) => drawBreeze(context, seconds, random),
  };
  return {
    seconds,
    ringsOn: RINGS_ON,
    draw: (context) => farmyardOf(sky).forEach((sound) => drawn[sound](context)),
  };
}
