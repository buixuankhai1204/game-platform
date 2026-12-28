import { levelReached, type Game } from '../logic/hens/game';
import { timeText } from '../logic/hens/timing';

export interface Clock {
  milliseconds: number;
  best: number | undefined;
  newBest: boolean;
}

function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function panelLines(game: Game, untouched: boolean, clock: Clock): string[] | null {
  if (game.name === 'paused') return null;
  if (game.name === 'won') {
    const time = timeText(clock.milliseconds);
    return [
      `Level ${game.level} done!`,
      `Tap or space for level ${levelReached(game)}`,
      clock.newBest ? `${time} · New best!` : time,
    ];
  }
  if (game.name === 'lost') return ['Same hen twice!', 'Tap or space to try again'];
  if (game.level === 1 && untouched) {
    return ['Pick every hen once', 'Arrows + space, or hold + tap'];
  }
  return null;
}

function onPress(button: HTMLButtonElement, act: () => void) {
  button.addEventListener('click', () => {
    button.blur();
    act();
  });
}

export function createHud(
  root: HTMLElement,
  loading: HTMLElement,
  failed: HTMLElement,
  buttons: { pause(): void; restart(): void },
) {
  const paused = root.querySelector<HTMLElement>('#paused')!;
  onPress(root.querySelector('#pause')!, buttons.pause);
  onPress(root.querySelector('#restart')!, buttons.restart);
  const [count, time, best] = root.querySelectorAll('#count, #clock span');
  const panel = root.querySelector<HTMLElement>('#panel')!;
  const [title, extra, next] = panel.children;
  const meter = loading.querySelector('progress')!;
  return {
    progress(share: number) {
      meter.value = share;
    },
    show(game: Game, untouched: boolean, clock: Clock) {
      loading.hidden = game.name !== 'loading';
      failed.hidden = game.name !== 'loadFailed';
      root.hidden = !loading.hidden || !failed.hidden;
      write(count!, `Level ${game.level} · Picked ${game.round.picked.length}/${game.round.hens}`);
      write(time!, timeText(clock.milliseconds));
      write(best!, clock.best === undefined ? '' : `Best ${timeText(clock.best)}`);
      const lines = panelLines(game, untouched, clock);
      panel.classList.toggle('timed', lines?.length === 3);
      panel.hidden = !lines;
      paused.hidden = game.name !== 'paused';
      write(title!, lines?.[0] ?? '');
      write(next!, lines?.[1] ?? '');
      write(extra!, lines?.[2] ?? '');
    },
  };
}
