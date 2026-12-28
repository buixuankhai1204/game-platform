import { levelReached, type Game } from '../logic/hens/game';

function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function panelLines(game: Game, untouched: boolean): [string, string] | null {
  if (game.name === 'won')
    return [`Level ${game.level} done!`, `Tap or space for level ${levelReached(game)}`];
  if (game.name === 'lost') return ['Same hen twice!', 'Tap or space to try again'];
  if (game.level === 1 && untouched) {
    return ['Pick every hen once', 'Arrows + space, or hold + tap'];
  }
  return null;
}

export function createHud(root: HTMLElement) {
  const bar = root.querySelector('#bar')!;
  const panel = root.querySelector<HTMLElement>('#panel')!;
  const [first, second] = panel.children;
  root.hidden = false;
  return {
    show(game: Game, untouched: boolean) {
      write(bar, `Level ${game.level} · Picked ${game.round.picked.length}/${game.round.hens}`);
      const lines = panelLines(game, untouched);
      panel.hidden = !lines;
      write(first!, lines?.[0] ?? '');
      write(second!, lines?.[1] ?? '');
    },
  };
}
