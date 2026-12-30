import type { Game } from '../../logic/hens/game';
import type { Save } from '../../logic/hens/save';
import { createCredits } from './credits';
import { createHome } from './home';
import { createHowTo } from './how-to';
import { createLevels } from './levels';
import './menu.css';
import type { MenuActions } from './parts';
import { createSettings } from './settings';

const CONTROLS = 'button, input, label';

const within = (event: Event, selector: string) =>
  event.target instanceof Element && event.target.closest(selector) !== null;

export function createMenus(root: HTMLElement, actions: MenuActions) {
  const menus = {
    home: createHome(actions),
    levels: createLevels(actions),
    settings: createSettings(actions),
    howTo: createHowTo(actions),
    credits: createCredits(actions),
  };
  root.append(...Object.values(menus).map(({ element }) => element));

  const pressedWhileHeld = (event: KeyboardEvent) =>
    event.repeat && (event.key === 'Enter' || event.key === ' ');
  root.addEventListener('keydown', (event) => {
    if (pressedWhileHeld(event)) event.preventDefault();
  });
  root.addEventListener('mousedown', (event) => {
    if (!within(event, CONTROLS)) event.preventDefault();
  });
  root.addEventListener(
    'click',
    (event) => {
      if (within(event, 'button')) actions.pressed();
    },
    true,
  );

  let shown: keyof typeof menus | null = null;
  let opener: HTMLElement | null = null;
  const focused = () => {
    const element = document.activeElement;
    return element instanceof HTMLElement && root.contains(element) ? element : null;
  };

  return {
    show(game: Game, save: Save) {
      const next = game.panel ?? (game.name === 'home' ? 'home' : null);
      if (next) menus[next].show(game, save);
      if (next === shown) return;
      const left = focused();
      left?.blur();
      root.hidden = !next;
      if (shown) menus[shown].element.hidden = true;
      if (next) {
        menus[next].element.hidden = false;
        (game.panel ? menus[next].first : (opener ?? menus[next].first)).focus();
      }
      opener = game.panel ? left : null;
      shown = next;
    },
  };
}
