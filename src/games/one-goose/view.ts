import { Math as PhaserMath, type Scene } from 'phaser';
import {
  beginFlight,
  hasGapBehind,
  NO_RETURN_TICKS,
  placeOf,
  speedFits,
  tick,
  TICK_MS,
  tiredGoose,
  WAY_IN_TICKS,
  type Flight,
  type Flock,
} from '../../logic/one-goose/flight';
import { shareOfTick, TICKS_BETWEEN, type Round } from '../../logic/one-goose/round';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const FIELD = '#dcc78a';
export const INK = '#2b2a1f';

const FIELD_COLOUR = 0xdcc78a;
const INK_COLOUR = 0x2b2a1f;
const GOOSE_COLOUR = 0x6f6250;
const TIRED_COLOUR = 0xa39a8a;
const OUR_COLOUR = 0xfff4dc;
const SCARF_COLOUR = 0xc8332b;
const CLOUD_COLOUR = 0xe9edf0;
const FAR = 6000;
const GOOSE = { width: 110, length: 70 };
const OWN_SKY_ASIDE = 190;
const CLOUD_SHORT_OF_LINE = 80;
const TURNS_OFF_BY = 420;
const CLOSED = 90;
const DRAWN_PAST_THE_ENDS = 12;
const SHARE_AT_RETURN = 0.4;
const LEAVES = { from: 400, to: 800 };
const COMES = { from: 600, to: 1200 };
const GLIDES = { from: 400, to: 1200 };

const { Clamp, Linear, Interpolation, Vector2 } = PhaserMath;

export interface Place {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Parts {
  readonly goose: Place;
  readonly line: readonly (Place & { readonly tired: boolean })[];
  readonly gaps: readonly Place[];
  readonly cloudEdge: number;
  readonly speedFits: boolean;
}

export interface Board {
  draw(round: Round): void;
  parts(): Parts | null;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Passing {
  readonly flock: Flock;
  readonly flight: Flight;
  readonly aside: number;
  readonly alpha: number;
}

const lineX = (y: number) => 420 + (110 * y) / HEIGHT;
const shareOf = (ms: number, { from, to }: typeof LEAVES) => Clamp((ms - from) / (to - from), 0, 1);
const around = ({ x, y }: Point, width: number, height: number): Place => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

function shareOfWayIn(wayIn: number): number {
  if (wayIn <= NO_RETURN_TICKS) return (SHARE_AT_RETURN * wayIn) / NO_RETURN_TICKS;
  const last = (wayIn - NO_RETURN_TICKS) / (WAY_IN_TICKS - NO_RETURN_TICKS);
  return Linear(SHARE_AT_RETURN, 1, last);
}

function flightNow(round: Round): Flight {
  const { flight, flock, held } = round;
  const next = tick(flight, flock, held);
  const ahead = (from: number, to: number) => Linear(from, to, shareOfTick(round));
  return {
    ...flight,
    y: ahead(flight.y, next.y),
    wayIn: ahead(flight.wayIn, next.wayIn),
    cloud: ahead(flight.cloud, next.cloud),
    geese: flight.geese.map((goose, nth) => ahead(goose, placeOf(next.geese, nth))),
  };
}

function ourPlace({ y, wayIn }: Flight): Point {
  return { x: lineX(y) - OWN_SKY_ASIDE * (1 - shareOfWayIn(wayIn)), y };
}

function glide(from: Flight, to: Flight, ms: number): Point {
  const share = shareOf(ms, GLIDES);
  const fallsBackBy = (-to.faster * (GLIDES.to - GLIDES.from)) / 1000;
  const rest = 1 - share;
  const y =
    from.y * (1 + 2 * share) * rest ** 2 +
    to.y * share ** 2 * (3 - 2 * share) -
    fallsBackBy * share ** 2 * rest;
  return { x: lineX(y) - OWN_SKY_ASIDE * Interpolation.SmoothStep(share, 0, 1), y };
}

function lineToTheEdges(geese: readonly number[]): number[] {
  const past = Array.from({ length: DRAWN_PAST_THE_ENDS }, (_, nth) => (nth + 1) * CLOSED);
  const last = placeOf(geese, geese.length - 1);
  return [
    ...past.map((way) => placeOf(geese, 0) - way),
    ...geese,
    ...past.map((way) => last + way),
  ];
}

export function createBoard(scene: Scene): Board {
  const pen = scene.add.graphics();
  const veil = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, FAR, FAR, FIELD_COLOUR, 0.8);
  let drawn: Parts | null = null;

