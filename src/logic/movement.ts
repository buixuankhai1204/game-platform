export interface Directions {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export function velocityFor(input: Directions, speed: number): { x: number; y: number } {
  const x = Number(input.right) - Number(input.left);
  const y = Number(input.down) - Number(input.up);
  const length = Math.hypot(x, y) || 1;
  return { x: (x / length) * speed, y: (y / length) * speed };
}
