import type { Game } from '../logic/hens/game';

function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function panelLines(game: Game, untouched: boolean): [string, string] | null {
  if (game.name === 'won') return [`Level ${game.level} done!`, 'Tap or space to play again'];
  if (game.name === 'lost') return ['Same hen twice!', 'Tap or space to try again'];
  if (game.level === 1 && untouched) {
    return ['Pick every hen once', 'Arrows + space, or hold + tap'];
  }
  return null;
}

const PANEL_SPOTS = ['', 'low', 'middle'];
const RINGED_HEN_PX = 20;

type Pixel = { x: number; y: number };

function covers(panel: Element, hens: readonly Pixel[]) {
  const { left, right, top, bottom } = panel.getBoundingClientRect();
  return hens.some(
    ({ x, y }) =>
      x > left - RINGED_HEN_PX &&
      x < right + RINGED_HEN_PX &&
      y > top - RINGED_HEN_PX &&
      y < bottom + RINGED_HEN_PX,
  );
}

function clearOf(panel: HTMLElement, hens: readonly Pixel[]) {
  for (const spot of PANEL_SPOTS) {
    panel.className = spot;
    if (!covers(panel, hens)) return;
  }
}

export function createHud(root: HTMLElement) {
  const bar = root.querySelector('#bar')!;
  const panel = root.querySelector<HTMLElement>('#panel')!;
  const [first, second] = panel.children;
  root.hidden = false;
  return {
    show(game: Game, untouched: boolean, ringed: readonly Pixel[]) {
      write(bar, `Level ${game.level} · Picked ${game.round.picked.length}/${game.round.hens}`);
      const lines = panelLines(game, untouched);
      panel.hidden = !lines;
      write(first!, lines?.[0] ?? '');
      write(second!, lines?.[1] ?? '');
      clearOf(panel, ringed);
    },
  };
}
