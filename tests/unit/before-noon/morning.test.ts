import { expect, it } from 'vitest';
import { morningAt } from '../../../src/logic/before-noon/morning';

const degrees = (radians: number) => (radians * 180) / Math.PI;

function rowAt(seconds: number) {
  const { announceMs, breathMs, halfWidth, mostBeams, steepest, speed } = morningAt(seconds * 1000);
  return [announceMs, breathMs, halfWidth, mostBeams, degrees(steepest), speed].map((value) =>
    Number(value.toFixed(6)),
  );
}

it('goes evenly from the start to noon, and from then on only the announcement shrinks', () => {
  expect(rowAt(0)).toEqual([1700, 700, 12, 1, 18, 500]);
  expect(rowAt(45)).toEqual([1250, 425, 24, 2, 39, 650]);
  expect(rowAt(90)).toEqual([800, 150, 36, 3, 60, 800]);
  expect(rowAt(135)).toEqual([700, 150, 36, 3, 60, 800]);
  expect(rowAt(180)).toEqual([600, 150, 36, 3, 60, 800]);
  expect(rowAt(3600)).toEqual(rowAt(180));
});

it('allows a second beam from 30 seconds on and a third from 60', () => {
  const mostAt = (seconds: number) => morningAt(seconds * 1000).mostBeams;
  expect([29.999, 30, 59.999, 60].map(mostAt)).toEqual([1, 2, 2, 3]);
});
