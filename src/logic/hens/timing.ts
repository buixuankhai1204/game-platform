export interface Timer {
  milliseconds: number;
  started: boolean;
}

export type Bests = Readonly<Record<number, number>>;

export const NEW_TIMER: Timer = { milliseconds: 0, started: false };

export function startTimer(timer: Timer): Timer {
  return timer.started ? timer : { ...timer, started: true };
}

export function runTimer(timer: Timer, seconds: number, playing: boolean): Timer {
  if (!timer.started || !playing) return timer;
  return { ...timer, milliseconds: timer.milliseconds + seconds * 1000 };
}

export function timeText(milliseconds: number): string {
  const tenths = Math.floor(Math.round(milliseconds) / 100);
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `${Math.floor(tenths / 600)}:${seconds}.${tenths % 10}`;
}

export function keepBest(
  bests: Bests,
  level: number,
  milliseconds: number,
): { bests: Bests; isNew: boolean } {
  const time = Math.round(milliseconds);
  const best = bests[level];
  if (best !== undefined && time >= best) return { bests, isNew: false };
  return { bests: { ...bests, [level]: time }, isNew: true };
}
