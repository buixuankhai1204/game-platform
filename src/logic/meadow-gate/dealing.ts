import { BEES_BETWEEN_ROWS, sendBee, type Bee, type Kind, type Meadow, type Row } from './meadow';
import { seasonAfter } from './season';

export const COLUMNS = 8;
export const ROWS_AHEAD = 3;

const FIRST_FLOWERS_IN_COLUMN = 6;
const KINDS: readonly Kind[] = [0, 1, 2, 3, 4, 5, 6];
const WISHES = [3, 4, 5] as const;
const BIGGEST_WISH = 5;
const MOST_DRAWS = 24;

type Random = () => number;

export function plantMeadow(random: Random): Meadow {
  const { kinds } = seasonAfter(0);
  const bare: Meadow = {
    columns: Array.from({ length: COLUMNS }, () =>
      drawKinds(FIRST_FLOWERS_IN_COLUMN, kinds, random),
    ),
    waiting: [],
    rowsAhead: [],
    beesToRow: BEES_BETWEEN_ROWS,
    home: 0,
    lost: null,
  };
  return withRowsAhead(bare, random);
}

export function withRowsAhead(meadow: Meadow, random: Random): Meadow {
  const { kinds } = seasonAfter(meadow.home);
  const missing = Math.max(0, ROWS_AHEAD - meadow.rowsAhead.length);
  const drawn = Array.from({ length: missing }, (): Row => drawKinds(COLUMNS, kinds, random));
  return { ...meadow, rowsAhead: [...meadow.rowsAhead, ...drawn] };
}

export function goodOrders(meadow: Meadow, bees: readonly Bee[]): number {
  if (bees.length === 0) return 1;
  return bees.reduce((orders, bee) => {
    const after = sendBee(meadow, bee).meadow;
    return after.lost ? orders : orders + goodOrders(after, without(bees, bee));
  }, 0);
}

export function dealBee(
  meadow: Meadow,
  others: readonly Bee[],
  id: number,
  random: Random,
  beesKept = seasonAfter(meadow.home).beesKept,
): Bee {
  const standing = KINDS.filter((kind) => meadow.columns.some((column) => column.includes(kind)));
  const drawBee = (): Bee => ({
    id,
    kind: pick(standing, random) ?? 0,
    wants: pick(WISHES, random) ?? BIGGEST_WISH,
  });
  let drawn = drawBee();
  let hardest: Bee | null = null;
  let fewest = Infinity;
  let kept = 0;
  for (let draws = 1; ; draws++) {
    const orders = goodOrders(meadow, [...others, drawn]);
    if (orders > 0) kept += 1;
    if (orders > 0 && orders < fewest) {
      hardest = drawn;
      fewest = orders;
    }
    if (kept >= beesKept || draws >= MOST_DRAWS) break;
    drawn = drawBee();
  }
  return hardest ?? beeFullAtOnce(meadow, others, id) ?? drawn;
}

function beeFullAtOnce(meadow: Meadow, others: readonly Bee[], id: number): Bee | null {
  const after = afterGoodOrder(meadow, others);
  if (!after) return null;
  const found = KINDS.map((kind): Bee => {
    const { happened } = sendBee(after, { id, kind, wants: BIGGEST_WISH });
    const row = happened.findIndex(({ what }) => what === 'row');
    const atOnce = row < 0 ? happened : happened.slice(0, row);
    return {
      id,
      kind,
      wants: atOnce.filter((event) => event.what === 'took' && event.bee.id === id).length,
    };
  });
  return found.reduce((best, bee) => (bee.wants > best.wants ? bee : best));
}

function afterGoodOrder(meadow: Meadow, bees: readonly Bee[]): Meadow | null {
  if (bees.length === 0) return meadow;
  for (const bee of bees) {
    const sent = sendBee(meadow, bee).meadow;
    const after = sent.lost ? null : afterGoodOrder(sent, without(bees, bee));
    if (after) return after;
  }
  return null;
}

function without(bees: readonly Bee[], sent: Bee): readonly Bee[] {
  return bees.filter((bee) => bee !== sent);
}

function drawKinds(count: number, kinds: number, random: Random): Kind[] {
  return Array.from({ length: count }, () => pick(KINDS.slice(0, kinds), random) ?? 0);
}

function pick<T>(from: readonly T[], random: Random): T | undefined {
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
}
