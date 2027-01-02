import { Geom, Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import { nextRow, type Bee, type Kind } from '../../logic/meadow-gate/meadow';
import type { Place, Round } from '../../logic/meadow-gate/round';
import { atRest, currentLeg, type Showing, type Spot } from '../../logic/meadow-gate/showing';

export const WIDTH = 750;
export const HEIGHT = 1334;
export const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };

const CELL = 78;
const MEADOW = { left: 63, top: 250, bottom: 874, width: CELL * 8 };
const NEXT_ROW = { top: 160, height: 70, y: 195 };
const DOTS_X = 716;
const DOTS_APART = 28;
const GATE = { top: 890, height: 170 };
const PLACE = { y: 935, width: 212, height: 84 };
const FRONT_Y = 1020;
const BOARD = { y: 1185, width: 220, height: 190 };
const THREE_ABREAST = [145, 375, 605] as const;
const HOME = { x: WIDTH / 2, y: 90 };

const FLOWER = 64;
const FLOWER_BEHIND = { size: 52, alpha: 0.6 };
const FLOWER_TEXTURE = 128;
const FLYING = { width: 200, height: 80 };
const OFFERED = { width: 196, height: 166 };
const PIP = 20;
const DIMMED = 0.3;

const MEADOW_COLOUR = 0x24402f;
const BAND_COLOUR = 0x1f3329;
const WOOD_COLOUR = 0x4a3c30;
const BORDER_COLOUR = 0xffffff;
const PLACE_COLOUR = 0x2e2620;
const BEE_COLOUR = 0xf3dfa2;
const DARK = 0x18212f;
const LOST_COLOUR = 0xff4d4d;

type Corner = readonly [number, number];

const FLOWERS: Record<Kind, { colour: number; corners: readonly Corner[] }> = {
  0: { colour: 0xffffff, corners: star(12, 1) },
  1: { colour: 0xff5a4f, corners: star(2, 1, Math.PI / 4) },
  2: { colour: 0x7fb2ff, corners: star(5, 0.45) },
  3: { colour: 0xff9ad5, corners: star(3, 0.5) },
  4: { colour: 0x4f6bff, corners: star(8, 0.6) },
  5: {
    colour: 0xb7f07a,
    corners: [
      [-0.35, -1],
      [0.35, -1],
      [0.35, -0.35],
      [1, -0.35],
      [1, 0.35],
      [0.35, 0.35],
      [0.35, 1],
      [-0.35, 1],
      [-0.35, 0.35],
      [-1, 0.35],
      [-1, -0.35],
      [-0.35, -0.35],
    ],
  },
  6: {
    colour: 0xffd21f,
    corners: [
      [-0.9, -0.9],
      [0.9, -0.9],
      [0.25, 0],
      [0.9, 0.9],
      [-0.9, 0.9],
      [-0.25, 0],
    ],
  },
};

type Image = GameObjects.Image;

export interface Drawn {
  readonly ground: readonly Geom.Rectangle[];
  readonly offering: readonly Geom.Rectangle[];
  readonly chosen: { id: number; image: Image }[];
  readonly flowers: { kind: Kind; column: number; behind: number; image: Image }[];
  readonly places: readonly Geom.Rectangle[];
  readonly next: { kind: Kind; hasRoom: boolean; image: Image }[];
  readonly dots: { image: Image }[];
  readonly offers: { id: number; kind: Kind; wants: number; image: Image }[];
  readonly bees: { id: number; kind: Kind; wants: number; isLost: boolean; image: Image }[];
}

export interface Board {
  draw(round: Round, showing: Showing | null): Drawn;
}

export function boardAt(x: number, y: number): Place | null {
  const isOn = (nth: Place) =>
    Math.abs(x - THREE_ABREAST[nth]) <= BOARD.width / 2 &&
    Math.abs(y - BOARD.y) <= BOARD.height / 2;
  return ([0, 1, 2] as const).find(isOn) ?? null;
}

