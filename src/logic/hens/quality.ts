import { SLOW_FRAMES_PER_SECOND, SLOW_SECONDS } from './rules';

export interface Quality {
  picture: 'full' | 'lighter';
  fixed: boolean;
  seconds: number;
  frames: number;
  slowStretches: number;
}

const STRETCHES_TO_SWITCH = 2;
const STRETCH_SECONDS = SLOW_SECONDS / STRETCHES_TO_SWITCH;
const ROUNDING = 1e-6;

const UNCOUNTED = { seconds: 0, frames: 0, slowStretches: 0 };

export function startQuality(asked: string | null): Quality {
  return {
    picture: asked === 'lighter' ? 'lighter' : 'full',
    fixed: asked === 'lighter' || asked === 'full',
    ...UNCOUNTED,
  };
}

export function watchFrame(quality: Quality, frameSeconds: number, playing: boolean): Quality {
  if (quality.fixed || quality.picture === 'lighter') return quality;
  if (!playing) return { ...quality, ...UNCOUNTED };
  if (frameSeconds <= 0) return quality;

  const seconds = quality.seconds + frameSeconds;
  const frames = quality.frames + 1;
  if (seconds < STRETCH_SECONDS - ROUNDING) return { ...quality, seconds, frames };

  const slow = frames < SLOW_FRAMES_PER_SECOND * seconds - ROUNDING;
  const slowStretches = slow ? quality.slowStretches + 1 : 0;
  const picture = slowStretches < STRETCHES_TO_SWITCH ? 'full' : 'lighter';
  return { ...quality, ...UNCOUNTED, picture, slowStretches };
}
