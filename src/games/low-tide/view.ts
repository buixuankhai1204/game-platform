import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import {
  FIELD,
  JAR_HOLDS,
  POCKETS,
  THING_WIDTH,
  uncoveredThings,
  type Happening,
  type Kind,
  type Point,
} from '../../logic/low-tide/beach';
import type { Mark } from '../../logic/low-tide/marking';
import { WAVE_MS, type Round } from '../../logic/low-tide/round';

export const WIDTH = 750;
export const HEIGHT = 1334;

const FIELD_LEFT = (WIDTH - FIELD.width) / 2;
const FIELD_TOP = 440;
const JAR = { y: 255, apart: 225, width: 200, height: 190 };
const POCKET = { y: 1220, apart: 165, width: 145, height: 145 };
const WATER_TOP = 880;
const WAVE_RISES = 480;
const WASHED_FROM = 400;
const SHAKE_MS = 240;
const SHAKE_WIDTH = 9;
const SHAKES = 3;
const FAR = 4000;

const WATER_COLOUR = 0x24506b;
const HOLDER_COLOUR = 0x33425a;
const RIM_COLOUR = 0xffffff;
const HOLE_COLOUR = 0x18212f;
const COVERED_TINT = 0x6c7482;
const LOST_COLOUR = 0xff5d5d;
const MARK_COLOUR = 0xffc857;
const EMPTY_PIP = 0x18212f;

const ring = (corners: number, width: number, height: number, turn = 0): Point[] =>
  Array.from({ length: corners }, (_, corner) => {
    const angle = (turn + corner / corners) * 2 * Math.PI;
    return { x: width * Math.cos(angle), y: height * Math.sin(angle) };
  });

const halfDisc = ring(40, 56, 72, 0.5)
  .slice(0, 21)
  .map(({ x, y }) => ({ x, y: y + 36 }));

const SHAPES: Record<Kind, { colour: number; outline: Point[]; holes: Point[] }> = {
  0: { colour: 0xff9f7a, outline: halfDisc, holes: [] },
  1: { colour: 0x4fc27a, outline: ring(3, 58, 58, -0.25), holes: [] },
  2: { colour: 0xb07a44, outline: ring(4, 76, 42, 0.125), holes: [] },
  3: { colour: 0xf2d15c, outline: ring(40, 52, 52), holes: ring(2, 17, 17) },
  4: { colour: 0xe58fd0, outline: ring(6, 56, 56), holes: ring(1, 0, 0) },
  5: { colour: 0x4d9be6, outline: ring(40, 56, 36), holes: [] },
  6: { colour: 0xb9a7f0, outline: ring(4, 70, 70, 0.125), holes: ring(4, 24, 24, 0.125) },
  7: { colour: 0xf4f1e8, outline: ring(4, 56, 24), holes: [] },
};

export interface Board {
  react(happened: readonly Happening[]): void;
  draw(round: Round, mark: Mark, elapsedMs: number): void;
  parts(): Parts;
}

interface Parts {
  mark: GameObjects.Arc | null;
  things: { id: number; kind: Kind; covered: boolean; shape: GameObjects.Image }[];
  jars: { kind: Kind; held: number; shape: GameObjects.Rectangle }[];
  pockets: { kind: Kind | null; shape: GameObjects.Rectangle }[];
}

export function pointInField({ x, y }: Point): Point {
  return { x: x - FIELD_LEFT, y: y - FIELD_TOP };
}

