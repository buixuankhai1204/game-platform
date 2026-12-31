import { Core, GameObjects, Input, Scale, Scene, Scenes, type Geom, type Types } from 'phaser';
import {
  createRound,
  pause,
  pressArrow,
  pressP,
  pressSpace,
  tap,
  tapPauseMark,
} from '../../../logic/night-shunting/round';
import {
  act,
  choose,
  isEndShown,
  pass,
  type Play,
  type Press,
  type Outcome,
} from '../../../logic/night-shunting/play';
import { currentStep } from '../../../logic/night-shunting/showing';
import { createSounds, type Sounds } from '../sounds';
import { createBoard, FONT, HEIGHT, layOut, sidingAt, WIDTH, type Board } from '../view';

const HOW_TO_PLAY =
  'Send off trains of four in one colour, before a wagon arrives at a full siding and ends the night';
const CONTROLS = 'Tap a siding, then where its wagons go, or use the arrow keys and Space';
const ENDING = { y: 300, fontSize: 36 };
const ENDING_BESIDE = { width: 700, fontSize: 54 };
const BEST_KEY = 'night-shunting-best';

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private play!: Play;
  private sounds!: Sounds;
  private board!: Board;
  private title!: GameObjects.Text;
  private intro!: GameObjects.Text;
  private score!: GameObjects.Text;
  private ending!: GameObjects.Text;
  private pausedWords!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.play = { round: createRound(Math.random), showing: null };
    this.sounds = createSounds(this);
    this.board = createBoard(this);
    this.title = this.addText(280, 112);
    this.intro = this.addText(870, 44).setLineSpacing(16);
    this.score = this.addText(110, 72);
    this.ending = this.addText(ENDING.y, ENDING.fontSize).setLineSpacing(6);
    this.pausedWords = this.addText(920, 48).setLineSpacing(16);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.become(pass(this.play, elapsedMs));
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
      this.press(choose, (round) => tap(round, sidingAt(x, y), Math.random));
    };
    const pauseNow = () => this.become(act(this.play, pause));
    const { KEY_DOWN } = Input.Keyboard.Events;
    const onPress = (key: string, press: () => void) => {
      this.input.keyboard?.on(`${KEY_DOWN}${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) press();
      });
    };
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT');
    onPress('SPACE', () => this.press(choose, (round) => pressSpace(round, Math.random)));
    onPress('P', () => this.press(act, pressP));
    onPress('LEFT', () => this.press(act, (round) => pressArrow(round, -1)));
    onPress('RIGHT', () => this.press(act, (round) => pressArrow(round, 1)));
    this.input.on(Input.Events.POINTER_DOWN, tapNow);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        this.press(act, tapPauseMark);
      },
    );

    const centre = () => {
      this.cameras.main.centerOn(WIDTH / 2, HEIGHT / 2);
      this.placeEnding((this.scale.width - WIDTH) / 2);
    };
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, pauseNow);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, pauseNow);
    });
  }

  private placeEnding(roomBeside: number) {
    if (roomBeside < ENDING_BESIDE.width) {
      this.ending.setPosition(WIDTH / 2, ENDING.y).setFontSize(ENDING.fontSize);
    } else {
      this.ending.setPosition(-roomBeside / 2, HEIGHT / 2).setFontSize(ENDING_BESIDE.fontSize);
    }
  }

  private press(how: typeof act, press: Press) {
    if (this.actedThisFrame) return;
    const next = how(this.play, press);
    if (next.play === this.play) return;
    this.actedThisFrame = true;
    this.become(next);
  }

  private become({ play, begun }: Outcome) {
    const before = this.play.round.phase;
    this.play = play;
    const { phase, yard } = play.round;
    for (const kind of begun) this.sounds[kind]();
    if (phase === 'over' && before !== 'over') {
      this.best = Math.max(this.best, yard.trains);
      writeBest(this.best);
    }
    if (phase === 'ready' && before === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { round, showing } = this.play;
    const { phase, yard } = round;
    const { trains } = showing ? currentStep(showing).yard : yard;
    const best = `Best ${this.best}`;
    const isReady = phase === 'ready';
    this.title.setText(isReady ? document.title : '');
    this.intro.setText(
      isReady
        ? `${HOW_TO_PLAY}\n\n${CONTROLS}\n\nTap or press Space to start\nPress P or tap II to pause\n${best}`
        : '',
    );
    this.score.setText(isReady ? '' : `Trains ${trains}`);
    this.ending.setText(
      isEndShown(this.play)
        ? `No room for the next wagon\nin siding ${yard.next.siding + 1}\n${best}\nTap or press Space\nfor the start screen`
        : '',
    );
    this.pausedWords.setText(phase === 'paused' ? 'Paused\nTap or press Space to go on' : '');
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.play);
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
    const placed = <T extends { place: Geom.Rectangle }>({ place, ...rest }: T) => ({
      ...rest,
      ...onScreen(place),
    });
    const { round, showing } = this.play;
    const { phase, yard, mark: marked } = round;
    const { sidings, next, signal, mark } = layOut(round);
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...onScreen(text.getBounds()) }));
    const drawnWagons = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Image)
      .filter(({ visible, texture }) => visible && texture.key.startsWith('wagon-'))
      .map((wagon) => ({ alpha: wagon.alpha, ...onScreen(wagon.getBounds()) }));
    document.body.dataset.state = JSON.stringify({
      phase,
      showing: showing && currentStep(showing).happening.kind,
      best: this.best,
      trains: yard.trains,
      chosen: yard.chosen,
      sidings: sidings.map((siding) => ({
        ...placed(siding),
        wagons: siding.wagons.map(placed),
      })),
      next: next && { ...placed(next), siding: yard.next.siding, movesLeft: yard.next.movesLeft },
      signal: signal && onScreen(signal),
      mark: mark && { siding: marked.siding, ...onScreen(mark) },
      texts,
      drawnWagons,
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
