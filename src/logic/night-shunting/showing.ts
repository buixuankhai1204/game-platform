import { difficultyAfter } from './timetable';
import { TRAIN_LENGTH, type Arrival, type Happening, type Yard } from './yard';

export const SHOWN_FOR_MS = 200;

export interface ShownYard extends Omit<Yard, 'next'> {
  readonly next: Arrival | null;
}

export interface Step {
  readonly happening: Happening;
  readonly yard: ShownYard;
}

export interface Showing {
  readonly steps: readonly Step[];
  readonly forMs: number;
}

export function show(before: Yard, happenings: readonly Happening[]): Showing | null {
  const steps: Step[] = [];
  let yard: ShownYard = before;
  for (const happening of happenings) {
    steps.push({ happening, yard: during(yard, happening) });
    yard = after(yard, happening);
  }
  return steps.length > 0 ? { steps, forMs: 0 } : null;
}

export function advance({ steps, forMs }: Showing, elapsedMs: number): Showing | null {
  const later = forMs + elapsedMs;
  return later < steps.length * SHOWN_FOR_MS ? { steps, forMs: later } : null;
}

export function currentStep({ steps, forMs }: Showing): Step & { done: number } {
  const index = Math.floor(forMs / SHOWN_FOR_MS);
  return { ...(steps[index] as Step), done: forMs / SHOWN_FOR_MS - index };
}

export function begunBetween(before: Showing, now: Showing | null): Happening[] {
  const begun = ({ forMs }: Showing) => Math.floor(forMs / SHOWN_FOR_MS) + 1;
  const end = now ? begun(now) : before.steps.length;
  return before.steps.slice(begun(before), end).map(({ happening }) => happening);
}

function during(yard: ShownYard, happening: Happening): ShownYard {
  switch (happening.kind) {
    case 'trainLeft':
      return { ...yard, trains: yard.trains + 1 };
    case 'refused':
      return yard;
    default:
      return after(yard, happening);
  }
}

function after(yard: ShownYard, happening: Happening): ShownYard {
  const { sidings, next, trains } = yard;
  switch (happening.kind) {
    case 'moved': {
      const { from, to, count } = happening;
      const group = sidings[from]?.slice(-count) ?? [];
      return {
        trains,
        chosen: null,
        next: next && { ...next, movesLeft: next.movesLeft - 1 },
        sidings: sidings.map((wagons, index) => {
          if (index === from) return wagons.slice(0, -count);
          return index === to ? [...wagons, ...group] : wagons;
        }),
      };
    }
    case 'trainLeft':
      return {
        ...yard,
        trains: trains + 1,
        sidings: sidings.map((wagons, index) =>
          index === happening.siding ? wagons.slice(0, -TRAIN_LENGTH) : wagons,
        ),
      };
    case 'arrived':
      return {
        ...yard,
        next: null,
        sidings: sidings.map((wagons, index) =>
          index === happening.siding ? [...wagons, happening.colour] : wagons,
        ),
      };
    case 'announced': {
      const { siding, colour } = happening;
      return { ...yard, next: { siding, colour, movesLeft: difficultyAfter(trains).moves } };
    }
    case 'refused':
      return { ...yard, chosen: happening.siding };
    case 'full':
      return yard;
  }
}
