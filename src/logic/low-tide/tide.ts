const FIRST_KINDS = 4;
const MOST_KINDS = 8;
const JARS_PER_NEW_KIND = 3;
const FIRST_PICKS = 7;
const FEWEST_PICKS = 4;
const JARS_PER_FASTER_WAVE = 4;

export interface Tide {
  readonly kinds: number;
  readonly picksBetweenWaves: number;
}

export function tideAfter(filledJars: number): Tide {
  return {
    kinds: Math.min(MOST_KINDS, FIRST_KINDS + Math.floor(filledJars / JARS_PER_NEW_KIND)),
    picksBetweenWaves: Math.max(
      FEWEST_PICKS,
      FIRST_PICKS - Math.floor(filledJars / JARS_PER_FASTER_WAVE),
    ),
  };
}
