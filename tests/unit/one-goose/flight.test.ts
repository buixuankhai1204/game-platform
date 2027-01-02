import { describe, expect, it } from 'vitest';
import {
  beginFlight,
  geeseAfter,
  hasRoom,
  LOWEST_PLACE,
  NO_RETURN_TICKS,
  SMALLEST_GAP,
  speedFits,
  tick,
  TICKS_PER_SECOND,
  tiredGoose,
  WAY_IN_TICKS,
  type Flight,
  type Flock,
  type Wind,
} from '../../../src/logic/one-goose/flight';
import { levelAfter } from '../../../src/logic/one-goose/level';

const WINDS: readonly Wind[] = ['headwind', 'calm', 'tailwind'];
const AHEAD = 500;
const MIDDLE = 620;
const BEHIND = 740;
const ONE_TICK_BEFORE_RETURN = NO_RETURN_TICKS - 1;
const LAST_TICK = WAY_IN_TICKS - 1;

const flock: Flock = {
  geese: [320, 410, AHEAD, BEHIND, 830],
  falls: [],
  start: MIDDLE,
  wind: 'calm',
  level: levelAfter(0),
};
const tiring: Flock = { ...flock, falls: [{ goose: 2, signAtMs: 1000, way: 160 }] };

function flightWith(changes: Partial<Flight>, of: Flock = flock): Flight {
  return { ...beginFlight(of), y: MIDDLE, faster: 0, ...changes };
}

function fly(flight: Flight, of: Flock, ticks: number, held: boolean): Flight {
  let flown = flight;
  for (let count = 0; count < ticks; count++) flown = tick(flown, of, held);
  return flown;
}

describe('speed and place', () => {
  it.each([
    ['headwind', 244.8, -459],
    ['calm', 340, -340],
    ['tailwind', 459, -244.8],
  ] as const)('%s changes how fast the speed is gained and lost', (wind, gain, loss) => {
    const half = TICKS_PER_SECOND / 2;
    const windy = { ...flock, wind };
    const slow = flightWith({ faster: -100 });
    expect(fly(slow, windy, half, true).faster).toBeCloseTo(-100 + gain / 2);
    expect(fly(slow, windy, half, false).faster).toBeCloseTo(-100 + loss / 2);
  });

  it('starts at the same speed of its own, whatever the flock', () => {
    expect(beginFlight(flock).faster).toBe(-60);
    expect(beginFlight({ ...flock, level: levelAfter(40) }).faster).toBe(-360);
  });

  it('stays between the lowest and the highest speed', () => {
    expect(tick(flightWith({ faster: 199 }), flock, true).faster).toBe(200);
    expect(tick(flightWith({ faster: -359 }), flock, false).faster).toBe(-360);
  });

  it('moves ahead when faster and falls back when slower, by its speed', () => {
    expect(tick(flightWith({ faster: 200 }), flock, true).y).toBeCloseTo(MIDDLE - 200 / 120);
    expect(tick(flightWith({ faster: -360 }), flock, false).y).toBeCloseTo(MIDDLE + 3);
  });

  it('flies with the flock at the lowest place, and leaves it again', () => {
    const lowest = tick(flightWith({ y: LOWEST_PLACE - 1, faster: -300 }), flock, false);
    expect(lowest).toMatchObject({ y: LOWEST_PLACE, faster: 0 });
    expect(tick(lowest, flock, true).y).toBeLessThan(LOWEST_PLACE);
  });
});

describe('room and speed', () => {
  it('needs 85 units to the goose ahead and to the one behind', () => {
    expect(hasRoom(AHEAD + 85, flock.geese)).toBe(true);
    expect(hasRoom(AHEAD + 84.9, flock.geese)).toBe(false);
    expect(hasRoom(BEHIND - 85, flock.geese)).toBe(true);
    expect(hasRoom(BEHIND - 84.9, flock.geese)).toBe(false);
  });

  it('needs a gap of 205, but for a rounding error', () => {
    expect(hasRoom(100, [0, 205])).toBe(true);
    expect(hasRoom(100, [0, 205 - 1e-9])).toBe(true);
    expect(hasRoom(100, [0, 204.99])).toBe(false);
  });

  it('needs the same width while a goose falls back', () => {
    const msToWidth = (width: number) => 1900 + ((BEHIND - AHEAD - width) / 110) * 1000;
    const place = BEHIND - 100;
    expect(hasRoom(place, geeseAfter(tiring, msToWidth(205)))).toBe(true);
    expect(hasRoom(place, geeseAfter(tiring, msToWidth(204.99)))).toBe(false);
  });

  it('has none ahead of or behind the whole line', () => {
    expect(hasRoom(0, flock.geese)).toBe(false);
    expect(hasRoom(1000, flock.geese)).toBe(false);
  });

  it('fits up to 60 units a second faster or slower', () => {
    expect([60, 60.1, -60, -60.1].map(speedFits)).toEqual([true, false, true, false]);
  });
});

