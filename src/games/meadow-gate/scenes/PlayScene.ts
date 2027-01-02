import {
  Core,
  GameObjects,
  Input,
  Scale,
  Scene,
  Scenes,
  Sound,
  type Geom,
  type Types,
} from 'phaser';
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
import { advance, currentLeg, show, type Showing } from '../../../logic/meadow-gate/showing';
import { boardAt, createBoard, FONT, HEIGHT, WIDTH, type Board, type Drawn } from '../view';

const HOW_TO_PLAY = 'Send bees to open flowers of their shape: only three can wait at the gate';
const BEST_KEY = 'meadow-gate-best';
const PLATE = { y: 560, width: 620, height: 300 };
const PLATE_COLOUR = 0x0d141f;
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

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
    this.board = createBoard(this);
    this.plate = this.add.rectangle(
      WIDTH / 2,
      PLATE.y,
      PLATE.width,
      PLATE.height,
      PLATE_COLOUR,
      0.92,
    );
    this.title = this.addText(190, 88);
    this.intro = this.addText(700, 40).setLineSpacing(16);
    this.score = this.addText(90, 52);
    this.ending = this.addText(1200, 40).setLineSpacing(6);
    this.pausedWords = this.addText(PLATE.y, 48).setLineSpacing(12);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    const isPaused = this.round.phase === 'paused';
    const showing = this.showing && !isPaused ? advance(this.showing, elapsedMs) : this.showing;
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
    this.become(
      round,
      happened.length > 0 ? show(meadow, sent, round.chosen, happened, round.meadow) : this.showing,
    );
  }

  private become(next: Round, showing = this.showing) {
    const before = this.round.phase;
    const homeBefore = this.beesHome();
    this.round = next;
    this.showing = showing;
    if (next.phase === 'ready' && before === 'over') {
      this.scene.restart();
    } else if (this.beesHome() > homeBefore) {
      this.playSound(POINT_SOUND);
    }
    if (next.phase === 'over' && before !== 'over') {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.meadow.home);
      writeBest(this.best);
    }
    this.show();
  }

  private beesHome() {
    return this.showing ? currentLeg(this.showing).from.meadow.home : this.round.meadow.home;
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
    this.ending.setText(
      phase === 'over'
        ? `No free place at the gate\n${best}\nTap or press Space\nfor the start screen`
        : '',
    );
    this.plate.setVisible(isPaused);
    this.pausedWords.setText(isPaused ? 'Paused\n\nTap or press Space\nto go on' : '');
    this.pauseButton.setVisible(phase === 'playing');
    this.drawn = this.board.draw(this.round, this.showing);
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
    const { ground, offering, chosen, flowers, places, next, dots, offers, bees } = this.drawn;
    document.body.dataset.state = JSON.stringify({
      phase: this.round.phase,
      isShowing: this.showing !== null,
      home: this.beesHome(),
      best: this.best,
      plate: this.plate.visible ? onScreen(this.plate.getBounds()) : null,
      ground: ground.map(onScreen),
      offering: offering.map(onScreen),
      chosen: chosen.map(placed),
      flowers: flowers.map(placed),
      places: places.map(onScreen),
      next: next.map(placed),
      dots: dots.map(placed),
      offers: offers.map(placed),
      bees: bees.map(placed),
      texts,
    });
  }

  private playSound({ from, to, seconds }: typeof POINT_SOUND) {
    if (!(this.sound instanceof Sound.WebAudioSoundManager)) return;
    const { context, destination } = this.sound;
    const tone = context.createOscillator();
    const volume = context.createGain();
    const end = context.currentTime + seconds;
    tone.frequency.setValueAtTime(from, context.currentTime);
    tone.frequency.exponentialRampToValueAtTime(to, end);
    volume.gain.setValueAtTime(0.2, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume).connect(destination);
    tone.start();
    tone.stop(end);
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
