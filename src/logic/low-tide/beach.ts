import { tideAfter } from './tide';

export const FIELD = { width: 476, height: 356 };
export const THING_WIDTH = 124;
export const JAR_HOLDS = 3;
export const POCKETS = 4;

export const JARS = 3;
export const COVERS_WITHIN = 96;
const FIRST_THINGS = 26;
const THINGS_IN_A_WAVE = 7;
const MOST_THINGS = 44;
export const ALL_KINDS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export type Kind = (typeof ALL_KINDS)[number];

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Thing extends Point {
  readonly id: number;
  readonly kind: Kind;
}

export interface Jar {
  readonly kind: Kind;
  readonly held: number;
}

export interface Beach {
  readonly pile: readonly Thing[];
  readonly jars: readonly Jar[];
  readonly pockets: readonly Kind[];
  readonly filled: number;
  readonly picksLeft: number;
  readonly nextId: number;
}

export type Happening =
  | { type: 'refused' | 'lost'; thing: Thing }
  | { type: 'picked'; thing: Thing; into: 'jar' | 'pocket'; place: number }
  | { type: 'jarFull'; jar: number; kind: Kind; next: Kind }
  | { type: 'fromPocket'; pocket: number; jar: number; kind: Kind }
  | { type: 'wave'; things: readonly Thing[] };

export interface Outcome {
  readonly beach: Beach;
  readonly happened: readonly Happening[];
}

type Random = () => number;

export function createBeach(random: Random): Beach {
  const bare = { pile: [], jars: [], pockets: [], filled: 0, picksLeft: 0, nextId: 0 };
  let beach = washUp(bare, FIRST_THINGS, random);
  while (beach.jars.length < JARS) {
    beach = { ...beach, jars: [...beach.jars, { kind: nextWanted(beach, random), held: 0 }] };
  }
  return beach;
}

export function thingAt({ pile }: Beach, point: Point): Thing | undefined {
  return [...pile].reverse().find((thing) => distance(thing, point) <= THING_WIDTH / 2);
}

export function uncoveredThings({ pile }: Beach): Thing[] {
  return pile.filter((_, index) => !isCovered(pile, index));
}

export function pick(beach: Beach, id: number, random: Random): Outcome {
  const index = beach.pile.findIndex((thing) => thing.id === id);
  const thing = beach.pile[index];
  if (!thing) return { beach, happened: [] };
  if (isCovered(beach.pile, index)) return { beach, happened: [{ type: 'refused', thing }] };
  const jar = beach.jars.findIndex(({ kind }) => kind === thing.kind);
  if (jar === -1 && beach.pockets.length === POCKETS) {
    return { beach, happened: [{ type: 'lost', thing }] };
  }
  return withWaveWhenDue(withFullJarsReplaced(store(beach, thing, jar), random), random);
}

function store(beach: Beach, thing: Thing, jar: number): Outcome {
  const pile = beach.pile.filter(({ id }) => id !== thing.id);
  const taken = { ...beach, pile, picksLeft: beach.picksLeft - 1 };
  if (jar === -1) {
    return {
      beach: { ...taken, pockets: [...beach.pockets, thing.kind] },
      happened: [{ type: 'picked', thing, into: 'pocket', place: beach.pockets.length }],
    };
  }
  return {
    beach: { ...taken, jars: withOneMoreIn(beach.jars, jar) },
    happened: [{ type: 'picked', thing, into: 'jar', place: jar }],
  };
}

function withFullJarsReplaced(outcome: Outcome, random: Random): Outcome {
  const { beach, happened } = outcome;
  const jar = beach.jars.findIndex(({ held }) => held === JAR_HOLDS);
  const full = beach.jars[jar];
  if (!full) return outcome;
  const counted = { ...beach, filled: beach.filled + 1 };
  const next = nextWanted(counted, random);
  const jars = beach.jars.map((old) => (old === full ? { kind: next, held: 0 } : old));
  const replaced: Outcome = {
    beach: { ...counted, jars },
    happened: [...happened, { type: 'jarFull', jar, kind: full.kind, next }],
  };
  return withFullJarsReplaced(filledFromPockets(replaced, jar, next), random);
}

function filledFromPockets({ beach, happened }: Outcome, jar: number, kind: Kind): Outcome {
  const pocket = beach.pockets.indexOf(kind);
  if (pocket === -1 || beach.jars[jar]?.held === JAR_HOLDS) return { beach, happened };
  const pockets = beach.pockets.filter((_, index) => index !== pocket);
  const moved: Outcome = {
    beach: { ...beach, pockets, jars: withOneMoreIn(beach.jars, jar) },
    happened: [...happened, { type: 'fromPocket', pocket, jar, kind }],
  };
  return filledFromPockets(moved, jar, kind);
}

function withWaveWhenDue(outcome: Outcome, random: Random): Outcome {
  const { pile, picksLeft } = outcome.beach;
  if (picksLeft > 0 && pile.length > 0) return outcome;
  const count = Math.min(THINGS_IN_A_WAVE, MOST_THINGS - pile.length);
  const beach = washUp(outcome.beach, count, random);
  const things = beach.pile.slice(pile.length);
  return { beach, happened: [...outcome.happened, { type: 'wave', things }] };
}

function washUp(beach: Beach, count: number, random: Random): Beach {
  const { kinds, picksBetweenWaves } = tideAfter(beach.filled);
  const pile = [...beach.pile];
  const nextId = beach.nextId + count;
  for (let id = beach.nextId; id < nextId; id++) {
    pile.push({
      id,
      kind: oneOf(ALL_KINDS.slice(0, kinds), random),
      ...landingPlace(pile, random),
    });
  }
  return { ...beach, pile, picksLeft: picksBetweenWaves, nextId };
}

function landingPlace(pile: readonly Thing[], random: Random): Point {
  const first = anyPlace(random);
  const second = anyPlace(random);
  return crowdAt(pile, second) < crowdAt(pile, first) ? second : first;
}

function anyPlace(random: Random): Point {
  return { x: random() * FIELD.width, y: random() * FIELD.height };
}

function crowdAt(pile: readonly Thing[], place: Point): number {
  return pile.filter((thing) => distance(thing, place) < COVERS_WITHIN).length;
}

function nextWanted({ pile, pockets, jars, filled }: Beach, random: Random): Kind {
  const onBeach = [...pile.map(({ kind }) => kind), ...pockets];
  const amountOf = (kind: Kind) => onBeach.filter((other) => other === kind).length;
  const inPlay = ALL_KINDS.slice(0, tideAfter(filled).kinds);
  const candidates = inPlay.filter((kind) => !jars.some((jar) => jar.kind === kind));
  const plentiful = candidates.filter((kind) => amountOf(kind) >= JAR_HOLDS);
  if (plentiful.length > 0) return oneOf(plentiful, random);
  return candidates.reduce((most, kind) => (amountOf(kind) > amountOf(most) ? kind : most));
}

function withOneMoreIn(jars: readonly Jar[], jar: number): Jar[] {
  return jars.map((old, index) => (index === jar ? { ...old, held: old.held + 1 } : old));
}

function isCovered(pile: readonly Thing[], index: number): boolean {
  const thing = pile[index]!;
  return pile.some((other, above) => above > index && distance(other, thing) < COVERS_WITHIN);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function oneOf<T>(choices: readonly T[], random: Random): T {
  return choices[Math.floor(random() * choices.length)]!;
}