export function createBoard(scene: Scene): Board {
  drawTextures(scene);
  const water = scene.add.rectangle(WIDTH / 2, WATER_TOP, FAR, FAR, WATER_COLOUR).setOrigin(0.5, 0);
  const jars = createJars(scene);
  const pockets = createPockets(scene);
  const pile = scene.add.container(FIELD_LEFT, FIELD_TOP);
  const lostMark = scene.add.circle(0, 0, THING_WIDTH / 2).setStrokeStyle(10, LOST_COLOUR);
  const markRing = scene.add.circle(0, 0, THING_WIDTH / 2).setStrokeStyle(10, MARK_COLOUR);
  const dimmer = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, FAR, FAR, HOLE_COLOUR, 0.7);
  const holders = [...jars, ...pockets].flatMap(({ shapes }) => shapes);
  const board = scene.add.container(0, 0, [water, ...holders, pile, markRing, lostMark, dimmer]);
  const images = new Map<number, GameObjects.Image>();
  let washedUp = new Set<number>();
  let shake = { id: -1, msLeft: 0 };
  let parts: Parts = { mark: null, things: [], jars: [], pockets: [] };

  const imageOf = (id: number, kind: Kind) => {
    const image = images.get(id) ?? scene.add.image(0, 0, textureOf(kind));
    if (!images.has(id)) pile.add(image);
    images.set(id, image);
    return image;
  };

  const drawPile = ({ beach, waveMs }: Round): Parts['things'] => {
    const inPile = new Set(beach.pile.map(({ id }) => id));
    for (const [id, image] of images) {
      if (inPile.has(id)) continue;
      image.destroy();
      images.delete(id);
    }
    const uncovered = new Set(uncoveredThings(beach));
    const stillToGo = (WASHED_FROM * waveMs) / WAVE_MS;
    const shaken = SHAKE_WIDTH * Math.sin((shake.msLeft / SHAKE_MS) * SHAKES * 2 * Math.PI);
    return beach.pile.map((thing) => {
      const { id, kind } = thing;
      const covered = !uncovered.has(thing);
      const shape = imageOf(id, kind)
        .setTexture(textureOf(kind, !covered))
        .setTint(covered ? COVERED_TINT : 0xffffff)
        .setPosition(
          thing.x + (id === shake.id ? shaken : 0),
          thing.y + (washedUp.has(id) ? stillToGo : 0),
        );
      return { id, kind, covered, shape };
    });
  };

  return {
    react(happened) {
      for (const event of happened) {
        if (event.type === 'refused') shake = { id: event.thing.id, msLeft: SHAKE_MS };
        if (event.type === 'wave') washedUp = new Set(event.things.map(({ id }) => id));
      }
    },
    draw(round, mark, elapsedMs) {
      const { phase, beach, waveMs, lost } = round;
      board.setVisible(phase !== 'ready');
      if (phase === 'ready') return;
      if (phase === 'playing') shake.msLeft = Math.max(0, shake.msLeft - elapsedMs);
      water.setY(WATER_TOP - WAVE_RISES * Math.sin((waveMs / WAVE_MS) * Math.PI));
      dimmer.setVisible(phase === 'paused');
      const lostThing = beach.pile.find(({ id }) => id === lost);
      lostMark.setVisible(lostThing !== undefined);
      if (lostThing) lostMark.setPosition(FIELD_LEFT + lostThing.x, FIELD_TOP + lostThing.y);
      const things = drawPile(round);
      const marked = things.find(({ id }) => id === mark.thing.id)?.shape;
      markRing.setVisible(mark.shown && phase !== 'over');
      if (marked) markRing.setPosition(FIELD_LEFT + marked.x, FIELD_TOP + marked.y);
      parts = {
        mark: markRing.visible ? markRing : null,
        things,
        jars: beach.jars.map((jar, place) => ({ ...jar, shape: jars[place]!.fill(jar) })),
        pockets: pockets.map(({ fill }, place) => {
          const kind = beach.pockets[place] ?? null;
          return { kind, shape: fill(kind) };
        }),
      };
    },
    parts: () => parts,
  };
}

function createJars(scene: Scene) {
  return [-1, 0, 1].map((place) => {
    const x = WIDTH / 2 + place * JAR.apart;
    const jar = scene.add.rectangle(x, JAR.y, JAR.width, JAR.height, HOLDER_COLOUR);
    const wanted = scene.add.image(x, JAR.y - 25, textureOf(0, true));
    const pips = Array.from({ length: JAR_HOLDS }, (_, pip) =>
      scene.add.circle(x + (pip - 1) * 48, JAR.y + 65, 16, EMPTY_PIP),
    );
    const fill = ({ kind, held }: { kind: Kind; held: number }) => {
      wanted.setTexture(textureOf(kind, true));
      pips.forEach((pip, at) => pip.setFillStyle(at < held ? RIM_COLOUR : EMPTY_PIP));
      return jar;
    };
    return { shapes: [jar, wanted, ...pips], fill };
  });
}

function createPockets(scene: Scene) {
  return Array.from({ length: POCKETS }, (_, place) => {
    const x = WIDTH / 2 + (place - (POCKETS - 1) / 2) * POCKET.apart;
    const pocket = scene.add.rectangle(x, POCKET.y, POCKET.width, POCKET.height, HOLDER_COLOUR);
    const kept = scene.add.image(x, POCKET.y, textureOf(0, true));
    const fill = (kind: Kind | null) => {
      kept.setVisible(kind !== null);
      if (kind !== null) kept.setTexture(textureOf(kind, true));
      return pocket;
    };
    return { shapes: [pocket, kept], fill };
  });
}

function textureOf(kind: Kind, rimmed = false): string {
  return `low-tide-${kind}${rimmed ? '-rimmed' : ''}`;
}

function drawTextures(scene: Scene) {
  if (scene.textures.exists(textureOf(0))) return;
  const middle = THING_WIDTH / 2;
  const brush = scene.make.graphics({}, false);
  for (const kind of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
    const { colour, outline, holes } = SHAPES[kind];
    for (const rimmed of [false, true]) {
      brush.clear().fillStyle(colour).lineStyle(8, RIM_COLOUR);
      const edge = outline.map(({ x, y }) => new PhaserMath.Vector2(middle + x, middle + y));
      brush.fillPoints(edge, true);
      if (rimmed) brush.strokePoints(edge, true, true);
      brush.fillStyle(HOLE_COLOUR);
      for (const { x, y } of holes) brush.fillCircle(middle + x, middle + y, 8);
      brush.generateTexture(textureOf(kind, rimmed), THING_WIDTH, THING_WIDTH);
    }
  }
  brush.destroy();
}
