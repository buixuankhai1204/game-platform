import { Geom, Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { nextRow, type Kind } from '../../logic/meadow-gate/meadow';
import type { Place, Round } from '../../logic/meadow-gate/round';
import {
  atRest,
  currentLeg,
  type Leg,
  type Showing,
  type Spot,
} from '../../logic/meadow-gate/showing';
import { drawBees, LOST_RING } from './bees';
import { bake, INK_LETTERS } from './brush';
import { drawFlowers } from './flowers';
import { drawBoards, drawChosen, drawGate, drawMeadow, drawNextRow } from './ground';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const FONT = { fontFamily: 'system-ui, sans-serif', color: INK_LETTERS, align: 'center' };

const CELL = 78;
const MEADOW = new Geom.Rectangle(63, 250, CELL * 8, 624);
const NEXT_ROW = new Geom.Rectangle(63, 160, CELL * 8, 70);
const HEDGE = { top: 231, bottom: 249 };
const DOTS = { x: 716, size: 26, apart: 34 };
const GATE = new Geom.Rectangle(20, 890, WIDTH - 40, 170);
const PLACE = { y: 935, width: 212, height: 84 };
const FRONT_Y = 1018;
const BOARD = { y: 1185, width: 220, height: 190 };
const THREE_ABREAST = [145, 375, 605] as const;
const HOME = { x: WIDTH / 2, y: 80 };
const STILL = new Geom.Rectangle(75, 970, 600, 200);

const FLOWER = 64;
const FLOWER_BEHIND = { size: 52, alpha: 0.75 };
const FLOWER_ON_SIGN = 0.84;
const PIP = 22;
const PIPS_APART = 29;
const RESTING_LEFT = 68;
const HOP = 14;
const LIFT = 70;
const WING_BEAT_MS = 90;
const SHAKE = { width: 10, beatMs: 30, forMs: 450 };

interface Pose {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly signAt: number;
  readonly signSize: number;
  readonly alpha: number;
  readonly pips: number;
}

const FLYING = { size: 76, signAt: 0, signSize: 46, alpha: 1, pips: 0 };
const RESTING = { size: 72, signAt: 74, signSize: 72, alpha: 1, pips: 1 };
const OFFERED = { size: 142, signAt: 0, signSize: 88, alpha: 1, pips: 0 };
const SHOWN_STILL = { bee: 155, wants: 1, flowers: [2, 1, 6, 3], first: 320, apart: 92 } as const;

type Image = GameObjects.Image;

export interface Drawn {
  readonly still: readonly Geom.Rectangle[];
  readonly ground: readonly Geom.Rectangle[];
  readonly offering: readonly Geom.Rectangle[];
  readonly chosen: { id: number; image: Image }[];
  readonly flowers: { kind: Kind; column: number; behind: number; image: Image }[];
  readonly places: readonly Geom.Rectangle[];
  readonly next: { kind: Kind; hasRoom: boolean; image: Image }[];
  readonly dots: { image: Image }[];
  readonly offers: { id: number; kind: Kind; wants: number; image: Image }[];
  readonly bees: {
    id: number;
    kind: Kind;
    wants: number;
    collected: number;
    isLost: boolean;
    image: Image;
  }[];
}

export interface Board {
  draw(round: Round, showing: Showing | null, beatMs: number): Drawn;
}

export function boardAt(x: number, y: number): Place | null {
  const isOn = (nth: Place) =>
    Math.abs(x - THREE_ABREAST[nth]) <= BOARD.width / 2 &&
    Math.abs(y - BOARD.y) <= BOARD.height / 2;
  return ([0, 1, 2] as const).find(isOn) ?? null;
}

export function createBoard(scene: Scene): Board {
  drawFlowers(scene);
  drawBees(scene);
  bake(scene, 'chosen', BOARD.width, BOARD.height, (brush) =>
    drawChosen(brush, BOARD.width, BOARD.height),
  );
  const boards = threeAbreast(BOARD);
  const places = threeAbreast(PLACE);
  const ground = scene.add.graphics();
  drawMeadow(ground, MEADOW, CELL);
  drawGate(ground, GATE, places);
  const offering = scene.add.graphics();
  drawNextRow(offering, NEXT_ROW, HEDGE.top, HEDGE.bottom);
  drawBoards(offering, boards);
  const still = scene.add.graphics();
  drawMeadow(still, STILL, STILL.width / 8);
  const stamps = scene.add.container();
  const wanted = new Map<number, number>();
  let used = 0;

  const stamp = (texture: string, x: number, y: number, width: number, height = width) => {
    let image = stamps.list[used++] as Image | undefined;
    if (!image) {
      image = scene.make.image({}, false);
      stamps.add(image);
    }
    image.setTexture(texture).setPosition(x, y).setDisplaySize(width, height);
    return image.setAlpha(1).setVisible(true);
  };

  const stampBee = (kind: Kind, pose: Pose, beatMs: number, beats: number) => {
    const { x, y, size, signAt, signSize, alpha } = pose;
    const span = 1 - beats * (0.5 - 0.5 * Math.cos((beatMs / WING_BEAT_MS) * PhaserMath.TAU));
    stamp('wings', x, y, size * span, size).setAlpha(alpha);
    const image = stamp('bee', x, y, size).setAlpha(alpha);
    stamp('sign', x + signAt, y, signSize).setAlpha(alpha);
    stamp(`flower-${kind}`, x + signAt, y, signSize * FLOWER_ON_SIGN).setAlpha(alpha);
    return image;
  };

  const stampPip = (isFilled: boolean, x: number, y: number) =>
    stamp(isFilled ? 'pip-filled' : 'pip-wanted', x, y, PIP);

  const stampStill = () => {
    const { bee, flowers, first, apart } = SHOWN_STILL;
    flowers.forEach((kind, nth) =>
      stamp(`flower-${kind}`, first + nth * apart, STILL.centerY, FLOWER * 1.2),
    );
    stampBee(1, { ...OFFERED, x: bee, y: STILL.centerY }, 0, 0);
  };

  const stampMeadow = ({ from, done }: Leg, drawn: Drawn) => {
    const opened = from.event?.what === 'took' ? from.event.column : null;
    from.meadow.columns.forEach((kinds, column) =>
      kinds.forEach((kind, behind) => {
        const { x, y } = flowerSpot(column, behind);
        const late = column === opened ? 1 - done : 0;
        const pale = behind === 0 ? late : 1;
        const size = PhaserMath.Linear(FLOWER, FLOWER_BEHIND.size, pale);
        const image = stamp(`flower-${kind}`, x, y - late * CELL, size);
        image.setAlpha(PhaserMath.Linear(1, FLOWER_BEHIND.alpha, pale));
        drawn.flowers.push({ kind, column, behind, image });
      }),
    );
  };

  const stampNextRow = ({ from, to, done }: Leg, drawn: Drawn) => {
    const { columns, rowsAhead, beesToRow } = from.meadow;
    const withRoom = nextRow(from.meadow);
    const moved = to.event?.what === 'row' ? ease(done) : 0;
    const arrived = from.event?.what === 'row' ? done : 1;
    rowsAhead[0]?.forEach((kind, column) => {
      const hasRoom = withRoom[column] !== null;
      const end = flowerSpot(column, columns[column]!.length);
      const y = hasRoom ? PhaserMath.Linear(NEXT_ROW.centerY, end.y, moved) : NEXT_ROW.centerY;
      const texture = hasRoom ? `flower-${kind}` : `outline-${kind}`;
      const image = stamp(texture, end.x, y, FLOWER_BEHIND.size);
      image.setAlpha(FLOWER_BEHIND.alpha * arrived * (hasRoom ? 1 : 1 - moved));
      drawn.next.push({ kind, hasRoom, image });
    });
    for (let dot = 0; dot < beesToRow; dot++) {
      const y = NEXT_ROW.centerY + (dot - (beesToRow - 1) / 2) * DOTS.apart;
      drawn.dots.push({ image: stamp('pip-filled', DOTS.x, y, DOTS.size) });
    }
  };

  const stampOffers = ({ offers, chosen, meadow }: Round, beatMs: number, drawn: Drawn) =>
    offers.forEach(({ id, kind, wants }, nth) => {
      wanted.set(id, wants);
      if (id === meadow.lost?.id) return;
      const x = THREE_ABREAST[nth]!;
      const isChosen = nth === chosen;
      if (isChosen) {
        drawn.chosen.push({ id, image: stamp('chosen', x, BOARD.y, BOARD.width, BOARD.height) });
      }
      const image = stampBee(kind, poseAt({ at: 'board', nth }), beatMs / 4, isChosen ? 0.15 : 0);
      for (let pip = 0; pip < wants; pip++) {
        stampPip(false, x + (pip - (wants - 1) / 2) * PIPS_APART, BOARD.y + 62);
      }
      drawn.offers.push({ id, kind, wants, image });
    });

  const stampBees = (
    { from, to, done }: Leg,
    { overForMs }: Round,
    beatMs: number,
    drawn: Drawn,
  ) => {
    const poses = from.bees.map(({ bee, spot }) => {
      const target = to.bees.find((other) => other.bee.id === bee.id)?.spot ?? spot;
      const pose = between(poseAt(spot), poseAt(target), ease(done));
      const takes = to.event?.what === 'took' && to.event.bee.id === bee.id;
      const hops = takes && target.at !== 'flower' ? Math.sin(done * Math.PI) * HOP : 0;
      const isGone = spot.at === 'away' || spot.at === 'lifted';
      return { bee, isGone, isMoving: target !== spot, pose: { ...pose, y: pose.y - hops } };
    });
    if (from.event?.what === 'took') {
      const { bee: taker, column } = from.event;
      const spot = flowerSpot(column, 0);
      const sign = poses.find(({ bee }) => bee.id === taker.id)!.pose;
      const x = PhaserMath.Linear(spot.x, sign.x + sign.signAt, done);
      const y = PhaserMath.Linear(spot.y, sign.y, done);
      const size = PhaserMath.Linear(FLOWER, sign.signSize * FLOWER_ON_SIGN, done);
      stamp(`flower-${taker.kind}`, x, y, size);
    }
    for (const { bee, isGone, pose } of poses) {
      if (isGone) continue;
      const isLost = bee.id === from.meadow.lost?.id;
      const x = pose.x + (isLost ? shakeAfter(overForMs) : 0);
      const ring = isLost
        ? stamp('lost-ring', x + RESTING_LEFT, pose.y, LOST_RING.width, LOST_RING.height)
        : null;
      const image = stampBee(bee.kind, { ...pose, x }, beatMs, pose.signAt > 70 ? 0.1 : 0.45);
      const collected = (wanted.get(bee.id) ?? bee.wants) - bee.wants;
      const pips = collected + bee.wants;
      for (let pip = 0; pip < pips; pip++) {
        const pipX = x + 126 + (pip % 2) * (PIPS_APART - 3);
        const pipY = pose.y + (Math.floor(pip / 2) - (Math.ceil(pips / 2) - 1) / 2) * (PIP + 1);
        stampPip(pip < collected, pipX, pipY).setAlpha(pose.alpha * pose.pips);
      }
      drawn.bees.push({ ...bee, collected, isLost, image: ring ?? image });
    }
  };

  return {
    draw(round, showing, beatMs) {
      const isReady = round.phase === 'ready';
      const isOver = round.phase === 'over';
      const hasOffers = !isReady && !isOver;
      ground.setVisible(!isReady);
      offering.setVisible(hasOffers);
      still.setVisible(isReady);
      const drawn: Drawn = {
        still: isReady ? [STILL] : [],
        ground: isReady ? [] : [MEADOW, GATE],
        offering: hasOffers ? [NEXT_ROW, ...boards] : [],
        chosen: [],
        flowers: [],
        places: isReady ? [] : places,
        next: [],
        dots: [],
        offers: [],
        bees: [],
      };
      const rest = atRest(round.meadow);
      const leg = showing ? currentLeg(showing) : { from: rest, to: rest, done: 0 };
      used = 0;
      if (isReady) {
        stampStill();
      } else {
        stampMeadow(leg, drawn);
        if (hasOffers) {
          stampNextRow(leg, drawn);
          stampOffers(round, beatMs, drawn);
        }
        stampBees(leg, round, beatMs, drawn);
      }
      for (const image of stamps.list.slice(used) as Image[]) image.setVisible(false);
      return drawn;
    },
  };
}

const ease = (done: number) => PhaserMath.Easing.Sine.InOut(done);

const shakeAfter = (ms: number) =>
  ms < SHAKE.forMs ? Math.sin(ms / SHAKE.beatMs) * SHAKE.width * (1 - ms / SHAKE.forMs) : 0;

function threeAbreast({ y, width, height }: typeof BOARD) {
  return THREE_ABREAST.map((x) => new Geom.Rectangle(x - width / 2, y - height / 2, width, height));
}

function flowerSpot(column: number, behind: number) {
  return {
    x: MEADOW.left + (column + 0.5) * CELL,
    y: MEADOW.bottom - (behind + 0.5) * CELL,
  };
}

function poseAt({ at, nth }: Spot): Pose {
  switch (at) {
    case 'board':
      return { ...OFFERED, x: THREE_ABREAST[nth]!, y: BOARD.y - 16 };
    case 'place':
      return { ...RESTING, x: THREE_ABREAST[nth]! - RESTING_LEFT, y: PLACE.y };
    case 'flower':
      return { ...FLYING, ...flowerSpot(nth, 0) };
    case 'front':
      return { ...RESTING, x: WIDTH / 2 - RESTING_LEFT, y: FRONT_Y };
    case 'away':
      return { ...FLYING, ...HOME, alpha: 0 };
    case 'lifted':
      return { ...RESTING, x: THREE_ABREAST[nth]! - RESTING_LEFT, y: PLACE.y - LIFT, alpha: 0 };
  }
}

function between(from: Pose, to: Pose, done: number): Pose {
  const part = (key: keyof Pose) => PhaserMath.Linear(from[key], to[key], done);
  return {
    x: part('x'),
    y: part('y'),
    size: part('size'),
    signAt: part('signAt'),
    signSize: part('signSize'),
    alpha: part('alpha'),
    pips: part('pips'),
  };
}
