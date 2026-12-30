import { KIND_MIX, MODE_SECONDS, PECK_DUE_SECONDS } from './rules';

export type Kind = (typeof KIND_MIX)[number];
export type Mode = 'walk' | 'stand' | 'peck';

export const NEXT_MODE: Record<Mode, Mode> = { walk: 'peck', peck: 'stand', stand: 'walk' };

export type Span = readonly [shortest: number, longest: number];

export const within = ([shortest, longest]: Span, random: () => number) =>
  shortest + random() * (longest - shortest);

export function modeSeconds(kind: Kind, mode: Mode, random: () => number): number {
  return within(MODE_SECONDS[kind][mode], random);
}

export function secondsUntilPeckIsDue(random: () => number): number {
  return within(PECK_DUE_SECONDS, random);
}

export function kindsFor(count: number, random: () => number): Kind[] {
  const kinds = Array.from({ length: count }, (_, at) => KIND_MIX[at % KIND_MIX.length]!);
  for (let last = kinds.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [kinds[last], kinds[other]] = [kinds[other]!, kinds[last]!];
  }
  return kinds;
}
