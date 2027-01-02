import type { Bee, Happening, Meadow } from './meadow';

export const LONGEST_SHOWING_MS = 700;
const LONGEST_LEG_MS = 120;

export interface Spot {
  readonly at: 'board' | 'place' | 'flower' | 'front' | 'away';
  readonly nth: number;
}

export interface SeenBee {
  readonly bee: Bee;
  readonly spot: Spot;
}

export interface Sight {
  readonly meadow: Meadow;
  readonly bees: readonly SeenBee[];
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

const FRONT: Spot = { at: 'front', nth: 0 };

export function atRest(meadow: Meadow, flying: Bee | null = meadow.lost): Sight {
  const waiting = meadow.waiting.map((bee, nth): SeenBee => ({ bee, spot: { at: 'place', nth } }));
  return { meadow, bees: flying ? [...waiting, { bee: flying, spot: FRONT }] : waiting };
}

export function show(
  before: Meadow,
  sent: Bee,
  board: number,
  happened: readonly Happening[],
  after: Meadow,
): Showing {
  const atStart: SeenBee = { bee: sent, spot: { at: 'board', nth: board } };
  const sights: Sight[] = [{ meadow: before, bees: [...atRest(before).bees, atStart] }];
  let meadow = before;
  let flying: Bee | null = sent;
  for (const event of happened) {
    if (event.what === 'row') {
      meadow = { ...after, ...withRow(meadow, event.flowers), lost: null };
      sights.push(atRest(meadow, flying));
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
        const { bees } = atRest(meadow, flying);
        const spot: Spot = { at: 'flower', nth: event.column };
        sights.push({
          meadow,
          bees: bees.map((seen) => (seen.bee.id === bee.id ? { bee, spot } : seen)),
        });
        break;
      }
      case 'home':
        meadow = { ...meadow, waiting: others, home: meadow.home + 1 };
        if (isSent) flying = null;
        sights.push({
          meadow,
          bees: [...atRest(meadow, flying).bees, { bee, spot: { at: 'away', nth: 0 } }],
        });
        break;
      case 'waits':
        meadow = { ...meadow, waiting: [...others, bee] };
        flying = null;
        sights.push(atRest(meadow, flying));
        break;
      case 'lost':
        sights.push(atRest(meadow, bee));
    }
  }
  return { sights: [...sights, atRest(after)], forMs: 0 };
}

export function advance(showing: Showing, elapsedMs: number): Showing | null {
  const forMs = showing.forMs + elapsedMs;
  return forMs < legMs(showing) * legs(showing) ? { ...showing, forMs } : null;
}

export function currentLeg(showing: Showing): Leg {
  const along = showing.forMs / legMs(showing);
  const nth = Math.min(Math.floor(along), legs(showing) - 1);
  const [from, to] = showing.sights.slice(nth, nth + 2) as [Sight, Sight];
  return { from, to, done: along - nth };
}

const legs = ({ sights }: Showing) => sights.length - 1;

const legMs = (showing: Showing) => Math.min(LONGEST_LEG_MS, LONGEST_SHOWING_MS / legs(showing));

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
