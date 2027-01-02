import { Core, GameObjects, Input, Scale, Scene, Scenes, type Types } from 'phaser';
import {
  act,
  createRound,
  hold,
  letGo,
  pause,
  resume,
  stay,
  steerBy,
  steerByKeys,
  step,
  type Round,
  type Side,
} from '../../../logic/before-noon/round';
import { shareLeft } from '../../../logic/before-noon/ball';
import { sunAt } from '../../../logic/before-noon/morning';
import { createSounds, type Sounds } from '../sounds';
import { createBoard, HEIGHT, INK, WIDTH, type Board, type Place } from '../view';

const HOW_TO_PLAY =
  'Drag, or hold the left or right arrow key: dodge sunbeams, roll over snow heaps to grow back';
const BEST_KEY = 'before-noon-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: INK, align: 'center' };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private finger: { readonly id: number; x: number | null } | null = null;
  private held: readonly Side[] = [];
  private round!: Round;
  private board!: Board;
  private sounds!: Sounds;
  private title!: GameObjects.Text;
  private score!: GameObjects.Text;
  private message!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.finger = null;
    this.round = createRound();
    this.board = createBoard(this);
    this.sounds = createSounds(this);
    this.title = this.addText(190, 76).setFontStyle('bold');
    this.score = this.addText(80, 72).setFontStyle('bold');
    this.message = this.addText(590, 42).setLineSpacing(10);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    const { round, happened } = step(this.round, elapsedMs, Math.random);
    this.board.react(happened, round);
    this.sounds.react(happened);
    this.become(round, elapsedMs);
  }

  private addText(y: number, fontSize: number) {
    return this.add
      .text(WIDTH / 2, y, '', { ...FONT, fontSize })
      .setOrigin(0.5)
      .setWordWrapWidth(WIDTH - 130, true);
  }

  private listen() {
    const oncePerFrame = (then: () => void) => () => {
      if (this.actedThisFrame) return;
      this.actedThisFrame = true;
      then();
    };
    const actNow = oncePerFrame(() => this.become(act(this.round)));
    const pressSpace = () => {
      if (this.round.phase !== 'playing') actNow();
    };
    const holdKeys = (held: readonly Side[]) => {
      this.held = held;
      if (!this.finger) this.become(steerByKeys(this.round, held));
    };
    const letAllKeysGo = () => holdKeys([]);
    const touch = ({ id, x }: Input.Pointer) => {
      if (this.round.phase !== 'playing') actNow();
      if (this.round.phase !== 'playing' || this.finger) return;
      this.finger = { id, x };
      this.become(stay(this.round));
    };
    const drag = ({ id, x }: Input.Pointer) => {
      if (this.finger?.id !== id) return;
      this.become(steerBy(this.round, x - (this.finger.x ?? x)));
      if (this.finger) this.finger.x = x;
    };
    const lift = ({ id }: Input.Pointer) => {
      if (this.finger?.id !== id) return;
      this.finger = null;
      this.become(steerByKeys(this.round, this.held));
    };
    const pauseNow = () => this.become(pause(this.round));
    const hide = () => {
      letAllKeysGo();
      pauseNow();
    };
    const pauseByMark = oncePerFrame(pauseNow);
    const togglePause = oncePerFrame(() =>
      this.become(this.round.phase === 'paused' ? resume(this.round) : pause(this.round)),
    );
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const letGoWithMeta = ({ key }: KeyboardEvent) => {
      if (key === 'Meta') letAllKeysGo();
    };
    const { ANY_KEY_DOWN, ANY_KEY_UP, KEY_DOWN, KEY_UP } = Input.Keyboard.Events;
    this.input.keyboard?.on(ANY_KEY_DOWN, letGoWithMeta);
    this.input.keyboard?.on(ANY_KEY_UP, letGoWithMeta);
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(pressSpace));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    for (const side of ['left', 'right'] as const) {
      const key = side.toUpperCase();
      this.input.keyboard?.on(`${KEY_DOWN}${key}`, ({ metaKey }: KeyboardEvent) => {
        if (!metaKey) holdKeys(hold(this.held, side));
      });
      this.input.keyboard?.on(`${KEY_UP}${key}`, () => holdKeys(letGo(this.held, side)));
    }
    this.input.on(Input.Events.POINTER_DOWN, touch);
    this.input.on(Input.Events.POINTER_MOVE, drag);
    this.input.on(Input.Events.POINTER_UP, lift);
    this.input.on(Input.Events.POINTER_UP_OUTSIDE, lift);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        pauseByMark();
      },
    );

    const centre = () => {
      if (this.finger) this.finger.x = null;
      this.cameras.main.centerOn(WIDTH / 2, HEIGHT / 2);
    };
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, hide);
    this.game.events.on(Core.Events.BLUR, letAllKeysGo);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, hide);
      this.game.events.off(Core.Events.BLUR, letAllKeysGo);
    });
  }

  private become(next: Round, elapsedMs = 0) {
    const before = this.round;
    const goesOn = next.phase === 'playing' && before.phase !== 'playing';
    this.round = goesOn ? steerByKeys(next, this.held) : next;
    if (next.phase !== 'playing') this.finger = null;
    if (next.phase === 'over' && before.phase !== 'over') {
      this.sounds.end();
      this.best = Math.max(this.best, Math.floor(next.metres));
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show(elapsedMs);
  }

  private show(elapsedMs = 0) {
    const { phase, metres } = this.round;
    const best = `Best ${this.best} m`;
    const message = {
      ready: `${HOW_TO_PLAY}\n\nTap or press Space to start\nPress P to pause\n${best}`,
      playing: '',
      paused: 'Paused\n\nTap or press Space\nto go on',
      over: `Too little snow left\n${best}\n\nTap or press Space\nfor the start screen`,
    }[phase];
    this.title.setText(phase === 'ready' ? document.title.replace(' Before', '\nBefore') : '');
    this.score.setText(phase === 'ready' ? '' : `${Math.floor(metres)} m`);
    this.message.setText(message);
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.round, elapsedMs);
    this.board.layPlate(phase === 'paused' ? this.message.getBounds() : null);
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private publish() {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    const placeOf = ({ left, right, top, bottom }: Place) => ({
      left: (left - x) / width,
      right: (right - x) / width,
      top: (top - y) / height,
      bottom: (bottom - y) / height,
    });
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...placeOf(text.getBounds()) }));
    const { phase, x: ballX, snow, strikes, playedMs, metres, announced } = this.round;
    const {
      ball,
      slope,
      wood,
      patch,
      plate,
      dial,
      picture,
      announced: signs,
      striking,
      moving,
    } = this.board.parts();
    document.body.dataset.state = JSON.stringify({
      ...{ phase, x: ballX, strikes, metres, best: this.best, texts },
      ...{ snowLeft: shareLeft(snow), sun: sunAt(playedMs), waysOut: announced?.waysOut ?? [] },
      leftMs: announced?.leftMs ?? null,
      ...{
        ball: placeOf(ball),
        slope: placeOf(slope),
        wood: placeOf(wood),
        patch: patch && placeOf(patch),
      },
      ...{ plate: plate && placeOf(plate), dial: dial && placeOf(dial) },
      picture: picture && placeOf(picture),
      ...moving,
      ...{ announced: signs.map(placeOf), striking: striking.map(placeOf) },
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
