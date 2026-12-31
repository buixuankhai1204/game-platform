import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import { thingAt } from '../../../logic/low-tide/beach';
import {
  createMark,
  hideMark,
  moveMark,
  settleMark,
  showMark,
  type Mark,
} from '../../../logic/low-tide/marking';
import {
  act,
  createRound,
  pause,
  pickThing,
  resume,
  step,
  type Round,
} from '../../../logic/low-tide/round';
import { createBoard, HEIGHT, pointInField, WIDTH, type Board } from '../view';

const HOW_TO_PLAY = 'Give each jar three of what it asks for; anything else fills a pocket';
const KEYS = 'Arrow keys move, Space picks\nPress P to pause';
const BEST_KEY = 'low-tide-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#f4f1e8', align: 'center' };
const POINT_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private mark!: Mark;
  private board!: Board;
  private title!: GameObjects.Text;
  private intro!: GameObjects.Text;
  private score!: GameObjects.Text;
  private note!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.round = createRound(Math.random);
    this.mark = createMark(this.round);
    this.board = createBoard(this);
    this.title = this.addText(280, 112);
    this.intro = this.addText(820, 44).setLineSpacing(16);
    this.score = this.addText(76, 64);
    this.note = this.addText(1005, 38).setLineSpacing(4);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.round = step(this.round, elapsedMs);
    this.show(elapsedMs);
  }

  private addText(y: number, fontSize: number) {
    return this.add
      .text(WIDTH / 2, y, '', { ...FONT, fontSize })
      .setOrigin(0.5)
      .setWordWrapWidth(WIDTH - 80, true);
  }

  private listen() {
    const oncePerFrame =
      <T extends unknown[]>(then: (...what: T) => void) =>
      (...what: T) => {
        if (this.actedThisFrame) return;
        this.actedThisFrame = true;
        then(...what);
      };
    const pressSpace = oncePerFrame(() => {
      if (this.round.phase !== 'playing') this.become(act(this.round, Math.random));
      else if (this.mark.shown) this.pickById(this.mark.thing.id);
      else this.mark = showMark(this.round, this.mark);
    });
    const touch = oncePerFrame((pointer: Input.Pointer) => {
      this.mark = hideMark(this.mark);
      if (this.round.phase === 'playing') this.pickAt(pointer);
      else this.become(act(this.round, Math.random));
    });
    const pauseNow = () => this.become(pause(this.round));
    const pauseByMark = oncePerFrame(() => {
      this.mark = hideMark(this.mark);
      pauseNow();
    });
    const togglePause = oncePerFrame(() =>
      this.become(this.round.phase === 'paused' ? resume(this.round) : pause(this.round)),
    );
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const { KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE,LEFT,RIGHT,UP,DOWN');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(pressSpace));
    for (const direction of ['left', 'right', 'up', 'down'] as const) {
      const move = () => {
        const moved = moveMark(this.round, this.mark, direction);
        if (this.actedThisFrame || moved === this.mark) return;
        this.actedThisFrame = true;
        this.mark = moved;
      };
      this.input.keyboard?.on(`${KEY_DOWN}${direction.toUpperCase()}`, move);
    }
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

  private pickAt({ x, y }: Input.Pointer) {
    const point = pointInField(this.cameras.main.getWorldPoint(x, y));
    const thing = thingAt(this.round.beach, point);
    if (thing) this.pickById(thing.id);
  }

  private pickById(id: number) {
    const { round, happened } = pickThing(this.round, id, Math.random);
    this.board.react(happened);
    this.become(round);
  }

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    this.mark = settleMark(next, this.mark);
    if (next.beach.filled > before.beach.filled) this.playSound(POINT_SOUND);
    if (next.phase === 'over' && before.phase !== 'over') {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.beach.filled);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show(elapsedMs = 0) {
    const { phase, beach, waveMs } = this.round;
    const best = `Best ${this.best}`;
    const picks = beach.picksLeft === 1 ? '1 pick' : `${beach.picksLeft} picks`;
    const note = {
      ready: '',
      playing: waveMs > 0 ? 'A wave comes in' : `Next wave in ${picks}`,
      paused: 'Paused\n\nTap or press Space to go on',
      over: `No jar and no free pocket\n${best}\n\nTap or press Space\nfor the start screen`,
    }[phase];
    const intro = `${HOW_TO_PLAY}\n\nTap or press Space to start\n${KEYS}\n${best}`;
    this.title.setText(phase === 'ready' ? document.title : '');
    this.intro.setText(phase === 'ready' ? intro : '');
    this.score.setText(phase === 'ready' ? '' : `Jars ${beach.filled}`);
    this.note.setText(note);
    this.pauseButton.setVisible(phase === 'playing');
    this.board.draw(this.round, this.mark, elapsedMs);
    if (import.meta.env.MODE !== 'production') this.publish();
  }

  private publish() {
    const { scrollX: x, scrollY: y } = this.cameras.main;
    const { width, height } = this.scale;
    const placeOf = (shape: GameObjects.Components.GetBounds) => {
      const bounds = shape.getBounds();
      return {
        left: (bounds.left - x) / width,
        right: (bounds.right - x) / width,
        top: (bounds.top - y) / height,
        bottom: (bounds.bottom - y) / height,
      };
    };
    const placed = <T extends { shape: GameObjects.Components.GetBounds }>(parts: T[]) =>
      parts.map(({ shape, ...part }) => ({ ...part, ...placeOf(shape) }));
    const texts = this.children
      .getAll()
      .filter((child) => child instanceof GameObjects.Text)
      .filter((text) => text.visible && text.text !== '')
      .map((text) => ({ text: text.text, ...placeOf(text) }));
    const { phase, waveMs, lost, beach } = this.round;
    const { filled, picksLeft } = beach;
    const { mark, things, jars, pockets } = this.board.parts();
    document.body.dataset.state = JSON.stringify({
      ...{ phase, waveMs, lost, filled, picksLeft, best: this.best, texts },
      marked: mark && { id: this.mark.thing.id, ...placeOf(mark) },
      ...{ things: placed(things), jars: placed(jars), pockets: placed(pockets) },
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
