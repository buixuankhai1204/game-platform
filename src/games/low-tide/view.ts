import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import {
  ALL_KINDS,
  FIELD,
  JAR_HOLDS,
  JARS,
  POCKETS,
  uncoveredThings,
  type Happening,
  type Jar,
  type Kind,
  type Point,
  type Thing,
} from '../../logic/low-tide/beach';
import type { Mark } from '../../logic/low-tide/marking';
import { WAVE_MS, type Round } from '../../logic/low-tide/round';
import { drawScenery, EDGE_HEIGHT, edgeTexture, INK, WATERS } from './scenery';
import { drawThings, textureOf } from './things';

export const WIDTH = 750;
export const HEIGHT = 1334;

const FIELD_LEFT = (WIDTH - FIELD.width) / 2;
const FIELD_TOP = 440;
const JAR_ROW = { y: 250, apart: 225 };
const JAR_SCALE = 0.68;
const JAR_PLACES: Point[] = [
  { x: -45, y: 43 },
  { x: 45, y: 43 },
  { x: 0, y: -31 },
];
const POCKET_ROW = { y: 1235, apart: 170 };
const WATER_TOP = 890;
const WAVE_RISES = 480;
const WASHED_FROM = 400;
const BOB = { height: 5, everyMs: 5000, drift: 0.008 };
const FLIGHT = { ms: 220, lift: 50 };
const FAREWELL_MS = 260;
const JAR_SWELLS = 0.12;
const SHAKE = { ms: 240, width: 9, times: 3 };
const PULSE = { size: 0.05, everyMs: 900 };
const LOST_CLOSES = { from: 2.5, ms: 350 };
const FAR = 4000;
const SHALLOW = 240;

export interface Board {
  react(happened: readonly Happening[]): void;
  draw(round: Round, mark: Mark, elapsedMs: number): void;
  parts(): Parts;
}

interface Parts {
  mark: GameObjects.Image | null;
  lostRing: GameObjects.Image | null;
  flights: { kind: Kind; shape: GameObjects.Image }[];
  things: { id: number; kind: Kind; covered: boolean; shape: GameObjects.Image }[];
  jars: { kind: Kind; held: number; shape: GameObjects.Image }[];
  pockets: { kind: Kind | null; shown: Kind | null; shape: GameObjects.Image }[];
}

interface Flight {
  image: GameObjects.Image;
  kind: Kind;
  into: 'jar' | 'pocket';
  place: number;
  leaves: number | null;
  from: Point;
  to: Point;
  waitMs: number;
  msLeft: number;
}

interface OldRow {
  shown: (Kind | null)[];
  slots: number[];
}

interface Farewell {
  kind: Kind;
  msLeft: number;
}

export function pointInField({ x, y }: Point): Point {
  return { x: x - FIELD_LEFT, y: y - FIELD_TOP };
}

const onScreen = ({ x, y }: Point): Point => ({ x: x + FIELD_LEFT, y: y + FIELD_TOP });
const jarAt = (place: number): Point => ({
  x: WIDTH / 2 + (place - (JARS - 1) / 2) * JAR_ROW.apart,
  y: JAR_ROW.y,
});
const pocketAt = (place: number): Point => ({
  x: WIDTH / 2 + (place - (POCKETS - 1) / 2) * POCKET_ROW.apart,
  y: POCKET_ROW.y,
});
const inJar = (jar: number, slot: number): Point => {
  const { x, y } = jarAt(jar);
  const place = JAR_PLACES[slot]!;
  return { x: x + place.x, y: y + place.y };
};
const waveOf = (part: number) => Math.sin(part * 2 * Math.PI);

