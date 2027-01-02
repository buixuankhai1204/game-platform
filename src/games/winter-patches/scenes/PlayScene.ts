import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import { nearestPlace } from '../../../logic/winter-patches/quilt';
import {
  act,
  choose,
  createRound,
  hideMark,
  lay,
  layChosen,
  marksAt,
  moveMark,
  pause,
  resume,
  step,
  type Laid,
  type Round,
} from '../../../logic/winter-patches/round';
import type { OfferIndex } from '../../../logic/winter-patches/turn';
import type { Box } from '../cloth';
import {
  createView,
  heldAbove,
  HEIGHT,
  inSquares,
  offerAt,
  offerBox,
  pieceBoxes,
  PLATE_BOX,
  QUILT,
  squareBox,
  standingOnQuilt,
  WIDTH,
  type Held,
  type View,
} from '../view';

const HOW_TO_PLAY =
  'Drag patches onto the quilt to finish full rows and columns, or choose with 1 to 3, move with the arrow keys and lay with Space';
const ABOUT_KNOTS =
  'Knots tie themselves where the loops count down; a row of one cloth loosens those beside it';
const BEST_KEY = 'winter-patches-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#fbf3e0', align: 'center' };
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

const CHOOSING_KEYS = [
  ['ONE', 0],
  ['TWO', 1],
  ['THREE', 2],
  ['NUMPAD_ONE', 0],
  ['NUMPAD_TWO', 1],
  ['NUMPAD_THREE', 2],
] as const;
const MOVING_KEYS = [
  ['LEFT', { x: -1, y: 0 }],
  ['RIGHT', { x: 1, y: 0 }],
  ['UP', { x: 0, y: -1 }],
  ['DOWN', { x: 0, y: 1 }],
] as const;

