import { KIND_MIX, MODE_SECONDS } from './rules';

export type Kind = (typeof KIND_MIX)[number];
export type Mode = 'walk' | 'stand' | 'peck';

export const NEXT_MODE: Record<Mode, Mode> = { walk: 'peck', peck: 'stand', stand: 'walk' };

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
