import type { Sky } from './daylight';

export type Voice = 'string' | 'bass';

export interface Note {
  voice: Voice;
  hertz: number;
  at: number;
  rings: number;
  loudness: number;
}

export interface Score {
  seconds: number;
  notes: readonly Note[];
}

export type FarmyardSound = 'birdsong' | 'few birds' | 'one cricket' | 'crickets' | 'breeze';

const BEATS_A_MINUTE = 90;
const BEATS_A_BAR = 4;
const SECONDS_A_BEAT = 60 / BEATS_A_MINUTE;
const BARS_A_SECTION = 4;

const RINGS = { melody: 2.6, chord: 2, bass: 1.9 };
const LOUDNESS = { melody: 0.3, chord: 0.11, bass: 0.26 };
const FIRST_BEAT_ACCENT = 1.15;

const PLUCKED = ['0.5:0 1.5:1 2.5:2 3.5:1', '1:0 2:1 2.5:2', '0.5:0 1:1 1.5:2 3:1'];

const BARS: readonly (readonly [bass: string, chord: string, melody: string])[] = [
  ['0:G2 2.5:D3', 'G3 B3 D4', '0:D4 1:A4 1.5:B4 3:F#4'],
  ['0:A2 3:E3', 'A3 C4 E4', '0.5:G4 1.5:E4 2.5:C5'],
  ['0:C3 2.5:G2', 'G3 C4 D4', '0.5:B4 1:G4 2:E4 3:D4'],
  ['0:B2', 'G3 B3 D4', '0:G4 3.5:A4'],
  ['0:E2 2.5:B2', 'G3 B3 D4', '0:B4 1:E5 1.5:D5 3:B4'],
  ['0:B2 3:F#2', 'F#3 A3 D4', '0.5:A4 1.5:F#4 2:D5'],
  ['0:C3 2.5:G2', 'G3 C4 E4', '0:C5 1.5:G4 2:E4 3:G4'],
  ['0:A2', 'A3 C4 E4', '0:A4 2.5:C5 3.5:B4'],
  ['0:G2 2.5:D3', 'G3 B3 D4', '0:D4 1:A4 1.5:B4 3:D5'],
  ['0:C3 3:G2', 'E3 G3 C4', '0.5:E5 1.5:C5 2.5:G4'],
  ['0:A2 2.5:E3', 'G3 C4 E4', '0:A4 1:C5 2:E4 3:G4'],
  ['0:D3 2:A2', 'F#3 A3 C4', '0:F#4 1:E4 2:A4'],
];

const STEPS_FROM_A: Record<string, number> = {
  C: -9,
  D: -7,
  E: -5,
  'F#': -3,
  G: -2,
  A: 0,
  B: 2,
};

function hertzOf(name: string): number {
  const steps = STEPS_FROM_A[name.slice(0, -1)]! + (Number(name.slice(-1)) - 4) * 12;
  return 440 * 2 ** (steps / 12);
}

const played = (line: string) =>
  line.split(' ').map((one) => {
    const [beat, what] = one.split(':') as [string, string];
    return { beat: Number(beat), what };
  });

function notesOf([bass, chord, melody]: (typeof BARS)[number], bar: number): Note[] {
  const note = (part: keyof typeof RINGS, beat: number, name: string): Note => ({
    voice: part === 'bass' ? 'bass' : 'string',
    hertz: hertzOf(name),
    at: (bar * BEATS_A_BAR + beat) * SECONDS_A_BEAT,
    rings: RINGS[part],
    loudness: LOUDNESS[part] * (beat === 0 ? FIRST_BEAT_ACCENT : 1),
  });
  const strings = chord.split(' ');
  return [
    ...played(bass).map(({ beat, what }) => note('bass', beat, what)),
    ...played(PLUCKED[Math.floor(bar / BARS_A_SECTION)]!).map(({ beat, what }) =>
      note('chord', beat, strings[Number(what)]!),
    ),
    ...played(melody).map(({ beat, what }) => note('melody', beat, what)),
  ];
}

export function composeTune(): Score {
  return {
    seconds: BARS.length * BEATS_A_BAR * SECONDS_A_BEAT,
    notes: BARS.flatMap(notesOf),
  };
}

const FARMYARD: Record<Sky, readonly FarmyardSound[]> = {
  day: ['birdsong', 'breeze'],
  evening: ['few birds', 'one cricket', 'breeze'],
  night: ['crickets', 'breeze'],
};

export const farmyardOf = (sky: Sky): readonly FarmyardSound[] => FARMYARD[sky];
