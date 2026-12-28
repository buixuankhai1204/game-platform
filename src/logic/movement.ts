export interface Vector {
  x: number;
  y: number;
}

export interface Directions {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export function fromKeys(keys: Directions): Vector {
  return {
    x: Number(keys.right) - Number(keys.left),
    y: Number(keys.down) - Number(keys.up),
  };
}

export function towards(from: Vector, to: Vector, deadZone: number): Vector {
  const x = to.x - from.x;
  const y = to.y - from.y;
  return Math.hypot(x, y) <= deadZone ? { x: 0, y: 0 } : { x, y };
}

export function velocity(direction: Vector, speed: number): Vector {
  const length = Math.hypot(direction.x, direction.y) || 1;
  return { x: (direction.x / length) * speed, y: (direction.y / length) * speed };
}
