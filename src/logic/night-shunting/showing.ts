import type { Arrival, Happened, Happening, Yard } from './yard';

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

export function show(before: Yard, happened: readonly Happened[]): Showing | null {
  let previous = before;
  let isAnnounced = true;
  const steps = happened.map(({ happening, yard }): Step => {
    if (happening.kind === 'arrived') isAnnounced = false;
    if (happening.kind === 'announced') isAnnounced = true;
    const next = isAnnounced ? yard.next : null;
    const shown = { ...whileShown(happening, previous, yard), next };
    previous = yard;
    return { happening, yard: shown };
  });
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

function whileShown({ kind }: Happening, before: Yard, after: Yard): Yard {
  if (kind === 'refused') return before;
  return kind === 'trainLeft' ? { ...after, sidings: before.sidings } : after;
}
