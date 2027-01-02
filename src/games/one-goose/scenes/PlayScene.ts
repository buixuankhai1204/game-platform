import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import type { Wind } from '../../../logic/one-goose/flight';
import {
  act,
  createRound,
  hold,
  pause,
  resume,
  step,
  type Round,
} from '../../../logic/one-goose/round';
import { createBoard, FIELD, HEIGHT, INK, WIDTH, type Board, type Place } from '../view';

const HOW_TO_PLAY =
  'Hold a finger or Space to fly faster, let go to fall back. Stay level with a gap and you slip in.';
const WIND_WORDS: Readonly<Record<Wind, string>> = {
  headwind: '↓\nHeadwind',
  calm: 'Calm',
  tailwind: '↑\nTailwind',
};
const BEST_KEY = 'one-goose-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: INK, align: 'center' };
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private fingers: readonly Input.Pointer[] = [];
  private round!: Round;
  private board!: Board;
  private count!: GameObjects.Text;
  private wind!: GameObjects.Text;
  private headline!: GameObjects.Text;
  private message!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.fingers = [];
    this.round = createRound(Math.random);
    this.board = createBoard(this);
    this.count = this.add.text(24, 24, '', {
      ...FONT,
      fontSize: 72,
      fontStyle: 'bold',
      backgroundColor: FIELD,
      padding: { x: 24, y: 8 },
    });
    this.wind = this.add.text(WIDTH - 90, 150, '', { ...FONT, fontSize: 34 }).setOrigin(0.5, 0);
    this.headline = this.addText(230, 100).setFontStyle('bold');
    this.message = this.addText(760, 42).setLineSpacing(12);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.fingers = this.fingers.filter((finger) => finger.isDown);
    const held = hold(this.round, this.fingers.length > 0);
    this.become(step(held, elapsedMs, Math.random).round);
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
    const actUnlessPlaying = () => {
      if (this.round.phase !== 'playing') actNow();
    };
    const touch = (finger: Input.Pointer) => {
      actUnlessPlaying();
      if (this.round.phase !== 'playing') return;
      this.fingers = [...this.fingers, finger];
      this.become(hold(this.round, true));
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
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(actUnlessPlaying));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    this.input.on(Input.Events.POINTER_DOWN, touch);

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

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    if (next.phase !== 'playing') this.fingers = [];
    if (next.joined > before.joined) this.playSound(POINT_SOUND);
    if (next.phase === 'over' && before.phase !== 'over') {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.joined);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { phase, joined, flock, coming, flight } = this.round;
    const best = `Best ${this.best}`;
    const why = flight.end === 'bumped' ? 'You bumped into a goose' : 'The open sky ended';
    const words = {
      ready: [
        document.title,
        `${HOW_TO_PLAY}\n\nTap or press Space to start\nPress P to pause\n${best}`,
      ],
      playing: ['', ''],
      paused: ['Paused', 'Tap or press Space to go on'],
      over: [
        `${joined}`,
        `${joined === 1 ? 'flock' : 'flocks'} joined\n${why}\n${best}\n\nTap or press Space\nfor the start screen`,
      ],
    }[phase];
    const inTheAir = phase === 'playing' || phase === 'paused';
    this.headline.setText(words[0]!);
    this.message.setText(words[1]!);
    this.count.setText(`${joined}`).setVisible(inTheAir);
    this.wind.setText(WIND_WORDS[(coming?.flock ?? flock).wind]).setVisible(inTheAir);
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.round);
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
    const parts = this.board.parts();
    const seen = parts && {
      goose: placeOf(parts.goose),
      line: parts.line.map((goose) => ({ ...placeOf(goose), tired: goose.tired })),
      gaps: parts.gaps.map(placeOf),
      cloudEdge: (parts.cloudEdge - y) / height,
      speedFits: parts.speedFits,
    };
    document.body.dataset.state = JSON.stringify({ ...this.round, best: this.best, texts, seen });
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
