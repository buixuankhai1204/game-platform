import { difficultyAfter } from './timetable';

export const SIDINGS = 5;
export const PLACES = 5;
export const TRAIN_LENGTH = 4;

const FIRST_WAGONS = 8;
const FIRST_SIDINGS = 4;
const MOST_AT_FIRST = 3;
const LONGEST_EVEN_CHAIN = 100;
const COLOURS = [0, 1, 2, 3, 4, 5] as const;

export type Colour = (typeof COLOURS)[number];
export type Siding = readonly Colour[];

export interface Arrival {
  readonly siding: number;
  readonly colour: Colour;
  readonly movesLeft: number;
}

export interface Yard {
  readonly sidings: readonly Siding[];
  readonly chosen: number | null;
  readonly next: Arrival;
  readonly trains: number;
}

export type Happening =
  | {
      readonly kind: 'moved';
      readonly from: number;
      readonly to: number;
      readonly count: number;
    }
  | { readonly kind: 'refused' | 'full'; readonly siding: number }
  | {
      readonly kind: 'announced' | 'arrived' | 'trainLeft';
      readonly siding: number;
      readonly colour: Colour;
    };

export interface Happened {
  readonly happening: Happening;
  readonly yard: Yard;
}

export interface Turn {
  readonly yard: Yard;
  readonly happened: readonly Happened[];
}

type Random = () => number;

export function createYard(random: Random): Yard {
  const sidings: Colour[][] = Array.from({ length: SIDINGS }, () => []);
  for (let wagon = 0; wagon < FIRST_WAGONS; wagon += 1) {
    const open = sidings.slice(0, FIRST_SIDINGS).filter((siding) => siding.length < MOST_AT_FIRST);
    const siding = drawn(open, random);
    siding.push(
      drawn(
        coloursAfter(0).filter((colour) => colour !== siding.at(-1)),
        random,
      ),
    );
  }
  return { sidings, chosen: null, next: announcement(sidings, 0, random), trains: 0 };
}

export function choose(yard: Yard, siding: number, random: Random): Turn {
  const from = yard.chosen;
  if (from === null) return quiet({ ...yard, chosen: wagonsIn(yard, siding) > 0 ? siding : null });
  if (from === siding) return quiet({ ...yard, chosen: null });
  const count = wagonsThatFit(yard, from, siding);
  if (count === 0) {
    return turn({ ...yard, chosen: siding }, { kind: 'refused', siding });
  }
  return keepTimetable(move(yard, from, siding, count), random);
}

export function wagonsThatFit(yard: Yard, from: number, to: number): number {
  const source = yard.sidings[from] ?? [];
  const target = yard.sidings[to];
  if (from === to || target === undefined) return 0;
  if (target.length > 0 && target.at(-1) !== source.at(-1)) return 0;
  return Math.min(groupAtOpenEnd(source), PLACES - target.length);
}

function move(yard: Yard, from: number, to: number, count: number): Turn {
  const source = yard.sidings[from] ?? [];
  const moved = yard.sidings.map((siding, index) => {
    if (index === from) return siding.slice(0, -count);
    return index === to ? [...siding, ...source.slice(-count)] : siding;
  });
  const next = { ...yard.next, movesLeft: yard.next.movesLeft - 1 };
  const after = { ...yard, sidings: moved, chosen: null, next };
  return sendTrain(turn(after, { kind: 'moved', from, to, count }), to);
}

function keepTimetable(moved: Turn, random: Random): Turn {
  let { yard } = moved;
  const happened = [...moved.happened];
  for (let arrivals = 1; yard.next.movesLeft === 0 || !isAnyMovePossible(yard); arrivals += 1) {
    const { siding, colour } = yard.next;
    if (wagonsIn(yard, siding) >= PLACES && !completesTrain(yard, siding, colour)) {
      return { yard, happened: [...happened, { happening: { kind: 'full', siding }, yard }] };
    }
    const arrival = arrive(yard, random, arrivals < LONGEST_EVEN_CHAIN);
    yard = arrival.yard;
    happened.push(...arrival.happened);
  }
  return { yard, happened };
}

function completesTrain(yard: Yard, siding: number, colour: Colour): boolean {
  return groupAtOpenEnd([...(yard.sidings[siding] ?? []), colour]) >= TRAIN_LENGTH;
}

function arrive(yard: Yard, random: Random, mayRepeatColour: boolean): Turn {
  const { siding, colour } = yard.next;
  const sidings = yard.sidings.map((wagons, index) =>
    index === siding ? [...wagons, colour] : wagons,
  );
  const arrived = turn({ ...yard, sidings }, { kind: 'arrived', siding, colour });
  const after = sendTrain(arrived, siding);
  const next = announcement(after.yard.sidings, after.yard.trains, random, mayRepeatColour);
  return then(
    after,
    { ...after.yard, next },
    { kind: 'announced', siding: next.siding, colour: next.colour },
  );
}

function sendTrain(before: Turn, siding: number): Turn {
  const { yard } = before;
  const wagons = yard.sidings[siding] ?? [];
  const colour = wagons.at(-1);
  if (colour === undefined || groupAtOpenEnd(wagons) < TRAIN_LENGTH) return before;
  const sidings = yard.sidings.map((each, index) =>
    index === siding ? each.slice(0, -TRAIN_LENGTH) : each,
  );
  const after = { ...yard, sidings, trains: yard.trains + 1 };
  return then(before, after, { kind: 'trainLeft', siding, colour });
}

function announcement(
  sidings: readonly Siding[],
  trains: number,
  random: Random,
  mayRepeatColour = true,
): Arrival {
  const withRoom = [...sidings.keys()].filter((index) => (sidings[index]?.length ?? 0) < PLACES);
  const siding = withRoom.length > 0 ? drawn(withRoom, random) : 0;
  const colours = coloursAfter(trains).filter(
    (colour) => mayRepeatColour || colour !== sidings[siding]?.at(-1),
  );
  return {
    siding,
    colour: drawn(colours, random),
    movesLeft: difficultyAfter(trains).moves,
  };
}

function isAnyMovePossible(yard: Yard): boolean {
  const indexes = [...yard.sidings.keys()];
  return indexes.some((from) => indexes.some((to) => wagonsThatFit(yard, from, to) > 0));
}

export function groupAtOpenEnd(siding: Siding): number {
  let count = 0;
  while (count < siding.length && siding.at(-1 - count) === siding.at(-1)) count += 1;
  return count;
}

function wagonsIn(yard: Yard, siding: number): number {
  return yard.sidings[siding]?.length ?? 0;
}

function coloursAfter(trains: number): readonly Colour[] {
  return COLOURS.slice(0, difficultyAfter(trains).colours);
}

function quiet(yard: Yard): Turn {
  return { yard, happened: [] };
}

function turn(yard: Yard, happening: Happening): Turn {
  return then(quiet(yard), yard, happening);
}

function then({ happened }: Turn, yard: Yard, happening: Happening): Turn {
  return { yard, happened: [...happened, { happening, yard }] };
}

function drawn<T>(items: readonly T[], random: Random): T {
  return items[Math.min(Math.floor(random() * items.length), items.length - 1)] as T;
}
