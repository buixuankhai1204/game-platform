import type { Bee, Happening, Meadow } from './meadow';

export const LONGEST_SHOWING_MS = 700;
const LONGEST_LEG_MS = 120;
const LEGS_FOR_A_ROW = 3;

export interface Spot {
  readonly at: 'board' | 'place' | 'flower' | 'front' | 'away' | 'lifted';
  readonly nth: number;
}

export interface SeenBee {
  readonly bee: Bee;
  readonly spot: Spot;
}

export interface Sight {
  readonly meadow: Meadow;
  readonly bees: readonly SeenBee[];
  readonly event: Happening | null;
}

export interface Showing {
  readonly sights: readonly Sight[];
  readonly forMs: number;
}

export interface Leg {
  readonly from: Sight;
  readonly to: Sight;
  readonly done: number;
}

export interface Heard {
  readonly what: Happening['what'];
  readonly nthOfBee: number;
}

const FRONT: Spot = { at: 'front', nth: 0 };

export function atRest(
  meadow: Meadow,
  flying: Bee | null = meadow.lost,
  event: Happening | null = null,
): Sight {
  const waiting = meadow.waiting.map((bee, nth): SeenBee => ({ bee, spot: { at: 'place', nth } }));
  return { meadow, event, bees: flying ? [...waiting, { bee: flying, spot: FRONT }] : waiting };
}

export function show(
  before: Meadow,
  sent: Bee,
  board: number,
  happened: readonly Happening[],
  after: Meadow,
): Showing {
  const atStart: SeenBee = { bee: sent, spot: { at: 'board', nth: board } };
  const sights: Sight[] = [
    { meadow: before, event: null, bees: [...atRest(before).bees, atStart] },
  ];
  let meadow = before;
  let flying: Bee | null = sent;
  for (const event of happened) {
    if (event.what === 'row') {
      meadow = { ...after, ...withRow(meadow, event.flowers) };
      sights.push(atRest(meadow, flying, event));
      continue;
    }
    const { bee } = event;
    const isSent = bee.id === flying?.id;
    const others: readonly Bee[] = meadow.waiting.filter(({ id }) => id !== bee.id);
    switch (event.what) {
      case 'took': {
        const columns = meadow.columns.map((column, nth) =>
          nth === event.column ? column.slice(1) : column,
        );
        const waiting = meadow.waiting.map((other) => (other.id === bee.id ? bee : other));
        meadow = { ...meadow, columns, waiting };
        if (isSent) flying = bee;
        const sight = atRest(meadow, flying, event);
        const spot: Spot = { at: 'flower', nth: event.column };
        const bees = sight.bees.map((seen) => (seen.bee.id === flying?.id ? { bee, spot } : seen));
        sights.push(isSent ? { ...sight, bees } : sight);
        break;
      }
      case 'home': {
        const place = meadow.waiting.findIndex(({ id }) => id === bee.id);
        const spot: Spot = isSent ? { at: 'away', nth: 0 } : { at: 'lifted', nth: place };
        meadow = { ...meadow, waiting: others, home: meadow.home + 1 };
        if (isSent) flying = null;
        const sight = atRest(meadow, flying, event);
        sights.push({ ...sight, bees: [...sight.bees, { bee, spot }] });
        break;
      }
      case 'waits':
        meadow = { ...meadow, waiting: [...others, bee] };
        flying = null;
        sights.push(atRest(meadow, flying, event));
        break;
      case 'lost':
        sights.push(atRest(meadow, bee, event));
    }
  }
  return { sights: [...sights, atRest(after)], forMs: 0 };
}

export function advance(showing: Showing, elapsedMs: number): Showing | null {
  const forMs = showing.forMs + elapsedMs;
  return forMs < reachedAt(showing).at(-1)! ? { ...showing, forMs } : null;
}

export function currentLeg(showing: Showing): Leg {
  const reached = reachedAt(showing);
  const next = reached.findIndex((ms) => ms > showing.forMs);
  const nth = (next < 0 ? reached.length : next) - 1;
  const [from, to] = showing.sights.slice(nth, nth + 2) as [Sight, Sight];
  const [start, end] = [reached[nth]!, reached[nth + 1]!];
  return { from, to, done: (showing.forMs - start) / (end - start) };
}

export function heardSince(showing: Showing, now: Showing | null): readonly Heard[] {
  const reached = reachedAt(showing);
  const untilMs = now?.forMs ?? Infinity;
  const taken = new Map<number, number>();
  return showing.sights.flatMap(({ event }, nth) => {
    if (!event) return [];
    const nthOfBee = event.what === 'row' ? 0 : (taken.get(event.bee.id) ?? 0);
    if (event.what === 'took') taken.set(event.bee.id, nthOfBee + 1);
    const isNew = reached[nth]! > showing.forMs && reached[nth]! <= untilMs;
    return isNew ? [{ what: event.what, nthOfBee }] : [];
  });
}

function reachedAt({ sights }: Showing): readonly number[] {
  const lengths = sights.slice(1).map(({ event }) => (event?.what === 'row' ? LEGS_FOR_A_ROW : 1));
  const all = lengths.reduce((sum, length) => sum + length, 0);
  const longest = Math.min(LONGEST_LEG_MS * all, LONGEST_SHOWING_MS);
  let along = 0;
  return [0, ...lengths.map((length) => ((along += length) / all) * longest)];
}

function withRow(
  { columns, waiting, home }: Meadow,
  flowers: Extract<Happening, { what: 'row' }>['flowers'],
) {
  const grown = columns.map((column, nth) => {
    const flower = flowers[nth] ?? null;
    return flower === null ? column : [...column, flower];
  });
  return { columns: grown, waiting, home };
}