export function createBoard(scene: Scene): Board {
  if (!scene.textures.exists(textureOf(0, 'free'))) {
    drawThings(scene);
    drawScenery(scene);
  }
  const drawTide = createBeach(scene);
  const samples = createSamples(scene);
  const jars = Array.from({ length: JARS }, (_, place) => createJar(scene, jarAt(place)));
  const pockets = Array.from({ length: POCKETS }, (_, place) =>
    createPocket(scene, pocketAt(place)),
  );
  const pile = scene.add.container(FIELD_LEFT, FIELD_TOP);
  const flying = scene.add.container(0, 0);
  const lostRing = scene.add.image(0, 0, 'low-tide-lost');
  const markRing = scene.add.image(0, 0, 'low-tide-mark');
  const dimmer = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, FAR, FAR, INK, 0.6);
  const holders = [...jars, ...pockets].map(({ whole }) => whole);
  const board = scene.add.container(0, 0, [
    ...holders,
    ...[pile, flying, markRing, lostRing, dimmer],
  ]);
  const images = new Map<number, GameObjects.Image>();
  const farewells = Array.from({ length: JARS }, (): Farewell[] => []);
  let oldRow: OldRow | null = null;
  let flights: Flight[] = [];
  let washedUp = new Set<number>();
  let shake = { id: -1, msLeft: 0 };
  let clockMs = 0;
  let parts: Parts = { mark: null, lostRing: null, flights: [], things: [], jars: [], pockets: [] };

  const send = (flight: Pick<Flight, 'kind' | 'into' | 'place' | 'from' | 'to' | 'leaves'>) => {
    const { kind, into, place, from } = flight;
    const queue = into === 'jar' ? farewells[place]! : [];
    const waitMs = queue.reduce((sum, { msLeft }) => sum + msLeft, 0);
    const image = scene.add.image(from.x, from.y, textureOf(kind, 'free'));
    flying.add(image);
    flights.push({ ...flight, image, waitMs, msLeft: FLIGHT.ms });
  };

  const isLeaving = (slot: number) =>
    flights.some(({ leaves, waitMs }) => leaves === slot && waitMs > 0);

  const takeFromPocket = (pocket: number): number => {
    const kinds = parts.pockets.map(({ kind }) => kind);
    oldRow ??= { shown: kinds, slots: [...kinds.keys()].filter((slot) => kinds[slot] !== null) };
    const slot = oldRow.slots.splice(pocket, 1)[0]!;
    oldRow.shown[slot] = null;
    return slot;
  };

  const putInPocket = (kind: Kind, place: number): number => {
    if (!oldRow) return place;
    const slot = oldRow.shown.findIndex((shown, at) => shown === null && !isLeaving(at));
    if (slot === -1) {
      oldRow = null;
      return place;
    }
    oldRow.shown[slot] = kind;
    oldRow.slots.push(slot);
    return slot;
  };

  const drawPockets = (row: readonly Kind[]): Parts['pockets'] => {
    if (!flights.some(({ leaves, waitMs }) => leaves !== null && waitMs > 0)) oldRow = null;
    return pockets.map(({ fill }, slot) => {
      const kind = row[slot] ?? null;
      const lying = oldRow ? oldRow.shown[slot]! : kind;
      const place = oldRow ? oldRow.slots.indexOf(slot) : slot;
      const shown = lying !== null && flyingTo('pocket', place, lying) === 0 ? lying : null;
      return { kind, shown, shape: fill(shown) };
    });
  };

  const moveFlights = (elapsedMs: number) => {
    flights = flights.filter((flight) => {
      const waited = Math.min(flight.waitMs, elapsedMs);
      flight.waitMs -= waited;
      flight.msLeft -= elapsedMs - waited;
      if (flight.msLeft <= 0) flight.image.destroy();
      return flight.msLeft > 0;
    });
    for (const { image, from, to, into, msLeft } of flights) {
      const part = 1 - msLeft / FLIGHT.ms;
      image.setPosition(
        PhaserMath.Linear(from.x, to.x, part),
        PhaserMath.Linear(from.y, to.y, part) - FLIGHT.lift * Math.sin(part * Math.PI),
      );
      image.setScale(into === 'jar' ? PhaserMath.Linear(1, JAR_SCALE, part) : 1);
    }
  };

  const flyingTo = (into: 'jar' | 'pocket', place: number, kind: Kind) =>
    flights.filter((one) => one.into === into && one.place === place && one.kind === kind).length;

  const drawJar = (jar: Jar, place: number, elapsedMs: number) => {
    const queue = farewells[place]!;
    if (queue[0]) queue[0].msLeft -= elapsedMs;
    if (queue[0] && queue[0].msLeft <= 0) queue.shift();
    const { kind, held, msLeft } = queue[0]
      ? { ...queue[0], held: JAR_HOLDS }
      : { ...jar, msLeft: 0 };
    const swelling = Math.sin(Math.min(1, msLeft / FAREWELL_MS) * Math.PI);
    return jars[place]!.fill(kind, held - flyingTo('jar', place, kind), 1 + JAR_SWELLS * swelling);
  };

  const drawThing = (thing: Thing, covered: boolean, waveMs: number) => {
    const { id, kind } = thing;
    const image = images.get(id) ?? scene.add.image(0, 0, textureOf(kind, 'free'));
    if (!images.has(id)) pile.add(image);
    images.set(id, image);
    const shaken = SHAKE.width * waveOf((shake.msLeft / SHAKE.ms) * SHAKE.times);
    const stillToGo = (WASHED_FROM * waveMs) / WAVE_MS;
    return image
      .setTexture(textureOf(kind, covered ? 'covered' : 'free'))
      .setPosition(
        thing.x + (id === shake.id ? shaken : 0),
        thing.y + (washedUp.has(id) ? stillToGo : 0),
      );
  };

  const drawPile = ({ beach, waveMs }: Round): Parts['things'] => {
    const inPile = new Set(beach.pile.map(({ id }) => id));
    for (const [id, image] of images) {
      if (inPile.has(id)) continue;
      image.destroy();
      images.delete(id);
    }
    const uncovered = new Set(uncoveredThings(beach));
    return beach.pile.map((thing) => {
      const covered = !uncovered.has(thing);
      const shape = drawThing(thing, covered, waveMs);
      return { id: thing.id, kind: thing.kind, covered, shape };
    });
  };

  return {
    react(happened) {
      const held = parts.jars.map((jar) => jar.held);
      for (const event of happened) {
        switch (event.type) {
          case 'refused':
          case 'lost':
            shake = { id: event.thing.id, msLeft: SHAKE.ms };
            break;
          case 'picked': {
            const { thing, into, place } = event;
            const to =
              into === 'jar'
                ? inJar(place, held[place]!++)
                : pocketAt(putInPocket(thing.kind, place));
            send({ kind: thing.kind, into, place, from: onScreen(thing), to, leaves: null });
            break;
          }
          case 'fromPocket': {
            const { kind, jar } = event;
            const leaves = takeFromPocket(event.pocket);
            const to = inJar(jar, held[jar]!++);
            send({ kind, into: 'jar', place: jar, from: pocketAt(leaves), to, leaves });
            break;
          }
          case 'jarFull':
            held[event.jar] = 0;
            farewells[event.jar]!.push({ kind: event.kind, msLeft: FLIGHT.ms + FAREWELL_MS });
            break;
          case 'wave':
            washedUp = new Set(event.things.map(({ id }) => id));
        }
      }
    },
    draw(round, mark, elapsedMs) {
      const { phase, beach, waveMs, lost, overForMs } = round;
      const passedMs = phase === 'paused' ? 0 : elapsedMs;
      clockMs += passedMs;
      drawTide(clockMs, WAVE_RISES * Math.sin((waveMs / WAVE_MS) * Math.PI));
      samples.setVisible(phase === 'ready');
      board.setVisible(phase !== 'ready');
      if (phase === 'ready') return;
      shake.msLeft = Math.max(0, shake.msLeft - passedMs);
      moveFlights(passedMs);
      dimmer.setVisible(phase === 'paused');
      const things = drawPile(round);
      const ring = (image: GameObjects.Image, id: number | null, scale: number) => {
        const shape = things.find((thing) => thing.id === id)?.shape;
        image.setVisible(shape !== undefined).setScale(scale);
        if (shape) image.setPosition(FIELD_LEFT + shape.x, FIELD_TOP + shape.y);
      };
      const closing = Math.max(0, 1 - overForMs / LOST_CLOSES.ms);
      ring(lostRing, lost, 1 + (LOST_CLOSES.from - 1) * closing);
      ring(
        markRing,
        mark.shown && phase !== 'over' ? mark.thing.id : null,
        1 + PULSE.size * waveOf(clockMs / PULSE.everyMs),
      );
      parts = {
        mark: markRing.visible ? markRing : null,
        lostRing: lostRing.visible ? lostRing : null,
        flights: flights.map(({ kind, image }) => ({ kind, shape: image })),
        things,
        jars: beach.jars.map((jar, place) => ({ ...jar, shape: drawJar(jar, place, passedMs) })),
        pockets: drawPockets(beach.pockets),
      };
    },
    parts: () => parts,
  };
}