  const drawGoose = ({ x, y }: Point, colour: number, alpha: number, tilt = 0) => {
    const { width, length } = GOOSE;
    pen.save();
    pen.translateCanvas(x, y).rotateCanvas(tilt);
    pen.fillStyle(colour, alpha).lineStyle(4, INK_COLOUR, alpha);
    const wings = [-width / 2, 14, 0, -12, width / 2, 14] as const;
    pen.fillTriangle(...wings).strokeTriangle(...wings);
    pen.fillEllipse(0, 0, 26, length).strokeEllipse(0, 0, 26, length);
    pen.restore();
  };

  const drawPassing = ({ flock, flight, aside, alpha }: Passing) => {
    const edge = flight.cloud;
    const rightAt = (y: number) => lineX(y) - CLOUD_SHORT_OF_LINE;
    const bank = [
      new Vector2(-FAR, -FAR),
      new Vector2(rightAt(-FAR), -FAR),
      new Vector2(rightAt(edge), edge),
      new Vector2(-FAR, edge),
    ];
    pen.fillStyle(CLOUD_COLOUR, alpha).fillPoints(bank, true);
    pen.lineStyle(8, INK_COLOUR, alpha).lineBetween(-FAR, edge - 4, rightAt(edge), edge - 4);
    const tired = placeOf(flight.geese, tiredGoose(flock, flight.fallsMs) ?? -1);
    for (const y of lineToTheEdges(flight.geese)) {
      const isTired = y === tired;
      const colour = isTired ? TIRED_COLOUR : GOOSE_COLOUR;
      drawGoose({ x: lineX(y) + aside, y }, colour, alpha, isTired ? 0.5 : 0);
    }
    return tired;
  };

  const drawOurs = (at: Point, fits: boolean) => {
    if (fits) {
      pen.lineStyle(6, INK_COLOUR);
      for (const wing of [-50, 50]) pen.lineBetween(at.x + wing, at.y + 24, at.x + wing, at.y + 74);
    }
    drawGoose(at, OUR_COLOUR, 1);
    pen.fillStyle(SCARF_COLOUR).fillRect(at.x - 15, at.y - 22, 30, 12);
  };

  const passingOf = (round: Round): { passing: Passing[]; ours: Point } => {
    const { flock, coming } = round;
    const flight = flightNow(round);
    if (!coming)
      return { passing: [{ flock, flight, aside: 0, alpha: 1 }], ours: ourPlace(flight) };
    const ms = (TICKS_BETWEEN - coming.inTicks + shareOfTick(round)) * TICK_MS;
    const gone = shareOf(ms, LEAVES);
    const here = shareOf(ms, COMES);
    const next = beginFlight(coming.flock);
    return {
      passing: [
        { flock, flight, aside: gone * TURNS_OFF_BY, alpha: 1 - gone },
        { flock: coming.flock, flight: next, aside: (1 - here) * TURNS_OFF_BY, alpha: here },
      ],
      ours: glide(flight, next, ms),
    };
  };

  return {
    draw(round) {
      pen.clear();
      veil.setVisible(round.phase === 'paused');
      drawn = null;
      if (round.phase === 'ready' || round.phase === 'over') return;
      const { passing, ours } = passingOf(round);
      const fits = !round.coming && speedFits(round.flight.faster);
      const tired = passing.map(drawPassing);
      drawOurs(ours, fits);
      const nearest = passing.length - 1;
      const { flight, aside } = passing[nearest]!;
      const { geese, cloud } = flight;
      const { width, length } = GOOSE;
      drawn = {
        goose: around(ours, width, length),
        line: geese.map((y) => ({
          ...around({ x: lineX(y) + aside, y }, width, length),
          tired: y === tired[nearest],
        })),
        gaps: geese.flatMap((ahead, goose) => {
          if (!hasGapBehind(geese, goose)) return [];
          const behind = placeOf(geese, goose + 1);
          const y = (ahead + behind) / 2;
          return [around({ x: lineX(y) + aside, y }, width, behind - ahead - length)];
        }),
        cloudEdge: cloud,
        speedFits: fits,
      };
    },
    parts: () => drawn,
  };
}
