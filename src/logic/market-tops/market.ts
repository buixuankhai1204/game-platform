const HARDEST_FROM_SOLD = 10;
const SOLD_BEFORE_EACH_KNOT = [1, 4, 9];

export interface Order {
  readonly degreesPerSecond: number;
  readonly roughness: number;
  readonly ringWidth: number;
  readonly knots: number;
}

export function orderAfter(sold: number): Order {
  const hardness = Math.min(1, sold / HARDEST_FROM_SOLD);
  const between = (first: number, last: number) => first + (last - first) * hardness;
  return {
    degreesPerSecond: between(110, 150),
    roughness: between(6, 22),
    ringWidth: between(48, 38),
    knots: SOLD_BEFORE_EACH_KNOT.filter((needed) => sold >= needed).length,
  };
}
