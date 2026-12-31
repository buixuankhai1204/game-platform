import { Core, GameObjects, Input, Scale, Scene, Scenes, type Types } from 'phaser';
import {
  dragged,
  MOTH_RADIUS,
  notchesWhileHeld,
  ringAt,
} from '../../../logic/lantern-moth/dragging';
import { notchesBetween } from '../../../logic/lantern-moth/lantern';
import {
  act,
  chooseRing,
  createRound,
  isNewLastSecond,
  pause,
  resume,
  step,
  turnRing,
  type Round,
} from '../../../logic/lantern-moth/round';
import { createSounds, type Sounds } from '../sounds';
import { createLanternView, MIDDLE, PICTURE_TOP, type Box, type LanternView } from '../view';

export const WIDTH = 750;
export const HEIGHT = 1334;

const HOW_TO_PLAY =
  'Drag the rings, or turn them with the arrow keys, until their gaps line up and the moth can fly out';
const BEST_KEY = 'lantern-moth-best';
const MESSAGE_Y = 350;
const WIDEST_TEXT = WIDTH - 80;
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };

interface Drag {
  readonly pointer: Input.Pointer;
  readonly ring: number;
  readonly angle: number | null;
  readonly restAngle: number;
}

type Direction = 1 | -1;

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private drag: Drag | null = null;
  private heldKeys!: readonly Direction[];
  private heldMs = 0;
  private view!: LanternView;
  private sounds!: Sounds;
  private headline!: GameObjects.Text;
  private message!: GameObjects.Text;
  private hint!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.drag = null;
    this.heldKeys = [];
    this.view = createLanternView(this);
    this.sounds = createSounds(this);
    this.headline = this.addText(180, 112).setWordWrapWidth(null);
    this.message = this.addText(MESSAGE_Y, 44).setLineSpacing(16);
    this.hint = this.addText(1220, 44).setLineSpacing(16);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.view.advance(this.round, this.drag, elapsedMs);
    this.become(step(this.round, elapsedMs, Math.random));
    this.turnOn(elapsedMs);
  }

  private addText(y: number, fontSize: number) {
    return this.add
      .text(WIDTH / 2, y, '', { ...FONT, fontSize })
      .setOrigin(0.5)
      .setWordWrapWidth(WIDEST_TEXT, true);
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
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const { KEY_DOWN, KEY_UP, ANY_KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(actNow));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    for (const [key, outwards] of [
      ['UP', 1],
      ['DOWN', -1],
    ] as const) {
      const choose = oncePerPress(() => {
        if (!this.drag) this.become(chooseRing(this.round, outwards));
      });
      this.input.keyboard?.on(`${KEY_DOWN}${key}`, choose);
    }
    for (const [key, direction] of [
      ['LEFT', -1],
      ['RIGHT', 1],
    ] as const) {
      const turn = oncePerPress(() => this.pressTurn(direction));
      this.input.keyboard?.on(`${KEY_DOWN}${key}`, turn);
      this.input.keyboard?.on(`${KEY_UP}${key}`, () => {
        if (this.heldKeys.at(-1) === direction) this.heldMs = 0;
        this.heldKeys = this.heldKeys.filter((held) => held !== direction);
      });
    }
    const forgetKey = () => {
      this.heldKeys = [];
    };
    this.input.keyboard?.on(ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (event.metaKey) forgetKey();
    });
    this.input.on(Input.Events.POINTER_DOWN, (pointer: Input.Pointer) => {
      if (this.round.phase !== 'playing') actNow();
      else if (pointer.leftButtonDown()) this.grab(pointer);
    });
    const letGo = (pointer: Input.Pointer) => {
      if (this.drag?.pointer !== pointer || pointer.leftButtonDown()) return;
      this.drag = null;
      this.show();
    };
    this.input.on(Input.Events.POINTER_MOVE, (pointer: Input.Pointer) => {
      if (pointer.leftButtonDown()) this.pull(pointer);
      else letGo(pointer);
    });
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
      if (this.drag) this.drag = { ...this.drag, angle: null };
    };
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, pauseNow);
    this.game.events.on(Core.Events.BLUR, forgetKey);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, pauseNow);
      this.game.events.off(Core.Events.BLUR, forgetKey);
    });
  }

  private pressTurn(direction: Direction) {
    if (this.drag) return;
    this.heldKeys = [...this.heldKeys.filter((held) => held !== direction), direction];
    this.heldMs = 0;
    this.become(turnRing(this.round, this.round.chosen, direction));
  }

  private turnOn(elapsedMs: number) {
    const direction = this.heldKeys.at(-1);
    if (!direction) return;
    const before = notchesWhileHeld(this.heldMs);
    this.heldMs += elapsedMs;
    const notches = notchesWhileHeld(this.heldMs) - before;
    if (notches > 0) this.become(turnRing(this.round, this.round.chosen, notches * direction));
  }

  private grab(pointer: Input.Pointer) {
    if (this.drag || this.actedThisFrame || this.round.flightMs > 0) return;
    const { angle, distance } = this.fromMiddle(pointer);
    const ring = ringAt(distance, this.round.lantern.rings.length);
    if (ring === null) return;
    this.drag = { pointer, ring, angle, restAngle: 0 };
    this.heldKeys = [];
    this.become(turnRing(this.round, ring, 0));
  }

  private pull(pointer: Input.Pointer) {
    if (this.drag?.pointer !== pointer) return;
    const { angle, distance } = this.fromMiddle(pointer);
    if (distance < MOTH_RADIUS) return;
    const { ring, angle: angleBefore, restAngle } = this.drag;
    const turned = dragged(angleBefore ?? angle, angle, restAngle);
    this.drag = { pointer, ring, angle, restAngle: turned.restAngle };
    if (turned.notches !== 0) this.become(turnRing(this.round, ring, turned.notches));
  }

  private fromMiddle(pointer: Input.Pointer) {
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return {
      angle: Math.atan2(y - MIDDLE.y, x - MIDDLE.x),
      distance: Math.hypot(x - MIDDLE.x, y - MIDDLE.y),
    };
  }

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    if (next.phase !== 'playing' || next.flightMs > 0) {
      this.drag = null;
      this.heldKeys = [];
    }
    if (next.phase === 'playing' && before.flightMs === 0)
      this.sounds.notches(notchesBetween(before.lantern, next.lantern, next.chosen));
    if (next.score > before.score) this.sounds.freed();
    if (isNewLastSecond(before, next)) this.sounds.beat();
    if (next.phase === 'over' && before.phase !== 'over') {
      this.sounds.end();
      this.best = Math.max(this.best, next.score);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { phase, score } = this.round;
    const best = `Best ${this.best}`;
    const words = {
      ready: [
        document.title,
        `${HOW_TO_PLAY}\n\nTap or press Space to start\nPress P or tap II to pause\n${best}`,
        '',
      ],
      playing: [`${score}`, '', ''],
      paused: ['Paused', '', 'Tap or press Space to go on'],
      over: [
        `${score}`,
        `${score === 1 ? 'moth' : 'moths'} freed\nThe candle is burnt down\n${best}`,
        'Tap or press Space\nfor the start screen',
      ],
    }[phase];
    this.headline.setText(words[0]!);
    this.headline.setScale(Math.min(1, WIDEST_TEXT / this.headline.width));
    this.message.setText(words[1]!).setY(MESSAGE_Y).setScale(1);
    if (phase === 'ready') this.fitMessageAbovePicture();
    this.hint.setText(words[2]!);
    this.pauseButton.setVisible(phase === 'playing');
    this.view.draw(this.round, this.drag !== null);
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private fitMessageAbovePicture() {
    const { bottom } = this.headline.getBounds();
    this.message
      .setY((bottom + PICTURE_TOP) / 2)
      .setScale(Math.min(1, (PICTURE_TOP - bottom) / this.message.height));
  }

  private publish() {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    const onScreen = ({ left, right, top, bottom }: Box) => ({
      left: (left - x) / width,
      right: (right - x) / width,
      top: (top - y) / height,
      bottom: (bottom - y) / height,
    });
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...onScreen(text.getBounds()) }));
    const { picture, moth, rings, wheels, candle, ...drawn } = this.view.places(this.round);
    document.body.dataset.state = JSON.stringify({
      ...this.round,
      best: this.best,
      held: this.drag?.ring ?? null,
      texts,
      picture: picture.map(onScreen),
      moth: onScreen(moth),
      rings: rings.map(onScreen),
      wheels: wheels.map(onScreen),
      candle: candle.map(onScreen),
      ...drawn,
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
