import type { Game } from '../logic/hens/game';
import { isDoublePress, type Press } from '../logic/hens/presses';
import { timeText } from '../logic/hens/timing';

export interface Clock {
  milliseconds: number;
  best: number | undefined;
  newBest: boolean;
}

function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

const NEAR_TAP_PX = 8;
const STILL_TAP_PX = 6;

const byFinger = (event: PointerEvent) =>
  event.pointerType === 'touch' || event.pointerType === 'pen';

function onPress(button: HTMLButtonElement, act: (press: Press) => void) {
  let began: PointerEvent | undefined;
  const press = ({ clientX, clientY, detail, type, timeStamp }: MouseEvent) => {
    const byKey = type === 'click' && detail === 0;
    button.blur();
    act({ at: byKey ? null : { x: clientX, y: clientY }, time: timeStamp / 1000 });
  };
  button.addEventListener('mousedown', (event) => {
    event.preventDefault();
    button.blur();
  });
  button.addEventListener('pointerdown', (event) => (began = event));
  button.addEventListener('pointerup', (event) => {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    const across = event.clientX >= left - NEAR_TAP_PX && event.clientX <= right + NEAR_TAP_PX;
    const down = event.clientY >= top - NEAR_TAP_PX && event.clientY <= bottom + NEAR_TAP_PX;
    const still =
      began?.pointerId === event.pointerId &&
      Math.hypot(event.clientX - began.clientX, event.clientY - began.clientY) <= STILL_TAP_PX;
    if (byFinger(event) && ((across && down) || still)) press(event);
  });
  button.addEventListener('click', (event) => {
    if (!byFinger(event as PointerEvent)) press(event);
  });
}

export function createHud(
  root: HTMLElement,
  loading: HTMLElement,
  failed: HTMLElement,
  buttons: { pause(time: number): void; sound(): void },
) {
  const pause = root.querySelector<HTMLButtonElement>('#pause')!;
  let lastPause: Press | null = null;
  let meant: string | null = null;
  pause.addEventListener('pointerdown', () => (meant = pause.ariaLabel));
  onPress(pause, (press) => {
    if (press.at && meant !== pause.ariaLabel) return;
    if (lastPause && isDoublePress(lastPause, press)) return;
    lastPause = press;
    buttons.pause(press.time);
  });
  const sound = root.querySelector<HTMLButtonElement>('#sound')!;
  onPress(sound, () => buttons.sound());
  const [count, time, best] = root.querySelectorAll('#count, #clock span');
  const hint = root.querySelector<HTMLElement>('#hint')!;
  const meter = loading.querySelector('progress')!;
  let wasPlaying = false;
  return {
    progress(share: number) {
      meter.value = share;
    },
    show(game: Game, untouched: boolean, clock: Clock, soundOn: boolean) {
      if (sound.ariaPressed !== String(soundOn)) sound.ariaPressed = String(soundOn);
      loading.hidden = game.name !== 'loading';
      failed.hidden = game.name !== 'loadFailed';
      const covered = game.name === 'home' || game.panel !== null;
      root.hidden = !loading.hidden || !failed.hidden || covered;
      write(count!, `Level ${game.level} · Picked ${game.round.picked.length}/${game.round.hens}`);
      write(time!, timeText(clock.milliseconds));
      write(best!, clock.best === undefined ? '' : `Best ${timeText(clock.best)}`);
      const isPlaying = game.name === 'playing';
      if (isPlaying && !wasPlaying) for (const button of [sound, pause]) button.blur();
      wasPlaying = isPlaying;
      const isPaused = game.name === 'paused';
      const does = isPaused ? 'Go on with the round' : 'Pause';
      if (pause.ariaLabel !== does) pause.ariaLabel = does;
      pause.classList.toggle('goes-on', isPaused);
      const isOver = game.name === 'won' || game.name === 'lost';
      pause.style.visibility = isOver ? 'hidden' : '';
      hint.hidden = !(isPlaying && game.level === 1 && untouched);
    },
  };
}
