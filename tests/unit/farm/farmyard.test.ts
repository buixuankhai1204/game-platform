import { expect, it } from 'vitest';
import { farmyardLoop } from '../../../src/farm/farmyard';

it.each(['day', 'evening', 'night'] as const)(
  'repeats the farmyard by %s in 8 to 12 seconds',
  (sky) => {
    const { seconds } = farmyardLoop(sky);
    expect(seconds).toBeGreaterThanOrEqual(8);
    expect(seconds).toBeLessThanOrEqual(12);
  },
);
