export const MOST_IN_COLUMN = 8;
export const PLACES = 3;
export const BEES_BETWEEN_ROWS = 2;
export const FEWEST_FLOWERS = 24;

export type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Row = readonly Kind[];

export interface Bee {
  readonly id: number;
  readonly kind: Kind;
  readonly wants: number;
}

export interface Meadow {
  readonly columns: readonly (readonly Kind[])[];
  readonly waiting: readonly Bee[];
  readonly rowsAhead: readonly Row[];
  readonly beesToRow: number;
  readonly home: number;
  readonly lost: Bee | null;
}

export type Happening =
  | { readonly what: 'took'; readonly bee: Bee; readonly column: number }
  | { readonly what: 'waits' | 'home' | 'lost'; readonly bee: Bee }
  | { readonly what: 'row'; readonly flowers: readonly (Kind | null)[] };

export interface Sent {
  readonly meadow: Meadow;
  readonly happened: readonly Happening[];
}

export function sendBee(before: Meadow, bee: Bee): Sent {
  const landed = gather({ ...before, waiting: [...before.waiting, bee] });
  const stays = landed.meadow.waiting.find(({ id }) => id === bee.id);
  if (!stays) return withRowIfDue(landed);
  if (landed.meadow.waiting.length > PLACES) {
    const waiting = landed.meadow.waiting.filter((other) => other !== stays);
    return {
      meadow: { ...landed.meadow, waiting, lost: stays },
      happened: [...landed.happened, { what: 'lost', bee: stays }],
    };
  }
  return withRowIfDue({
    meadow: landed.meadow,
    happened: [...landed.happened, { what: 'waits', bee: stays }],
  });
}

export function nextRow({ columns, rowsAhead }: Meadow): readonly (Kind | null)[] {
  const row = rowsAhead[0] ?? [];
  return row.map((kind, index) => ((columns[index]?.length ?? 0) < MOST_IN_COLUMN ? kind : null));
}

function gather(before: Meadow): Sent {
  const columns = [...before.columns];
  const happened: Happening[] = [];
  let waiting = before.waiting;
  let home = before.home;
  for (;;) {
    const taker = waiting.find(({ kind }) => isOpen(columns, kind));
    if (!taker) return { meadow: { ...before, columns, waiting, home }, happened };
    const column = columns.findIndex(([open]) => open === taker.kind);
    columns[column] = columns[column]?.slice(1) ?? [];
    const bee = { ...taker, wants: taker.wants - 1 };
    happened.push({ what: 'took', bee, column });
    if (bee.wants > 0) {
      waiting = waiting.map((other) => (other === taker ? bee : other));
    } else {
      waiting = waiting.filter((other) => other !== taker);
      home += 1;
      happened.push({ what: 'home', bee });
    }
  }
}

function withRowIfDue({ meadow, happened }: Sent): Sent {
  const beesToRow = meadow.beesToRow - 1;
  const flowersLeft = meadow.columns.reduce((sum, { length }) => sum + length, 0);
  if (beesToRow > 0 && flowersLeft >= FEWEST_FLOWERS) {
    return { meadow: { ...meadow, beesToRow }, happened };
  }
  const flowers = nextRow(meadow);
  const columns = meadow.columns.map((column, index) => {
    const flower = flowers[index] ?? null;
    return flower === null ? column : [...column, flower];
  });
  const grown = gather({
    ...meadow,
    columns,
    rowsAhead: meadow.rowsAhead.slice(1),
    beesToRow: BEES_BETWEEN_ROWS,
  });
  return {
    meadow: grown.meadow,
    happened: [...happened, { what: 'row', flowers }, ...grown.happened],
  };
}

function isOpen(columns: Meadow['columns'], kind: Kind): boolean {
  return columns.some(([open]) => open === kind);
}
