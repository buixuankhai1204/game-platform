import { LEVELS_A_PAGE, levelPage } from '../../logic/hens/level-pages';
import type { Save } from '../../logic/hens/save';
import { timeText } from '../../logic/hens/timing';
import './levels.css';
import { createButton, createPanel, type Menu, type MenuActions } from './parts';

function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function createLevel(play: (level: number) => void) {
  let level = 0;
  const button = createButton('', () => play(level));
  button.className = 'level';
  const number = document.createElement('span');
  const time = document.createElement('span');
  time.className = 'best';
  button.append(number, time);
  return {
    button,
    show(entry: { level: number; best: number | undefined } | undefined) {
      button.hidden = !entry;
      if (!entry) return;
      level = entry.level;
      const best = entry.best === undefined ? '' : timeText(entry.best);
      write(number, String(level));
      write(time, best);
      button.ariaLabel = best ? `Level ${level}, best ${best}` : `Level ${level}`;
    },
  };
}

function createTurn(text: string, name: string, turn: () => void) {
  const button = createButton(text, turn);
  button.ariaLabel = name;
  return button;
}

export function createLevels(actions: MenuActions): Menu {
  const { element, first } = createPanel('Levels', actions);
  element.id = 'levels';
  let page: number | undefined;
  let save: Save | undefined;

  const levels = Array.from({ length: LEVELS_A_PAGE }, () => createLevel(actions.play));
  const grid = document.createElement('div');
  grid.className = 'grid';
  grid.append(...levels.map(({ button }) => button));
  const previous = createTurn('‹', 'Previous page', () => turn(-1));
  const next = createTurn('›', 'Next page', () => turn(1));
  const where = document.createElement('span');
  const turns = document.createElement('div');
  turns.className = 'pages';
  turns.append(previous, where, next);
  first.before(grid, turns);

  const draw = () => {
    if (!save) return;
    const shown = levelPage(save.level, save.bests, page);
    page = shown.page;
    levels.forEach(({ show }, index) => show(shown.levels[index]));
    grid.classList.toggle('paged', shown.pages > 1);
    turns.hidden = shown.pages === 1;
    write(where, `Page ${shown.page} of ${shown.pages}`);
    previous.ariaDisabled = String(shown.page === 1);
    next.ariaDisabled = String(shown.page === shown.pages);
  };
  const turn = (by: number) => {
    page = (page ?? 1) + by;
    draw();
  };

  return {
    element,
    first,
    show(_, latest) {
      const opening = element.hidden;
      if (!opening && latest === save) return;
      if (opening) page = undefined;
      save = latest;
      draw();
    },
  };
}
