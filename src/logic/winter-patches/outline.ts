import type { Place } from './pieces';

export function outlineOf(cells: readonly Place[]): Place[] {
  const key = ({ x, y }: Place) => `${x},${y}`;
  const sides = cells.flatMap(({ x, y }) => {
    const corners = [
      { x, y },
      { x: x + 1, y },
      { x: x + 1, y: y + 1 },
      { x, y: y + 1 },
    ];
    return corners.map((from, nth) => ({ from, to: corners[(nth + 1) % 4]! }));
  });
  const walked = new Set(sides.map(({ from, to }) => `${key(from)} ${key(to)}`));
  const outside = sides.filter(({ from, to }) => !walked.has(`${key(to)} ${key(from)}`));
  const nextOf = new Map(outside.map(({ from, to }) => [key(from), to]));
  const round = [outside[0]!.from];
  while (round.length < outside.length) round.push(nextOf.get(key(round.at(-1)!))!);
  return round.filter((_, nth) => {
    const before = round.at(nth - 1)!;
    const after = round[(nth + 1) % round.length]!;
    return before.x !== after.x && before.y !== after.y;
  });
}

export function inset(corners: readonly Place[], by: number): Place[] {
  const inwards = (from: Place, to: Place) => ({
    x: -Math.sign(to.y - from.y) * by,
    y: Math.sign(to.x - from.x) * by,
  });
  return corners.map((corner, nth) => {
    const before = inwards(corners.at(nth - 1)!, corner);
    const after = inwards(corner, corners[(nth + 1) % corners.length]!);
    return { x: corner.x + before.x + after.x, y: corner.y + before.y + after.y };
  });
}
