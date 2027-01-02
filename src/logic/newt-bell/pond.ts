const FULLY_DEEP = 250;
const PUSH_GROWS_FROM = 400;
const PUSH_GROWTH_PER_METRE = 0.05;
const BUBBLE_GAP_GROWTH_PER_METRE = 0.3;

export interface Pond {
  readonly sinkSpeed: number;
  readonly riseSpeed: number;
  readonly tip: number;
  readonly push: number;
  readonly leak: number;
  readonly bubbleGap: number;
  readonly currentGap: number;
}

export function pondAt(depth: number): Pond {
  const way = Math.max(0, depth) / FULLY_DEEP;
  const between = (surface: number, deep: number) => surface + (deep - surface) * Math.min(1, way);
  return {
    sinkSpeed: between(3, 2.2),
    riseSpeed: between(3, 6),
    tip: between(0.3, 0.8),
    push: between(10, 22) + Math.max(0, depth - PUSH_GROWS_FROM) * PUSH_GROWTH_PER_METRE,
    leak: 0.005 + 0.007 * way,
    bubbleGap: between(15, 25) + Math.max(0, depth - FULLY_DEEP) * BUBBLE_GAP_GROWTH_PER_METRE,
    currentGap: between(24, 10),
  };
}
