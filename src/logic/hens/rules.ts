export const YARD = { width: 9, length: 14 };
export const FENCE_HEIGHT = 0.7;
export const FENCE_POST_WIDTH = 0.14;
export const FARMER_HEIGHT = 1.75;

export const FIRST_LEVEL_HENS = 5;
export const MOST_HENS = 30;

export const FARMER_SPEED = 3;
export const HEN_LENGTH = 0.8;
export const SMALLEST_FAR_HEN_PX = 20;
export const HEN_SPEED_LIMIT = 2;
export const FASTEST_WALK = 1.95;
export const HEN_SPEEDS = { wanderer: 0.8, dawdler: 0.5, sprinter: 1.8, shy: 1.2 };
export const KIND_MIX = ['wanderer', 'wanderer', 'dawdler', 'sprinter', 'shy'] as const;
const USUAL_SECONDS = { walk: [2, 5], peck: [1, 2], stand: [0.5, 1.5] } as const;
export const MODE_SECONDS = {
  wanderer: USUAL_SECONDS,
  dawdler: { walk: [1, 2], peck: [4, 7], stand: [0.5, 1.5] },
  sprinter: { walk: [0.8, 1.6], peck: [0.5, 1], stand: [0.5, 1.5] },
  shy: USUAL_SECONDS,
} as const;
export const TURN_AWAY_DISTANCE = 0.9;
export const FENCE_ROOM = 0.1;
export const SHY_DISTANCE = 2;
export const KEEP_APART = 0.7;
export const HEN_ROOM = 0.5;
export const FARMER_ROOM = 0.5;
export const HEADING_HELD_SECONDS = 0.4;
export const HEADING_KEPT_SECONDS = 0.2;
export const CROWDED_SECONDS_LIMIT = 1;
export const PECK_AT_LEAST_EVERY_SECONDS = 15;
export const PECK_DUE_SECONDS = [7, 11] as const;

export const FRIGHT_SPEED = 2.6;
export const FRIGHT_SECONDS = [1, 2] as const;
export const FRIGHT_TURN_SECONDS = 0.4;
export const FRIGHT_TURN = (40 * Math.PI) / 180;

export const REACH = 1.2;
export const TOUCH_REACH_PX = 28;
export const PICK_GAP_SECONDS = 0.6;
export const PICKED_LOOKS_ALIKE_WITHIN_SECONDS = 0.6;
export const ROUND_OVER_WAIT_SECONDS = 0.5;
export const NEXT_ROUND_WITHIN_SECONDS = 1;

export const LONGEST_STEP_SECONDS = 1 / 30;
export const LONGEST_FRAME_SECONDS = 0.25;

export const HUD_BAR_PX = 64;
export const HUD_STRIP_PX = 72;
export const BUTTON_PX = 48;
export const SMALLEST_BUTTON_PX = 44;
export const SMALLEST_TEXT_PX = 14;

export const FULL_PIXEL_RATIO = 2;
export const LIGHTER_PIXEL_RATIO = 1;
export const SLOW_FRAMES_PER_SECOND = 30;
export const SLOW_SECONDS = 2;
export const LARGEST_DOWNLOAD_BYTES = 6_000_000;

export function hensIn(level: number): number {
  return Math.min(FIRST_LEVEL_HENS + level - 1, MOST_HENS);
}
