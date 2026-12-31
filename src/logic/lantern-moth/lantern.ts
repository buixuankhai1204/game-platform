import type { Craft } from './craft';

export const NOTCHES = 24;

const FEWEST_TURNS = 3;
const MOST_TURNS = 21;

export interface Ring {
  readonly gapStart: number;
  readonly partner: number | null;
}

export interface Lantern {
  readonly rings: readonly Ring[];
  readonly gap: number;
}

export function lightReach({ rings, gap }: Lantern): number[] {
  return Array.from({ length: NOTCHES }, (_, notch) => {
    const firstClosed = rings.findIndex(({ gapStart }) => wrapped(notch - gapStart) >= gap);
    return firstClosed === -1 ? rings.length : firstClosed;
  });
}

export function isOpen(lantern: Lantern): boolean {
  return lightReach(lantern).includes(lantern.rings.length);
}

export function turn(lantern: Lantern, ring: number, notches: number): Lantern {
  const direction = Math.sign(notches);
  let turned = lantern;
  for (let left = Math.abs(notches); left > 0 && !isOpen(turned); left--) {
    turned = rotate(turned, ring, direction);
  }
  return turned;
}

export function notchesBetween(before: Lantern, after: Lantern, ring: number): number {
  const away = wrapped((after.rings[ring]?.gapStart ?? 0) - (before.rings[ring]?.gapStart ?? 0));
  return Math.min(away, NOTCHES - away);
}

export function createLantern(craft: Craft, random: () => number): Lantern {
  const partners = choosePartners(craft, random);
  const wayOut = below(NOTCHES, random);
  let lantern: Lantern = {
    gap: craft.gap,
    rings: partners.map((partner) => ({
      gapStart: wrapped(wayOut - below(craft.gap, random)),
      partner,
    })),
  };
  partners.forEach((partner, ring) => {
    if (partner !== null && partner < ring) return;
    const notches = FEWEST_TURNS + below(MOST_TURNS - FEWEST_TURNS + 1, random);
    lantern = rotate(lantern, ring, notches);
  });
  while (isOpen(lantern)) lantern = rotate(lantern, craft.rings - 1, 1);
  return lantern;
}

function rotate(lantern: Lantern, turnedRing: number, notches: number): Lantern {
  const partner = lantern.rings[turnedRing]?.partner;
  const rings = lantern.rings.map((ring, index) => {
    if (index === turnedRing) return { ...ring, gapStart: wrapped(ring.gapStart + notches) };
    if (index === partner) return { ...ring, gapStart: wrapped(ring.gapStart - notches) };
    return ring;
  });
  return { ...lantern, rings };
}

function choosePartners({ rings, pairs }: Craft, random: () => number): (number | null)[] {
  const partners = Array.from({ length: rings }, (): number | null => null);
  const firsts = pairs === 2 ? [0, 2] : pairs === 1 ? [below(rings - 1, random)] : [];
  for (const first of firsts) {
    partners[first] = first + 1;
    partners[first + 1] = first;
  }
  return partners;
}

function below(count: number, random: () => number): number {
  return Math.min(count - 1, Math.floor(random() * count));
}

function wrapped(notch: number): number {
  return ((notch % NOTCHES) + NOTCHES) % NOTCHES;
}
