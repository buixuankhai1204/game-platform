export interface Season {
  readonly kinds: number;
  readonly beesKept: number;
}

const FIRST_KINDS = 4;
const MOST_KINDS = 7;
const HOME_FOR_A_KIND = 5;
const FIRST_KEPT = 1;
const MOST_KEPT = 6;
const HOME_FOR_A_KEPT_BEE = 8;

export function seasonAfter(home: number): Season {
  return {
    kinds: Math.min(MOST_KINDS, FIRST_KINDS + Math.floor(home / HOME_FOR_A_KIND)),
    beesKept: Math.min(MOST_KEPT, FIRST_KEPT + Math.floor(home / HOME_FOR_A_KEPT_BEE)),
  };
}
