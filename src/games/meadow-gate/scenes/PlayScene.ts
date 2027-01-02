import { Core, GameObjects, Input, Scale, Scene, Scenes, type Geom, type Types } from 'phaser';
import { nextRow } from '../../../logic/meadow-gate/meadow';
import {
  choose,
  createRound,
  pause,
  pressSpace,
  resume,
  step,
  tap,
  type Round,
  type Turn,
} from '../../../logic/meadow-gate/round';
import {
  advance,
  currentLeg,
  heardSince,
  show,
  type Showing,
} from '../../../logic/meadow-gate/showing';
import { INK, PAPER } from '../brush';
import { playSound } from '../sounds';
import { boardAt, createBoard, FONT, HEIGHT, WIDTH, type Board, type Drawn } from '../view';

const HOW_TO_PLAY =
  'Send each bee to its own flowers\nin the front row: only three bees\ncan wait at the gate';
const BEST_KEY = 'meadow-gate-best';
const PLATE = { y: 560, width: 620, height: 300 };
const VEIL_ALPHA = 0.55;

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private showing!: Showing | null;
  private board!: Board;
  private drawn!: Drawn;
  private title!: GameObjects.Text;
  private intro!: GameObjects.Text;
  private score!: GameObjects.Text;
  private ending!: GameObjects.Text;
  private beatMs = 0;
  private rowWords!: GameObjects.Text;
  private veil!: GameObjects.Rectangle;
  private plate!: GameObjects.Rectangle;
  private pausedWords!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.showing = null;
    this.beatMs = 0;
    this.board = createBoard(this);
    this.title = this.addText(60, 88).setOrigin(0.5, 0);
    this.intro = this.addText(290, 40).setOrigin(0.5, 0).setLineSpacing(10);
    this.score = this.addText(80, 52);
    this.rowWords = this.addText(138, 28);
    this.ending = this.addText(1200, 40).setLineSpacing(6);
    this.veil = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, INK, VEIL_ALPHA);
    this.plate = this.add
      .rectangle(WIDTH / 2, PLATE.y, PLATE.width, PLATE.height, PAPER)
      .setStrokeStyle(8, INK);
    this.pausedWords = this.addText(PLATE.y, 48).setLineSpacing(12);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', {
        ...FONT,
        fontSize: 60,
        fontStyle: 'bold',
        padding: { x: 60, top: 40, bottom: 4 },
      })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    const isPaused = this.round.phase === 'paused';
    if (!isPaused) this.beatMs += elapsedMs;
    const showing = this.showing && !isPaused ? advance(this.showing, elapsedMs) : this.showing;
    if (this.showing) {
      for (const { what, nthOfBee } of heardSince(this.showing, showing)) {
        playSound(this, what, nthOfBee);
      }
    }
    this.become(step(this.round, elapsedMs), showing);
  }

  private addText(y: number, fontSize: number) {
    return this.add
      .text(WIDTH / 2, y, '', { ...FONT, fontSize })
      .setOrigin(0.5)
      .setWordWrapWidth(WIDTH - 80, true);
  }

  private listen() {
    const tapNow = (pointer: Input.Pointer) => {
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.press(tap(this.round, boardAt(x, y), Math.random));
    };
    const pauseNow = () => this.become(pause(this.round));
    const togglePause = () =>
      this.pressQuietly(this.round.phase === 'paused' ? resume(this.round) : pause(this.round));
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const { KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT');
    this.input.keyboard?.on(
      `${KEY_DOWN}SPACE`,
      oncePerPress(() => this.press(pressSpace(this.round, Math.random))),
    );
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    for (const [key, towards] of [
      ['LEFT', -1],
      ['RIGHT', 1],
    ] as const) {
      this.input.keyboard?.on(
        `${KEY_DOWN}${key}`,
        oncePerPress(() => this.become(choose(this.round, towards))),
      );
    }
    this.input.on(Input.Events.POINTER_DOWN, tapNow);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        this.pressQuietly(pause(this.round));
      },
    );

    const centre = () => this.cameras.main.centerOn(WIDTH / 2, HEIGHT / 2);
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, pauseNow);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, pauseNow);
    });
  }

  private pressQuietly(round: Round) {
    this.press({ round, happened: [] });
  }

  private press({ round, happened }: Turn) {
    if (this.actedThisFrame || round === this.round) return;
    this.actedThisFrame = true;
    const { meadow, offers } = this.round;
    const sent = offers[round.chosen];
    if (happened.length === 0) {
      this.become(round);
      return;
    }
    const cutShort = this.showing ? heardSince(this.showing, null).map(({ what }) => what) : [];
    for (const what of new Set(cutShort)) playSound(this, what);
    this.become(round, show(meadow, sent, round.chosen, happened, round.meadow));
  }

  private become(next: Round, showing = this.showing) {
    const before = this.round.phase;
    this.round = next;
    this.showing = showing;
    if (next.phase === 'ready' && before === 'over') {
      this.scene.restart();
    }
    if (next.phase === 'over' && before !== 'over') {
      playSound(this, 'over');
      this.best = Math.max(this.best, next.meadow.home);
      writeBest(this.best);
    }
    this.show();
  }

  private beesHome() {
    return this.showing ? currentLeg(this.showing).from.meadow.home : this.round.meadow.home;
  }

  private aboutNextRow() {
    const { meadow } = this.showing ? currentLeg(this.showing).from : this.round;
    const bees = meadow.beesToRow === 1 ? '1 bee' : `${meadow.beesToRow} bees`;
    const isTight = nextRow(meadow).includes(null);
    return `Next row after ${bees}${isTight ? ' (hollow: no room)' : ''}`;
  }

  private show() {
    const { phase } = this.round;
    const best = `Best ${this.best}`;
    const isReady = phase === 'ready';
    const isPaused = phase === 'paused';
    this.title.setText(isReady ? document.title : '');
    this.intro.setText(
      isReady
        ? `${HOW_TO_PLAY}\n\nTap or press Space to start\nTap a bee to send it, or choose\nwith arrows and send with Space\nPress P or tap II to pause\n\n${best}`
        : '',
    );
    this.score.setText(isReady ? '' : `Bees home ${this.beesHome()}`);
    this.rowWords.setText(isReady || phase === 'over' ? '' : this.aboutNextRow());
    this.ending.setText(
      phase === 'over'
        ? `No free place at the gate\n${best}\nTap or press Space\nfor the start screen`
        : '',
    );
    this.veil.setVisible(isPaused).setSize(this.scale.width, this.scale.height);
    this.plate.setVisible(isPaused);
    this.pausedWords.setText(isPaused ? 'Paused\n\nTap or press Space\nto go on' : '');
    this.pauseButton.setVisible(phase === 'playing');
    this.drawn = this.board.draw(this.round, this.showing, this.beatMs);
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private publish() {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    const onScreen = ({ left, right, top, bottom }: Geom.Rectangle) => ({
      left: (left - x) / width,
      right: (right - x) / width,
      top: (top - y) / height,
      bottom: (bottom - y) / height,
    });
    const placed = <T extends { image: GameObjects.Image }>({ image, ...rest }: T) => ({
      ...rest,
      ...onScreen(image.getBounds()),
    });
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...onScreen(text.getBounds()) }));
    const { still, ground, offering, chosen, flowers, places, next, dots, offers, taken, bees } =
      this.drawn;
    document.body.dataset.state = JSON.stringify({
      phase: this.round.phase,
      isShowing: this.showing !== null,
      home: this.beesHome(),
      best: this.best,
      plate: this.plate.visible ? onScreen(this.plate.getBounds()) : null,
      veil: this.veil.visible ? onScreen(this.veil.getBounds()) : null,
      beatMs: this.beatMs,
      still: still.map(onScreen),
      ground: ground.map(onScreen),
      offering: offering.map(onScreen),
      chosen: chosen.map(placed),
      flowers: flowers.map(placed),
      places: places.map(onScreen),
      next: next.map(placed),
      dots: dots.map(placed),
      offers: offers.map(placed),
      taken: taken.map(placed),
      bees: bees.map(({ pips, ...bee }) => ({
        ...placed(bee),
        pips: pips
          .filter(({ visible, alpha }) => visible && alpha > 0)
          .map((image) => ({ isFilled: image.texture.key === 'pip-filled', ...placed({ image }) })),
      })),
      texts,
    });
  }
}

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeBest(best: number) {
  try {
    localStorage.setItem(BEST_KEY, `${best}`);
  } catch {
    return;
  }
}