function createBeach(scene: Scene) {
  scene.add.tileSprite(WIDTH / 2, HEIGHT / 2, FAR, FAR, 'low-tide-sand');
  const waters = (['wet', 'shallow', 'deep'] as const).map((water, depth) => {
    const { colour, above } = WATERS[water];
    const edge = scene.add.tileSprite(WIDTH / 2, 0, FAR, EDGE_HEIGHT, edgeTexture(water));
    const body = scene.add.rectangle(WIDTH / 2, 0, FAR, water === 'deep' ? FAR : SHALLOW, colour);
    return { above, depth, edge: edge.setOrigin(0.5, 0), body: body.setOrigin(0.5, 0) };
  });
  return (clockMs: number, risen: number) => {
    for (const { above, depth, edge, body } of waters) {
      const bob = BOB.height * waveOf(clockMs / BOB.everyMs + depth / 4);
      const y = Math.round(WATER_TOP - above - risen + bob);
      edge.setY(y).setTilePosition((depth - 1) * clockMs * BOB.drift + depth * 70, 0);
      body.setY(y + EDGE_HEIGHT - 1);
    }
  };
}

function createSamples(scene: Scene) {
  const across = (WIDTH - 130) / (ALL_KINDS.length - 1);
  return scene.add.container(
    0,
    0,
    ALL_KINDS.map((kind, place) =>
      scene.add
        .image(65 + place * across, 470 + (place % 2) * 34, textureOf(kind, 'free'))
        .setScale(0.6),
    ),
  );
}

function createJar(scene: Scene, { x, y }: Point) {
  const glass = scene.add.image(0, 0, 'low-tide-jar');
  const places = JAR_PLACES.map((place) =>
    scene.add.image(place.x, place.y, textureOf(0, 'wished')).setScale(JAR_SCALE),
  );
  const whole = scene.add.container(x, y, [glass, ...places]);
  const fill = (kind: Kind, held: number, scale: number) => {
    places.forEach((place, slot) =>
      place.setTexture(textureOf(kind, slot < held ? 'free' : 'wished')),
    );
    whole.setScale(scale);
    return glass;
  };
  return { whole, fill };
}

function createPocket(scene: Scene, { x, y }: Point) {
  const cloth = scene.add.image(0, 0, 'low-tide-pocket');
  const kept = scene.add.image(0, 0, textureOf(0, 'free'));
  const whole = scene.add.container(x, y, [cloth, kept]);
  const fill = (kind: Kind | null) => {
    kept.setVisible(kind !== null);
    if (kind !== null) kept.setTexture(textureOf(kind, 'free'));
    return cloth;
  };
  return { whole, fill };
}