export function createBoard(scene: Scene): Board {
  drawTextures(scene);
  const ground = scene.add.graphics();
  ground.fillStyle(MEADOW_COLOUR);
  const { left, top, bottom, width } = MEADOW;
  const meadow = new Geom.Rectangle(left, top, width, bottom - top);
  const gate = new Geom.Rectangle(20, GATE.top, WIDTH - 40, GATE.height);
  ground.fillRectShape(meadow).fillStyle(WOOD_COLOUR);
  ground.fillRoundedRect(gate.x, gate.y, gate.width, gate.height, 16);
  ground.fillStyle(PLACE_COLOUR);
  const offering = scene.add.graphics();
  offering.fillStyle(BAND_COLOUR);
  const band = new Geom.Rectangle(left, NEXT_ROW.top, width, NEXT_ROW.height);
  offering.fillRectShape(band).fillStyle(WOOD_COLOUR);
  const boards = threeAbreast(BOARD);
  for (const { x, y, width, height } of boards) {
    offering.fillRoundedRect(x, y, width, height, 20);
  }
  const places = threeAbreast(PLACE);
  for (const { x, y, width, height } of places) {
    ground.fillRoundedRect(x, y, width, height, height / 2);
  }
  const stamps = scene.add.container();
  const whole = scene.add.container(0, 0, [ground, offering, stamps]);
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

  const stampPips = (wants: number, x: number, y: number) => {
    for (let pip = 0; pip < wants; pip++) {
      stamp('pip', x + (pip - (wants - 1) / 2) * (PIP + 4), y, PIP);
    }
  };

  const stampOffer = ({ id, kind, wants }: Bee, x: number) => {
    const image = stamp('bee-offered', x, BOARD.y, OFFERED.width, OFFERED.height);
    stamp('sign', x, BOARD.y - 24, 108);
    stamp(`flower-${kind}`, x, BOARD.y - 24, 80);
    stampPips(wants, x, BOARD.y + 56);
    return { id, kind, wants, image };
  };

  const stampBee = ({ id, kind, wants }: Bee, isLost: boolean, x: number, y: number) => {
    const texture = isLost ? 'bee-lost' : 'bee-flying';
    const image = stamp(texture, x, y, FLYING.width, FLYING.height);
    stamp('sign', x - 60, y, 72);
    stamp(`flower-${kind}`, x - 60, y, 54);
    stampPips(wants, x + 34, y);
    return { id, kind, wants, isLost, image };
  };

  return {
    draw(round, showing) {
      const { phase, offers } = round;
      const isReady = phase === 'ready';
      const isOver = phase === 'over';
      offering.setVisible(!isOver);
      const drawn: Drawn = {
        ground: isReady ? [] : [meadow, gate],
        offering: !isReady && offering.visible ? [band, ...boards] : [],
        chosen: [],
        flowers: [],
        places: isReady ? [] : places,
        next: [],
        dots: [],
        offers: [],
        bees: [],
      };
      whole.setVisible(!isReady).setAlpha(phase === 'paused' ? DIMMED : 1);
      if (isReady) return drawn;
      const rest = atRest(round.meadow);
      const { from, to, done } = showing ? currentLeg(showing) : { from: rest, to: rest, done: 0 };
      used = 0;

      from.meadow.columns.forEach((kinds, column) =>
        kinds.forEach((kind, behind) => {
          const { x, y } = flowerSpot(column, behind);
          const image = stamp(`flower-${kind}`, x, y, behind === 0 ? FLOWER : FLOWER_BEHIND.size);
          if (behind > 0) image.setAlpha(FLOWER_BEHIND.alpha);
          drawn.flowers.push({ kind, column, behind, image });
        }),
      );
      if (!isOver) {
        const withRoom = nextRow(from.meadow);
        from.meadow.rowsAhead[0]?.forEach((kind, column) => {
          const hasRoom = withRoom[column] !== null;
          const { x } = flowerSpot(column, 0);
          const texture = hasRoom ? `flower-${kind}` : `outline-${kind}`;
          const image = stamp(texture, x, NEXT_ROW.y, FLOWER_BEHIND.size);
          image.setAlpha(FLOWER_BEHIND.alpha);
          drawn.next.push({ kind, hasRoom, image });
        });
        for (let dot = 0; dot < from.meadow.beesToRow; dot++) {
          const y = NEXT_ROW.y + (dot - (from.meadow.beesToRow - 1) / 2) * DOTS_APART;
          drawn.dots.push({ image: stamp('dot', DOTS_X, y, PIP) });
        }
        offers.forEach((bee, nth) => {
          if (bee.id === round.meadow.lost?.id) return;
          const x = THREE_ABREAST[nth]!;
          if (nth === round.chosen) {
            const image = stamp('chosen', x, BOARD.y, BOARD.width, BOARD.height);
            drawn.chosen.push({ id: bee.id, image });
          }
          drawn.offers.push(stampOffer(bee, x));
        });
      }
      for (const { bee, spot } of from.bees) {
        if (spot.at === 'away') continue;
        const target = to.bees.find((other) => other.bee.id === bee.id)?.spot ?? spot;
        const [start, end] = [positionOf(spot), positionOf(target)];
        const x = PhaserMath.Linear(start.x, end.x, done);
        const y = PhaserMath.Linear(start.y, end.y, done);
        drawn.bees.push(stampBee(bee, bee.id === from.meadow.lost?.id, x, y));
      }
      for (const image of stamps.list.slice(used) as Image[]) image.setVisible(false);
      return drawn;
    },
  };
}

