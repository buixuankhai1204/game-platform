import { describe, expect, it } from 'vitest';
import { startQuality, watchFrame, type Quality } from '../../../src/logic/hens/quality';

function draw(quality: Quality, fps: number, seconds: number, playing = true): Quality {
  for (let i = 0; i < Math.round(fps * seconds); i++) {
    quality = watchFrame(quality, 1 / fps, playing);
  }
  return quality;
}

const full = () => startQuality(null);

describe('picture quality', () => {
  it('becomes lighter after 2 seconds at 29 frames per second, and not sooner', () => {
    expect(draw(full(), 29, 1.5).picture).toBe('full');
    expect(draw(full(), 29, 2.2).picture).toBe('lighter');
  });

  it('stays full at 30 frames per second', () => {
    expect(draw(full(), 30, 10).picture).toBe('full');
  });

  it('stays full after one slow frame, however long', () => {
    const before = draw(full(), 31, 0.5);
    const after = draw(watchFrame(before, 5, true), 31, 5);
    expect(after.picture).toBe('full');
  });

  it('switches on a device that draws only a few frames per second', () => {
    expect(draw(full(), 2, 4).picture).toBe('lighter');
  });

  it('needs the slow seconds to follow each other', () => {
    const twice = draw(draw(draw(full(), 20, 1), 60, 1), 20, 1);
    expect(twice.picture).toBe('full');
  });

  it('counts no frame outside play, and starts over after it', () => {
    expect(draw(full(), 20, 10, false).picture).toBe('full');
    const paused = watchFrame(draw(full(), 20, 1.9), 60, false);
    expect(draw(paused, 20, 1.5).picture).toBe('full');
  });

  it('ignores a frame with no time in it', () => {
    expect(watchFrame(full(), 0, true)).toEqual(full());
  });

  it('stays lighter once switched', () => {
    expect(draw(draw(full(), 20, 3), 60, 10).picture).toBe('lighter');
  });

  it.each(['full', 'lighter'] as const)('never changes when the address asks for %s', (asked) => {
    expect(draw(startQuality(asked), 10, 10).picture).toBe(asked);
  });

  it('starts full and free to change for an unknown address option', () => {
    expect(startQuality('pretty')).toEqual(full());
  });
});
