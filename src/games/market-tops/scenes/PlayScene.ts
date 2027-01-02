import { Core, GameObjects, Input, Scale, Scene, Scenes, Sound, type Types } from 'phaser';
import {
  act,
  createRound,
  letGo,
  LONGEST_FRAME_MS,
  pause,
  press,
  resume,
  step,
  type Next,
  type Result,
  type Round,
} from '../../../logic/market-tops/round';
import { degreesStandingOut } from '../../../logic/market-tops/wood';
import { createView, HEIGHT, WIDTH, type View } from '../view';

const HOW_TO_PLAY =
  'Hold a finger or Space to cut the wood down to the ring, and let go for each dark knot';
const BEST_KEY = 'market-tops-best';
const FONT = { fontFamily: 'system-ui, sans-serif', color: '#fff8e7', align: 'center' };
const SALE_SOUND = { from: 660, to: 990, seconds: 0.12 };
const END_SOUND = { from: 220, to: 90, seconds: 0.4 };

export class PlayScene extends Scene {
  private best = 0;
  private actedThisFrame = false;
  private round!: Round;
  private holder: number | null = null;
  private view!: View;
  private title!: GameObjects.Text;
  private intro!: GameObjects.Text;
  private coins!: GameObjects.Text;
  private sold!: GameObjects.Text;
  private result!: GameObjects.Text;
  private pausedWords!: GameObjects.Text;
  private ending!: GameObjects.Text;
  private pauseButton!: GameObjects.Text;

  constructor() {
    super('Play');
  }

  create() {
    this.best = Math.max(this.best, readBest());
    this.actedThisFrame = false;
    this.holder = null;
    this.round = createRound(Math.random);
    this.view = createView(this);
    this.title = this.addText(300, 112);
    this.intro = this.addText(780, 44).setLineSpacing(16);
    this.coins = this.addText(75, 56);
    this.sold = this.addText(145, 40);
    this.result = this.addText(250, 56);
    this.pausedWords = this.addText(1120, 52).setLineSpacing(16);
    this.ending = this.addText(560, 48).setLineSpacing(16);
    this.pauseButton = this.add
      .text(WIDTH, 0, 'II', { ...FONT, fontSize: 60, fontStyle: 'bold', padding: { x: 60, y: 45 } })
      .setOrigin(1, 0)
      .setInteractive();
    this.listen();
    this.show();
  }

  update(_time: number, elapsedMs: number) {
    this.actedThisFrame = false;
    this.follow(step(this.round, Math.min(elapsedMs, LONGEST_FRAME_MS), Math.random));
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
    const pressChisel = oncePerFrame(() => this.follow(press(this.round, Math.random)));
    const isPressedOn = () => this.round.chisel === 'down';
    const touch = (pointer: Input.Pointer) => {
      if (!pointer.leftButtonDown()) return;
      if (this.round.phase !== 'playing') return actNow();
      if (isPressedOn()) return;
      pressChisel();
      if (isPressedOn()) this.holder = pointer.id;
    };
    const lift = (pointer: Input.Pointer) => {
      if (this.holder !== pointer.id || pointer.leftButtonDown()) return;
      this.holder = null;
      this.follow(letGo(this.round));
    };
    const pauseNow = () => this.follow(pause(this.round));
    const pauseByMark = oncePerFrame(pauseNow);
    const togglePause = oncePerFrame(() =>
      this.round.phase === 'paused' ? this.become(resume(this.round)) : pauseNow(),
    );
    const oncePerPress = (then: () => void) => (event: KeyboardEvent) => {
      if (!event.repeat) then();
    };
    const { KEY_DOWN } = Input.Keyboard.Events;
    this.input.keyboard?.addCapture('SPACE');
    this.input.keyboard?.on(`${KEY_DOWN}SPACE`, oncePerPress(actNow));
    this.input.keyboard?.on(`${KEY_DOWN}P`, oncePerPress(togglePause));
    this.input.on(Input.Events.POINTER_DOWN, touch);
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

  private follow({ round, happened }: Next) {
    if (happened.includes('sold')) this.playSound(SALE_SOUND);
    this.become(round);
  }

  private become(next: Round) {
    const before = this.round;
    this.round = next;
    if (next.phase === 'over' && before.phase !== 'over') {
      this.playSound(END_SOUND);
      this.best = Math.max(this.best, next.coins);
      writeBest(this.best);
    }
    if (next.phase === 'ready' && before.phase === 'over') this.scene.restart();
    this.show();
  }

  private show() {
    const { phase, coins, sold, result } = this.round;
    const best = `Best: ${counted(this.best, 'coin')}`;
    const isReady = phase === 'ready';
    const wordsIn = (wanted: Round['phase'], words: string) => (phase === wanted ? words : '');
    this.title.setText(wordsIn('ready', document.title));
    this.intro.setText(
      wordsIn(
        'ready',
        `${HOW_TO_PLAY}\n\nTap or press Space to start\nTap II or press P to pause\n${best}`,
      ),
    );
    this.coins.setText(isReady ? '' : counted(coins, 'coin'));
    this.sold.setText(isReady ? '' : `${counted(sold, 'top')} sold`);
    this.result.setText(result ? wordsFor(result) : '');
    this.pausedWords.setText(wordsIn('paused', 'Paused\nTap or press Space to go on'));
    this.ending.setText(
      wordsIn('over', `Three tops spoilt\n${best}\n\nTap or press Space\nfor the start screen`),
    );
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
      standingOut: degreesStandingOut(this.round.piece),
      drawn: this.view.drawn(),
      texts,
    });
  }

  private playSound({ from, to, seconds }: typeof SALE_SOUND) {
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

const counted = (count: number, what: string) => `${count} ${what}${count === 1 ? '' : 's'}`;

function wordsFor(result: Result): string {
  if (result.kind === 'split') return 'Split on a knot';
  if (result.kind === 'thin') return 'Cut too thin';
  const praise = { 1: 'Sold', 2: 'Round', 3: 'Very round' }[result.coins];
  return `${praise}: ${counted(result.coins, 'coin')}`;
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
