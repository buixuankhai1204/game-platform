import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import {
  act,
  createRound,
  pause,
  resume,
  step,
  type Round,
} from '../../../logic/winter-patches/round';

export const WIDTH = 750;
export const HEIGHT = 1334;

const HOW_TO_PLAY = 'Tap while the marker is in the light';
const BEST_KEY = 'winter-patches-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private board!: Board;
  private headline!: GameObjects.Text;
  private message!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.board = createBoard(this);
    this.headline = this.addText(280, 112);
    this.message = this.addText(1040, 44).setLineSpacing(16);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.become(step(this.round, elapsedMs));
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
    this.input.on(Input.Events.POINTER_DOWN, actNow);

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
    if (next.score > before.score) this.playSound(POINT_SOUND);
    if (next.phase === 'over' && before.phase !== 'over') {
      this.playSound(END_SOUND);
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
        `${HOW_TO_PLAY}\n\nTap or press Space to start\nPress P to pause\n${best}`,
      ],
      playing: [`${score}`, ''],
      paused: ['Paused', 'Tap or press Space to go on'],
      over: [`${score}`, `Round over\n${best}\n\nTap or press Space\nfor the start screen`],
    }[phase];
    this.headline.setText(words[0]!);
    this.message.setText(words[1]!);
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.round);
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
    document.body.dataset.state = JSON.stringify({ ...this.round, best: this.best, texts });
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

interface Board {
  draw(round: Round): void;
}

const BAR = { x: 55, y: HEIGHT / 2, width: WIDTH - 110, height: 90 };
const BAR_COLOUR = 0x33425a;
const ZONE_COLOUR = 0xffc857;
const MARKER_COLOUR = 0xf4f1e8;
const MISSED_COLOUR = 0xff5d5d;

function createBoard(scene: Scene): Board {
  const bar = scene.add.rectangle(BAR.x, BAR.y, BAR.width, BAR.height, BAR_COLOUR);
  const zone = scene.add.rectangle(BAR.x, BAR.y, BAR.width, BAR.height, ZONE_COLOUR);
  const marker = scene.add.rectangle(BAR.x, BAR.y, 12, BAR.height + 60, MARKER_COLOUR);
  bar.setOrigin(0, 0.5);
  zone.setOrigin(0, 0.5);
  return {
    draw(round) {
      zone.setX(BAR.x + round.zone.start * BAR.width);
      zone.setSize(round.zone.width * BAR.width, BAR.height);
      marker.setX(BAR.x + round.marker * BAR.width);
      marker.setFillStyle(round.phase === 'over' ? MISSED_COLOUR : MARKER_COLOUR);
      for (const shape of [bar, zone, marker]) shape.setAlpha(round.phase === 'paused' ? 0.35 : 1);
    },
  };
}
