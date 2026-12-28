import { describe, expect, it } from 'vitest';
import {
  bend,
  farmerPose,
  followed,
  foot,
  FARMER_STRIDE,
  HEN_STRIDE,
  henPose,
  HOP,
  pecked,
} from '../../../src/logic/hens/gait';
import { PICKED_LOOKS_ALIKE_WITHIN_SECONDS } from '../../../src/logic/hens/rules';

describe('gait', () => {
  it.each([HEN_STRIDE, FARMER_STRIDE])('a planted foot stays on its spot', (stride) => {
    const planted = stride.cycle * stride.grounded;
    for (let walked = 0; walked < planted - 0.02; walked += 0.01) {
      const now = foot(walked, stride, 0);
      expect(now.lift).toBe(0);
      expect(walked + now.forward).toBeCloseTo(planted / 2);
    }
  });

  it('moves legs with distance, not with time, and only when walking', () => {
    expect(henPose(0.13, 'walk', 0).feet).toEqual(henPose(0.13, 'walk', 9).feet);
    expect(henPose(0.13, 'walk', 0).feet).not.toEqual(henPose(0.21, 'walk', 0).feet);
    expect(henPose(0.13, 'stand', 0)).toEqual(henPose(0.21, 'stand', 0));
    expect(farmerPose(0.4, 0)).toEqual({ ...farmerPose(0.9, 0), arms: expect.any(Array) });
  });

  it('lowers the head only while pecking', () => {
    expect(henPose(0, 'peck', 0.28).neck).toBeGreaterThan(1);
    expect(henPose(0, 'walk', 0.28).neck).toBe(0);
    expect(henPose(0, 'peck', 0).neck).toBe(0);
  });

  it('hops after a pick, then poses like any other hen', () => {
    expect(HOP.seconds).toBeLessThan(PICKED_LOOKS_ALIKE_WITHIN_SECONDS);
    expect(henPose(0, 'stand', 0, HOP.seconds / 2).hop).toBeCloseTo(HOP.height);
    expect(henPose(1, 'walk', 0, PICKED_LOOKS_ALIKE_WITHIN_SECONDS)).toEqual(henPose(1, 'walk', 0));
  });

  it('turns a walker the way she went and settles her when she stops', () => {
    const start = { x: 0, z: 0, heading: 2, walked: 1, effort: 0 };
    const gone = followed(start, { x: 0.3, z: 0 }, 1);
    expect(gone).toMatchObject({ heading: Math.PI / 2, walked: 1.3, effort: 1 });
    expect(followed(gone, gone, 1)).toMatchObject({ heading: Math.PI / 2, effort: 0 });
  });

  it('times each peck from its start', () => {
    const first = pecked(new Map(), [{ id: 3, mode: 'peck' }], 0.1);
    expect(first.get(3)).toBe(0);
    expect(pecked(first, [{ id: 3, mode: 'peck' }], 0.1).get(3)).toBeCloseTo(0.1);
    expect(pecked(first, [{ id: 3, mode: 'walk' }], 0.1).size).toBe(0);
  });

  it('bends a knee so that the ankle lands where the foot is', () => {
    const { hip, knee } = bend(0.3, 0.6, 0.39, 0.39);
    expect(knee).toBeGreaterThan(0);
    expect(-0.39 * (Math.sin(hip) + Math.sin(hip + knee))).toBeCloseTo(0.3);
    expect(0.39 * (Math.cos(hip) + Math.cos(hip + knee))).toBeCloseTo(0.6);
  });
});