describe('turning in', () => {
  const steady = (flight: Flight) => tick({ ...flight, y: MIDDLE, faster: 0 }, flock, true);

  it('takes 500 ms to the point of no return and 400 ms from there', () => {
    let flight = flightWith({});
    for (let count = 0; count < TICKS_PER_SECOND * 0.5; count++) flight = steady(flight);
    expect(flight.wayIn).toBe(NO_RETURN_TICKS);
    for (let count = 1; count < TICKS_PER_SECOND * 0.4; count++) flight = steady(flight);
    expect(flight.end).toBeNull();
    expect(steady(flight).end).toBe('joined');
  });

  it.each([
    ['room', { y: AHEAD + 75 }],
    ['the speed', { faster: 90 }],
  ])('leans back as fast as it came when %s is lost just before the point', (_, lost) => {
    const flight = flightWith({ wayIn: ONE_TICK_BEFORE_RETURN, ...lost });
    expect(tick(flight, flock, false)).toMatchObject({
      wayIn: ONE_TICK_BEFORE_RETURN - 1,
      end: null,
    });
    expect(tick({ ...flight, wayIn: 0 }, flock, false).wayIn).toBe(0);
  });

  it('goes on after the point whatever the speed, and the button still steers', () => {
    const flight = flightWith({ wayIn: NO_RETURN_TICKS, faster: 150 });
    expect(tick(flight, flock, true).wayIn).toBe(NO_RETURN_TICKS + 1);
    expect(tick(flight, flock, true).faster).toBeGreaterThan(150);
  });

  it('bumps less than 70 units from a goose, up to the last moment', () => {
    const inside = { y: AHEAD + 69.9 };
    const outside = { y: AHEAD + 70.1 };
    expect(tick(flightWith({ ...inside, wayIn: LAST_TICK }), flock, true).end).toBe('bumped');
    expect(tick(flightWith({ ...outside, wayIn: LAST_TICK }), flock, true).end).toBe('joined');
    expect(tick(flightWith({ ...inside, wayIn: NO_RETURN_TICKS }), flock, true).end).toBe('bumped');
    expect(tick(flightWith({ ...outside, wayIn: NO_RETURN_TICKS }), flock, true).end).toBeNull();
  });

  it('touches nobody before the point', () => {
    const flight = flightWith({ y: AHEAD, wayIn: ONE_TICK_BEFORE_RETURN });
    expect(tick(flight, flock, true).end).toBeNull();
  });

  it('changes nothing once the flight has ended', () => {
    const ended = flightWith({ end: 'bumped' });
    expect(tick(ended, flock, true)).toBe(ended);
  });
});

describe('the cloud', () => {
  const beak = MIDDLE - 35;

  it('ends the sky when its edge reaches the beak, not before', () => {
    expect(tick(flightWith({ cloud: beak }), flock, true).end).toBe('sky ended');
    expect(tick(flightWith({ cloud: beak - 1 }), flock, true).end).toBeNull();
  });

  it('comes too late in the tick that reaches the point of no return, and after it', () => {
    const atThePoint = flightWith({ cloud: beak, wayIn: ONE_TICK_BEFORE_RETURN });
    expect(tick(atThePoint, flock, true)).toMatchObject({ wayIn: NO_RETURN_TICKS, end: null });
    const after = flightWith({ cloud: beak, wayIn: NO_RETURN_TICKS });
    expect(tick(after, flock, true).end).toBeNull();
  });

  it('ends the sky one tick before the point', () => {
    const before = flightWith({ cloud: beak, wayIn: ONE_TICK_BEFORE_RETURN - 1 });
    expect(tick(before, flock, true).end).toBe('sky ended');
  });
});

describe('a tired goose', () => {
  const tiredPlace = (ms: number) => geeseAfter(tiring, ms)[2];

  it('shows it for 900 ms, falls back at 110 a second and stops 80 from the next', () => {
    expect(tiredPlace(1900)).toBe(AHEAD);
    expect(tiredPlace(2900)).toBeCloseTo(AHEAD + 110);
    expect(tiredPlace(9000)).toBe(BEHIND - 80);
  });

  it('looks tired from the sign until it has stopped', () => {
    const stops = 1900 + (160 / 110) * 1000;
    const times = [999, 1000, stops - 1, stops + 1];
    expect(times.map((ms) => tiredGoose(tiring, ms))).toEqual([null, 2, 2, null]);
  });

  it('moves the gap ahead by one goose', () => {
    expect(hasRoom(MIDDLE, tiring.geese)).toBe(true);
    const after = geeseAfter(tiring, 9000);
    expect(hasRoom(MIDDLE, after)).toBe(false);
    expect(hasRoom(AHEAD + 30, after)).toBe(true);
  });

  it('falls with the time of the flight, and not past the point of no return', () => {
    const flight = flightWith({ fallsMs: 2000 }, tiring);
    expect(tick(flight, tiring, true).geese[2]).toBeGreaterThan(AHEAD + 11);
    const turnedIn = { ...flight, wayIn: NO_RETURN_TICKS };
    expect(tick(turnedIn, tiring, true)).toMatchObject({ geese: flight.geese, fallsMs: 2000 });
  });
});

it.each(WINDS)('one button for the rest of the way in joins from the point, in %s', (wind) => {
  const narrow = { ...flock, wind, geese: [0, AHEAD, AHEAD + SMALLEST_GAP, 2000] };
  const lost: string[] = [];
  for (let place = 85; place <= 120; place += 2.5) {
    for (let faster = -60; faster <= 60; faster += 5) {
      const flight = flightWith({ y: AHEAD + place, faster, wayIn: NO_RETURN_TICKS }, narrow);
      const ends = [true, false].map((held) => fly(flight, narrow, 48, held).end);
      if (!ends.includes('joined')) lost.push(`${place} at ${faster}`);
    }
  }
  expect(lost).toEqual([]);
});
