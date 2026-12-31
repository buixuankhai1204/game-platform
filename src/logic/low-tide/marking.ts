import { distance, FIELD, uncoveredThings, type Point, type Thing } from './beach';
import { takesPicks, type Round } from './round';

export type Direction = 'left' | 'right' | 'up' | 'down';

export interface Mark {
  readonly thing: Thing;
  readonly shown: boolean;
}

const ARROWS: Record<Direction, Point> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

export function createMark({ beach }: Round): Mark {
  const middle = { x: FIELD.width / 2, y: FIELD.height / 2 };
  return { thing: nearest(uncoveredThings(beach), middle), shown: false };
}

export function showMark(round: Round, mark: Mark): Mark {
  return takesPicks(round) ? { ...mark, shown: true } : mark;
}

export function hideMark(mark: Mark): Mark {
  return { ...mark, shown: false };
}

export function moveMark(round: Round, mark: Mark, direction: Direction): Mark {
  if (!takesPicks(round)) return mark;
  if (!mark.shown) return showMark(round, mark);
  const ahead = uncoveredThings(round.beach).filter((thing) =>
    isAhead(mark.thing, thing, ARROWS[direction]),
  );
  return ahead.length > 0 ? { ...mark, thing: nearest(ahead, mark.thing) } : mark;
}

export function settleMark({ beach }: Round, mark: Mark): Mark {
  return { ...mark, thing: nearest(uncoveredThings(beach), mark.thing) };
}

function isAhead(from: Point, to: Point, arrow: Point): boolean {
  const right = to.x - from.x;
  const down = to.y - from.y;
  const along = right * arrow.x + down * arrow.y;
  const aside = Math.abs(right * arrow.y - down * arrow.x);
  return along > 0 && aside <= along;
}

function nearest(things: readonly Thing[], place: Point): Thing {
  return things.reduce((best, thing) => {
    const further = distance(thing, place) - distance(best, place);
    return further < 0 || (further === 0 && thing.id < best.id) ? thing : best;
  });
}
