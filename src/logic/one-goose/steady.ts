import {
  beginFlight,
  CLOUD_START,
  GAIN,
  geeseAfter,
  hasBegun,
  hasGapBehind,
  LOSS,
  msToCloud,
  placeOf,
  tick,
  TICKS_PER_SECOND,
  type Flight,
  type Flock,
} from './flight';

const SEEN_LATE_TICKS = 18;
const FREE_TICKS = 96;
const SAME_BUTTON_TICKS = 12;
const LEFT_MS = 600;
const SOONEST_JOIN_MS = 2600;

export function gapForSteadyFlyer(flock: Flock): number | null {
  const gap = flock.geese.findIndex(
    (_, goose) =>
      hasGapBehind(flock.geese, goose) &&
      isInTime(flock, goose) &&
      joinsInTime(...onlyGeeseOf(flock, goose)) &&
      joinsInTime(flock, goose),
  );
  return gap < 0 ? null : gap;
}

export function flySteadily(flock: Flock, gap: number): Flight {
  let flight = beginFlight(flock);
  const seen: Flight[] = [];
  let held = false;
  let changedAt = 0;
  for (let now = 0; !flight.end; now++) {
    seen.push(flight);
    const late = seen[now - SEEN_LATE_TICKS];
    if (late && now >= FREE_TICKS && now - changedAt >= SAME_BUTTON_TICKS) {
      const holds = steadyFlyerHolds(late, flock, gap);
      if (holds !== held) changedAt = now;
      held = holds;
    }
    flight = tick(flight, flock, held);
  }
  return flight;
}

export function steadyFlyerHolds(seen: Flight, flock: Flock, gap: number): boolean {
  const { y, faster, geese, fallsMs } = seen;
  const reckoned = y - (faster * SEEN_LATE_TICKS) / TICKS_PER_SECOND;
  const change = faster < 0 ? GAIN[flock.wind] : -LOSS[flock.wind];
  const stopping = reckoned + faster ** 2 / (2 * change);
  return stopping > middleOf(geese, gapAfter(flock, gap, fallsMs));
}

export function gapAfter(flock: Flock, gap: number, fallsMs: number): number {
  return flock.falls.reduce(
    (ahead, fall) => (fall.goose === ahead && hasBegun(fall, fallsMs) ? ahead - 1 : ahead),
    gap,
  );
}

function middleOf(geese: readonly number[], ahead: number): number {
  return (placeOf(geese, ahead) + placeOf(geese, ahead + 1)) / 2;
}

function isInTime(flock: Flock, gap: number): boolean {
  const lastPlace = middleOf(geeseAfter(flock, Infinity), gapAfter(flock, gap, Infinity));
  return msToCloud(lastPlace, CLOUD_START, flock.level.cloudSpeed) >= SOONEST_JOIN_MS;
}

function joinsInTime(flock: Flock, gap: number): boolean {
  const { end, y, cloud } = flySteadily(flock, gap);
  return end === 'joined' && msToCloud(y, cloud, flock.level.cloudSpeed) >= LEFT_MS;
}

function onlyGeeseOf(flock: Flock, gap: number): [Flock, number] {
  const first = gapAfter(flock, gap, Infinity);
  const falls = flock.falls
    .filter(({ goose }) => goose > first && goose <= gap)
    .map((fall) => ({ ...fall, goose: fall.goose - first }));
  return [{ ...flock, geese: flock.geese.slice(first, gap + 2), falls }, gap - first];
}
