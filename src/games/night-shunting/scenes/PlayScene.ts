import { Core, GameObjects, Input, Scale, Scene, Scenes, type Geom, type Types } from 'phaser';
import {
  createRound,
  pause,
  pressArrow,
  pressP,
  pressSpace,
  step,
  tap,
  tapPauseMark,
  type Round,
} from '../../../logic/night-shunting/round';
import {
  advance,
  begunBetween,
  currentStep,
  show,
  type Showing,
} from '../../../logic/night-shunting/showing';
import { createSounds, type Sounds } from '../sounds';
import { createBoard, FONT, HEIGHT, layOut, sidingAt, WIDTH, type Board } from '../view';

const HOW_TO_PLAY =
  'Send off trains of four in one colour, before a wagon arrives at a full siding and ends the night';
const CONTROLS = 'Tap a siding, then where its wagons go, or use the arrow keys and Space';
const BEST_KEY = 'night-shunting-best';

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private showing: Showing | null = null;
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
    this.round = createRound(Math.random);
    this.showing = null;
    this.sounds = createSounds(this);
    this.board = createBoard(this);
    this.title = this.addText(280, 112);
    this.intro = this.addText(820, 44).setLineSpacing(16);
    this.score = this.addText(110, 72);
    this.ending = this.addText(300, 36).setLineSpacing(6);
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
    if (this.showing) this.showOn(this.showing, elapsedMs);
    else this.round = step(this.round, elapsedMs);
    this.show();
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
      this.choose((round) => tap(round, sidingAt(x, y), Math.random));
    };
    const pauseNow = () => this.become(pause(this.round));
    const { KEY_DOWN } = Input.Keyboard.Events;
    const onPress = (key: string, press: () => void) => {
      this.input.keyboard?.on(`${KEY_DOWN}${key}`, (event: KeyboardEvent) => {
        if (!event.repeat) press();
      });
    };
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT');
    onPress('SPACE', () => this.choose((round) => pressSpace(round, Math.random)));
    onPress('P', () => this.act(pressP));
    onPress('LEFT', () => this.act((round) => pressArrow(round, -1)));
    onPress('RIGHT', () => this.act((round) => pressArrow(round, 1)));
    this.input.on(Input.Events.POINTER_DOWN, tapNow);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        this.act(tapPauseMark);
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

  private choose(press: (round: Round) => Round) {
    if (this.actedThisFrame) return;
    const { showing, round } = this;
    if (!showing || round.phase === 'paused') return this.act(press);
    this.showing = null;
    this.playBegun(showing);
    if (round.phase === 'playing') this.act(press);
    this.actedThisFrame = true;
    this.show();
  }

  private act(press: (round: Round) => Round) {
    if (this.actedThisFrame) return;
    const next = press(this.round);
    if (next === this.round) return;
    this.actedThisFrame = true;
    this.become(next);
  }

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    if (next.yard !== before.yard) this.startShowing(show(before.yard, next.happenings));
    if (next.phase === 'over' && before.phase !== 'over') {
      this.best = Math.max(this.best, next.yard.trains);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private startShowing(showing: Showing | null) {
    this.showing = showing;
    if (showing) this.sounds[currentStep(showing).happening.kind]();
  }

  private showOn(showing: Showing, elapsedMs: number) {
    if (this.round.phase === 'paused') return;
    this.showing = advance(showing, elapsedMs);
    this.playBegun(showing);
  }

  private playBegun(before: Showing) {
    const begun = begunBetween(before, this.showing).map(({ kind }) => kind);
    for (const kind of new Set(begun)) this.sounds[kind]();
  }

  private show() {
    const { phase, yard } = this.round;
    const isOver = phase === 'over' && !this.showing;
    const { trains } = this.showing ? currentStep(this.showing).yard : yard;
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
      isOver
        ? `No room for the next wagon\nin siding ${yard.next.siding + 1}\n${best}\nTap or press Space\nfor the start screen`
        : '',
    );
    this.pausedWords.setText(phase === 'paused' ? 'Paused\nTap or press Space to go on' : '');
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.round, this.showing);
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
    const { phase, yard, mark: marked } = this.round;
    const { sidings, next, signal, mark } = layOut(this.round);
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...onScreen(text.getBounds()) }));
    document.body.dataset.state = JSON.stringify({
      phase,
      showing: this.showing && currentStep(this.showing).happening.kind,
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
