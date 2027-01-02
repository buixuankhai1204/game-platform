import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import { thumbDown, thumbMoved, type Hold, type Thumb } from '../../../logic/newt-bell/bell';
import {
  act,
  createRound,
  pause,
  pressBy,
  resume,
  scoreOf,
  step,
  type Happening,
  type Round,
} from '../../../logic/newt-bell/round';
import { SIGN_MS } from '../../../logic/newt-bell/water';
import { createView, HEIGHT, INK, WIDTH, type Place, type View } from '../view';

const BY_TOUCH = 'Hold to press the bell down, and drag to its raised side to keep it level.';
const BY_KEYS = 'Keys: hold Space, and tip it with left and right.';
const BEST_KEY = 'newt-bell-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: INK, align: 'center' };
const CATCH_SOUND = { from: 330, to: 660, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private finger: { readonly id: number; thumb: Thumb; screenChanged: boolean } | null = null;
  private round!: Round;
  private view!: View;
  private headline!: GameObjects.Text;
  private message!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.finger = null;
    this.round = createRound(Math.random);
    this.view = createView(this);
    this.headline = this.addText(85, 64).setFontStyle('bold');
    this.message = this.addText(530, 40).setOrigin(0.5, 0).setLineSpacing(8);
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
    this.become(round, happened, elapsedMs);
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
    const actNow = oncePerFrame(() => this.become(act(this.round, Math.random)));
    const pressWith = (hold: Hold) => {
      const { round, happened } = pressBy(this.round, hold);
      this.become(round, happened);
    };
    const touch = ({ id, x }: Input.Pointer) => {
      if (this.round.phase !== 'playing') actNow();
      if (this.round.phase !== 'playing' || this.finger) return;
      this.finger = { id, thumb: thumbDown(x), screenChanged: false };
      pressWith({ by: 'thumb', place: 0 });
    };
    const drag = ({ id, x }: Input.Pointer) => {
      if (this.finger?.id !== id) return;
      const { thumb, screenChanged } = this.finger;
      const moved = screenChanged ? thumbDown(x, thumb.place) : thumbMoved(thumb, x);
      this.finger = { id, thumb: moved, screenChanged: false };
      pressWith({ by: 'thumb', place: moved.place });
    };
    const lift = ({ id }: Input.Pointer) => {
      if (this.finger?.id !== id) return;
      this.finger = null;
      pressWith(null);
    };
    const pauseNow = () => this.become(pause(this.round));
    const pauseByMark = oncePerFrame(pauseNow);
    const togglePause = oncePerFrame(() =>
      this.become(this.round.phase === 'paused' ? resume(this.round) : pause(this.round)),
    );
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const { KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(actNow));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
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
      if (this.finger) this.finger.screenChanged = true;
      this.cameras.main.centerOn(WIDTH / 2, HEIGHT / 2);
    };
    centre();
    this.scale.on(Scale.Events.RESIZE, centre);
    this.game.events.on(Core.Events.HIDDEN, pauseNow);
    this.game.events.on(Core.Events.BLUR, pauseNow);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Scale.Events.RESIZE, centre);
      this.game.events.off(Core.Events.HIDDEN, pauseNow);
      this.game.events.off(Core.Events.BLUR, pauseNow);
    });
  }

  private become(next: Round, happened: readonly Happening[] = [], elapsedMs = 0) {
    const before = this.round;
    this.round = next;
    if (next.phase !== 'playing') this.finger = null;
    if (happened.includes('caught')) this.playSound(CATCH_SOUND);
    if (happened.includes('over')) {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, scoreOf(next));
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.view.react(happened);
    this.show(elapsedMs);
  }

  private show(elapsedMs = 0) {
    const { phase, bell } = this.round;
    const best = `Best ${this.best} m`;
    const depth = `${Math.floor(bell.depth)} m`;
    const words = {
      ready: [
        document.title,
        `${BY_TOUCH}\n\n${BY_KEYS}\n\nTap or press Space to start\nPress P or tap II to pause\n${best}`,
      ],
      playing: [depth, ''],
      paused: [depth, 'Paused\n\nTap or press Space\nto go on'],
      over: [
        `${scoreOf(this.round)} m`,
        `No air left\n${best}\n\nTap or press Space\nfor the start screen`,
      ],
    }[phase];
    this.headline.setText(words[0]!);
    this.message.setText(words[1]!);
    this.pauseButton.setVisible(phase === 'playing');
    this.view.draw(this.round, elapsedMs);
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
    const { phase, bell: state, water, hold } = this.round;
    const { bell, newt, bubbles, arrows, pond, garden, ...air } = this.view.places();
    document.body.dataset.state = JSON.stringify({
      ...{ ...state, ...air, phase, best: this.best, score: scoreOf(this.round), texts },
      isPressed: hold !== null,
      current: water.current && {
        from: water.current.from,
        pushes: water.current.ms > SIGN_MS,
        arrows: arrows.map(placeOf),
      },
      ...{ bell: bell && placeOf(bell), newt: placeOf(newt), bubbles: bubbles.map(placeOf) },
      ...{ pond: placeOf(pond), garden: placeOf(garden) },
    });
  }

  private playSound({ from, to, seconds }: typeof CATCH_SOUND) {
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
