import { describe, expect, it } from 'vitest';
import { GUST_SECONDS, windStrength } from '../../../src/logic/hens/wind';

const TENTH = 0.1;
const times = Array.from({ length: 1200 }, (_, i) => i * TENTH);

describe('wind strength', () => {
  it('rises and falls in a breeze and stays under a half', () => {
    const strengths = times.map((time) => windStrength(time, null));
    expect(Math.max(...strengths)).toBeLessThan(0.5);
    expect(Math.min(...strengths)).toBeGreaterThan(0);
    expect(Math.max(...strengths) - Math.min(...strengths)).toBeGreaterThan(0.2);
  });

  it('is whole in a gust from the moment the hens run until it calms down', () => {
    for (const start of times) {
      expect(windStrength(start + 1, 1)).toBeCloseTo(1);
      expect(windStrength(start + 2.5, 2.5)).toBeCloseTo(1);
      expect(windStrength(start + 1.7, 1.7)).toBeLessThanOrEqual(1);
    }
  });

  it('is the breeze before a gust has come and after it is over', () => {
    for (const gust of [-3, 0, GUST_SECONDS.over, 60]) {
      expect(windStrength(12, gust)).toBeCloseTo(windStrength(12, null));
    }
  });

  it('never jumps, whenever a gust starts', () => {
    let largest = 0;
    for (const start of times) {
      for (let into = -0.5; into < 4; into += 0.05) {
        const before = windStrength(start + into, into);
        const after = windStrength(start + into + TENTH, into + TENTH);
        largest = Math.max(largest, Math.abs(after - before));
      }
    }
    expect(largest).toBeLessThanOrEqual(0.1);
  });

  it('is the same however the time was cut into steps', () => {
    const after = (perSecond: number) => {
      let time = 0;
      for (let i = 0; i < 30 * perSecond; i++) time += 1 / perSecond;
      return windStrength(time, time - 28.5);
    };
    expect(after(4)).toBeCloseTo(after(120), 6);
    expect(after(30)).toBeCloseTo(after(120), 6);
  });
});
