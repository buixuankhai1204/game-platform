import { KIND_MIX } from './rules';

export type Kind = (typeof KIND_MIX)[number];
export type Mode = 'walk' | 'stand' | 'peck';

type Span = readonly [shortest: number, longest: number];

const USUAL: Record<Mode, Span> = { walk: [2, 5], peck: [1, 2], stand: [0.5, 1.5] };

export const MODE_SECONDS: Record<Kind, Record<Mode, Span>> = {
  wanderer: USUAL,
  dawdler: { walk: [1, 2], peck: [4, 7], stand: [0.5, 1.5] },
  sprinter: { walk: [0.8, 1.6], peck: [0.5, 1], stand: [0.5, 1.5] },
  shy: USUAL,
};

export const NEXT_MODE: Record<Mode, Mode> = { walk: 'peck', peck: 'stand', stand: 'walk' };

export const ROOM = 0.9;
export const FENCE_ROOM = 0.1;

export function modeSeconds(kind: Kind, mode: Mode, random: () => number): number {
  const [shortest, longest] = MODE_SECONDS[kind][mode];
  return shortest + random() * (longest - shortest);
}

export function kindsFor(count: number, random: () => number): Kind[] {
  const kinds = Array.from({ length: count }, (_, at) => KIND_MIX[at % KIND_MIX.length]!);
  for (let last = kinds.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [kinds[last], kinds[other]] = [kinds[other]!, kinds[last]!];
  }
  return kinds;
}