interface Drag extends Held {
  readonly pointer: Input.Pointer;
}

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private drag: Drag | null = null;
  private view!: View;
  private title!: GameObjects.Text;
  private intro!: GameObjects.Text;
  private score!: GameObjects.Text;
  private pausedWords!: GameObjects.Text;
  private ending!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.drag = null;
    this.view = createView(this);
    this.title = this.addText(140, 84);
    this.intro = this.addText(620, 36).setLineSpacing(6);
    this.score = this.addText(95, 80);
    this.pausedWords = this.addText(QUILT.y + QUILT.size / 2, 48).setLineSpacing(16);
    this.ending = this.addText(1127, 44).setLineSpacing(8);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 40 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.round = step(this.round, elapsedMs);
    if (this.view.step(elapsedMs) && import.meta.env.MODE !== 'production') this.publishDrawn();
  }

  private addText(y: number, fontSize: number) {
    return this.add
      .text(WIDTH / 2, y, '', { ...FONT, fontSize })
      .setOrigin(0.5)
      .setWordWrapWidth(WIDTH - 80, true);
  }

  private listen() {
    const oncePerFrame = (then: () => void) => () => {
      if (this.actedThisFrame) return;
      const before = this.round;
      then();
      this.actedThisFrame = this.round !== before;
    };
    const actNow = oncePerFrame(() => this.become(act(this.round, Math.random)));
    const pauseNow = () => this.become(pause(this.round));
    const pauseByMark = oncePerFrame(pauseNow);
    const togglePause = oncePerFrame(() =>
      this.become(this.round.phase === 'paused' ? resume(this.round) : pause(this.round)),
    );
    const layNow = oncePerFrame(() => this.settle(layChosen(this.round, Math.random), null));
    const onPress = (key: string, then: () => void) =>
      this.input.keyboard?.on(
        `${Input.Keyboard.Events.KEY_DOWN}${key}`,
        ({ repeat, metaKey, ctrlKey, altKey }: KeyboardEvent) => {
          if (!repeat && !metaKey && !ctrlKey && !altKey) then();
        },
      );
    const unlessDragging = (then: () => void) => () => {
      if (!this.drag) then();
    };
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT,UP,DOWN');
    onPress('P', togglePause);
    onPress(
      'SPACE',
      unlessDragging(() => (this.round.phase === 'playing' ? layNow() : actNow())),
    );
    for (const [key, offer] of CHOOSING_KEYS)
      onPress(
        key,
        unlessDragging(() => this.become(choose(this.round, offer))),
      );
    for (const [key, by] of MOVING_KEYS)
      onPress(
        key,
        unlessDragging(() => this.become(moveMark(this.round, by))),
      );
    this.input.on(Input.Events.POINTER_DOWN, (pointer: Input.Pointer) => {
      if (this.round.phase !== 'playing') actNow();
      else if (pointer.leftButtonDown()) this.take(pointer);
    });
    this.input.on(Input.Events.POINTER_MOVE, (pointer: Input.Pointer) => {
      if (this.drag?.pointer === pointer) this.hold(pointer, this.drag.offer);
    });
    const letGo = (pointer: Input.Pointer) => {
      if (this.drag?.pointer === pointer && !pointer.leftButtonDown()) this.letGo(this.drag);
    };
    this.input.on(Input.Events.POINTER_UP, letGo);
    this.input.on(Input.Events.POINTER_UP_OUTSIDE, letGo);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        pauseByMark();
      },
    );

    const centre = () => {
      this.cameras.main.centerOn(WIDTH / 2, HEIGHT / 2);
      this.show();
    };
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, pauseNow);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, pauseNow);
    });
  }

  private take(pointer: Input.Pointer) {
    if (this.drag || this.actedThisFrame) return;
    const offer = offerAt(this.cameras.main.getWorldPoint(pointer.x, pointer.y));
    if (offer === null) return;
    this.become(hideMark(this.round));
    this.hold(pointer, offer);
  }

  private hold(pointer: Input.Pointer, offer: OfferIndex) {
    const finger = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.drag = { pointer, ...heldAbove(finger, offer, this.round.table.offers[offer]) };
    this.show();
  }

  private letGo(drag: Drag) {
    this.drag = null;
    const at = nearestPlace(inSquares(drag.corner));
    if (!drag.pointer.wasCanceled) this.settle(lay(this.round, drag.offer, at, Math.random), drag);
    this.show();
  }

  private settle(laid: Laid, from: Held | null) {
    this.view.follow(this.round, laid, from);
    this.become(laid.round);
  }

  private become(next: Round) {
    const before = this.round;
    if (next === before) return;
    this.round = next;
    if (next.phase !== 'playing') this.drag = null;
    if (next.table.score > before.table.score) this.playSound(POINT_SOUND);
    if (next.phase === 'over' && before.phase !== 'over') {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.table.score);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { phase, table } = this.round;
    const best = `Best ${this.best}`;
    const wordsIn = (wanted: Round['phase'], words: string) => (phase === wanted ? words : '');
    this.title.setText(wordsIn('ready', document.title));
    this.intro.setText(
      wordsIn(
        'ready',
        `${HOW_TO_PLAY}\n\n${ABOUT_KNOTS}\n\nTap or press Space to start\nPress P or tap II to pause\n${best}`,
      ),
    );
    this.score.setText(phase === 'playing' || phase === 'paused' ? `${table.score}` : '');
    this.pausedWords.setText(wordsIn('paused', 'Paused\nTap or press Space\nto go on'));
    this.ending.setText(
      wordsIn(
        'over',
        `No patch fits any more\nRows and columns ${table.score}\n${best}\n\nTap or press Space\nfor the start screen`,
      ),
    );
    this.pauseButton.setVisible(phase === 'playing');
    this.view.draw(this.round, this.held(), this.marks());
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private held(): Held | null {
    if (this.drag) return this.drag;
    const { markShown, phase } = this.round;
    return markShown && phase !== 'over' ? standingOnQuilt(this.round) : null;
  }

  private marks() {
    const held = this.held();
    if (!held) return null;
    return marksAt(this.round.table, held.offer, nearestPlace(inSquares(held.corner)));
  }

  private onScreen({ left, right, top, bottom }: Box): Box {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    return {
      left: (left - x) / width,
      right: (right - x) / width,
      top: (top - y) / height,
      bottom: (bottom - y) / height,
    };
  }

  private publishDrawn() {
    const { picture, strips, offers, held, ...rest } = this.view.drawn();
    const boxes = Object.entries({ picture, strips, offers, held }).map(([name, box]) => [
      name,
      box && this.onScreen(box),
    ]);
    document.body.dataset.drawn = JSON.stringify({ ...Object.fromEntries(boxes), ...rest });
  }

  private publish() {
    this.publishDrawn();
    const onScreen = (box: Box) => this.onScreen(box);
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...onScreen(text.getBounds()) }));
    const { phase, table, chosen, mark, markShown } = this.round;
    const isLaidOut = phase !== 'ready';
    const marks = this.marks();
    document.body.dataset.state = JSON.stringify({
      phase,
      best: this.best,
      table,
      held: this.drag?.offer ?? null,
      chosen: markShown ? { offer: chosen, at: mark } : null,
      squares: isLaidOut
        ? table.quilt.map((row, down) =>
            row.map((_, across) => onScreen(squareBox({ x: across, y: down }))),
          )
        : [],
      offers: isLaidOut
        ? table.offers.map((_, index) => {
            const offer = index as OfferIndex;
            return {
              ...onScreen(offerBox(offer, phase)),
              cells: pieceBoxes(this.round, offer, this.held()).map(onScreen),
            };
          })
        : [],
      sign: isLaidOut && phase !== 'over' ? onScreen(squareBox(table.sign)) : null,
      marks: marks && {
        ...marks,
        places: marks.squares.map((square) => onScreen(squareBox(square))),
      },
      plate: phase === 'paused' ? onScreen(PLATE_BOX) : null,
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