function threeAbreast({ y, width, height }: typeof BOARD) {
  return THREE_ABREAST.map((x) => new Geom.Rectangle(x - width / 2, y - height / 2, width, height));
}

function flowerSpot(column: number, behind: number) {
  return {
    x: MEADOW.left + (column + 0.5) * CELL,
    y: MEADOW.bottom - (behind + 0.5) * CELL,
  };
}

function positionOf({ at, nth }: Spot): { x: number; y: number } {
  switch (at) {
    case 'board':
      return { x: THREE_ABREAST[nth]!, y: BOARD.y };
    case 'place':
      return { x: THREE_ABREAST[nth]!, y: PLACE.y };
    case 'flower':
      return flowerSpot(nth, 0);
    case 'front':
      return { x: WIDTH / 2, y: FRONT_Y };
    case 'away':
      return HOME;
  }
}

function star(points: number, waist: number, turned = 0): readonly Corner[] {
  return Array.from({ length: points * 2 }, (_, nth) => {
    const angle = (nth / points) * Math.PI - Math.PI / 2 + turned;
    const radius = nth % 2 === 0 ? 1 : waist;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
  });
}

function drawTextures(scene: Scene) {
  const bake = (
    key: string,
    width: number,
    height: number,
    draw: (pen: GameObjects.Graphics) => void,
  ) => {
    if (scene.textures.exists(key)) return;
    const pen = scene.make.graphics({}, false);
    draw(pen);
    pen.generateTexture(key, width, height);
    pen.destroy();
  };
  const middle = FLOWER_TEXTURE / 2;
  for (const [kind, { colour, corners }] of Object.entries(FLOWERS)) {
    const points = corners.map(
      ([x, y]) => new PhaserMath.Vector2(middle + x * (middle - 6), middle + y * (middle - 6)),
    );
    bake(`flower-${kind}`, FLOWER_TEXTURE, FLOWER_TEXTURE, (pen) =>
      pen.fillStyle(colour).fillPoints(points, true),
    );
    bake(`outline-${kind}`, FLOWER_TEXTURE, FLOWER_TEXTURE, (pen) =>
      pen.lineStyle(7, colour).strokePoints(points, true, true),
    );
  }
  const bakeDisc = (key: string, size: number, colour: number) =>
    bake(key, size, size, (pen) => pen.fillStyle(colour).fillCircle(size / 2, size / 2, size / 2));
  bakeDisc('sign', 108, DARK);
  bakeDisc('pip', PIP * 2, DARK);
  bakeDisc('dot', PIP * 2, BEE_COLOUR);
  bake('chosen', BOARD.width, BOARD.height, (pen) => {
    const { width, height } = BOARD;
    pen.fillStyle(BORDER_COLOUR).fillRoundedRect(0, 0, width, height, 20);
    pen.fillStyle(DARK).fillRoundedRect(5, 5, width - 10, height - 10, 16);
  });
  const bakeBee = (key: string, { width, height }: typeof FLYING, edge: number) =>
    bake(key, width, height, (pen) => {
      pen.fillStyle(edge).fillRoundedRect(0, 0, width, height, 38);
      pen.fillStyle(BEE_COLOUR).fillRoundedRect(6, 6, width - 12, height - 12, 32);
    });
  bakeBee('bee-offered', OFFERED, BEE_COLOUR);
  bakeBee('bee-flying', FLYING, DARK);
  bakeBee('bee-lost', FLYING, LOST_COLOUR);
}
