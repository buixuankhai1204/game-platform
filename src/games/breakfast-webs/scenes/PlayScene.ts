import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import { threadsAtLimit } from '../../../logic/breakfast-webs/reach';
import {
  act,
  createRound,
  happenedBetween,
  letGo,
  moveFinger,
  pause,
  resume,
  secondsAdded,
  secondsLeft,
  step,
  takeKnot,
  type Round,
} from '../../../logic/breakfast-webs/round';
import { tanglesOf } from '../../../logic/breakfast-webs/tangles';
import { createView, DROP, HEIGHT, WIDTH, type View } from '../view';

const HOW_TO_PLAY =
  'Drag knots until no threads cross. Or choose one with Tab and move it with the arrows.';
const BEST_KEY = 'breakfast-webs-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f1f5ec', align: 'center' };
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private holder: Input.Pointer | null = null;
  private view!: View;
  private headline!: GameObjects.Text;
  private message!: GameObjects.Text;
  private webs!: GameObjects.Text;
  private seconds!: GameObjects.Text;
  private added!: GameObjects.Text;
  private tangles!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.holder = null;
    this.view = createView(this);
    this.headline = this.addText(190, 88);
    this.message = this.addText(960, 44).setLineSpacing(12);
    this.webs = this.addText(DROP.y, 44).setX(40).setOrigin(0, 0.5);
    this.seconds = this.addText(DROP.y, 60)
      .setX(DROP.x + 55)
      .setOrigin(0, 0.5);
    this.added = this.addText(DROP.y, 44)
      .setX(DROP.x + 145)
      .setOrigin(0, 0.5);
    this.tangles = this.addText(215, 40);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.become(step(this.round, elapsedMs, Math.random));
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
      this.actedThisFrame = true;
      then();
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
    const { KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(actNow));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    this.input.on(Input.Events.POINTER_DOWN, (pointer: Input.Pointer) => {
      if (this.round.phase !== 'playing') actNow();
      else if (pointer.leftButtonDown() && !this.actedThisFrame) this.take(pointer);
    });
    this.input.on(Input.Events.POINTER_MOVE, (pointer: Input.Pointer) => {
      if (this.holder === pointer) this.become(moveFinger(this.round, this.placeUnder(pointer)));
    });
    const lift = (pointer: Input.Pointer) => {
      if (this.holder === pointer && !pointer.leftButtonDown()) this.become(letGo(this.round));
    };
    this.input.on(Input.Events.POINTER_UP, lift);
    this.input.on(Input.Events.POINTER_UP_OUTSIDE, lift);

    this.pauseButton.on(
      Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Input.Pointer, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        pauseByMark();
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

  private take(pointer: Input.Pointer) {
    const next = takeKnot(this.round, this.placeUnder(pointer), pointer.wasTouch);
    if (next.hold && !this.round.hold) this.holder = pointer;
    this.become(next);
  }

  private placeUnder(pointer: Input.Pointer) {
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x, y };
  }

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    if (!next.hold) this.holder = null;
    const happened = happenedBetween(before, next);
    if (happened.includes('mended')) this.playSound(POINT_SOUND);
    if (happened.includes('over')) {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.mended);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { phase, mended, shownMs } = this.round;
    const best = `Best ${this.best}`;
    const words = {
      ready: [
        document.title,
        `${HOW_TO_PLAY}\n\nTap or press Space to start\nPress P or tap II to pause\n${best}`,
      ],
      playing: ['', ''],
      paused: ['', 'Paused\nTap or press Space to go on'],
      over: [
        `Webs ${mended}`,
        `The dew has dried\n${best}\n\nTap or press Space\nfor the start screen`,
      ],
    }[phase];
    this.headline.setText(words[0]!);
    this.message.setText(words[1]!);
    const isInRound = phase === 'playing' || phase === 'paused';
    const left = tanglesOf(this.round.web).length;
    this.webs.setText(isInRound ? `Webs ${mended}` : '');
    this.seconds.setText(isInRound ? `${secondsLeft(this.round)}` : '');
    this.added.setText(shownMs > 0 && isInRound ? addedWords(secondsAdded(this.round)) : '');
    this.tangles.setText(phase === 'playing' ? tangleWords(left) : '');
    this.pauseButton.setVisible(phase === 'playing');
    this.view.draw(this.round);
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private publish() {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => {
        const bounds = text.getBounds();
        return {
          text: text.text,
          left: (bounds.left - x) / width,
          right: (bounds.right - x) / width,
          top: (bounds.top - y) / height,
          bottom: (bounds.bottom - y) / height,
        };
      });
    document.body.dataset.state = JSON.stringify({
      ...this.round,
      best: this.best,
      tangles: tanglesOf(this.round.web),
      atLimit: this.round.hold ? threadsAtLimit(this.round.web, this.round.hold.knot) : [],
      wayBack: this.round.madeBy.map(({ knot, from }) => ({ knot, to: from })).reverse(),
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

function addedWords(seconds: number): string {
  return seconds > 0 ? `+${seconds} s` : '';
}

function tangleWords(count: number): string {
  if (count === 0) return 'Mended';
  return count === 1 ? '1 tangle' : `${count} tangles`;
}
