import { LEVELS_A_PAGE, levelPage, rowStep } from '../../logic/hens/level-pages';
import { bestsOf, hensWithBests, type Save } from '../../logic/hens/save';
import { timeText } from '../../logic/hens/timing';
import './levels.css';
import { createButton, createPanel, ROW_STEPS, type Menu, type MenuActions } from './parts';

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
      button.hidden = button.disabled = !entry;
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
  const whose = document.createElement('p');
  whose.className = 'whose';
  first.before(whose, grid, turns);

  const draw = () => {
    if (!save) return;
    const shown = levelPage(save.level, bestsOf(save, save.hens), page);
    page = shown.page;
    const timed = hensWithBests(save);
    whose.hidden = timed === null;
    write(
      whose,
      timed === save.hens
        ? `Best times with ${timed} hens`
        : `No ${save.hens} times yet, see ${timed}`,
    );
    levels.forEach(({ show }, index) => show(shown.levels[index]));
    grid.style.setProperty('--tiles', String(shown.levels.length));
    grid.classList.toggle('paged', shown.pages > 1);
    turns.hidden = previous.disabled = next.disabled = shown.pages === 1;
    write(where, `Page ${shown.page} of ${shown.pages}`);
    previous.ariaDisabled = String(shown.page === 1);
    next.ariaDisabled = String(shown.page === shown.pages);
  };
  const turn = (by: number) => {
    page = (page ?? 1) + by;
    draw();
  };

  grid.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const by = ROW_STEPS[event.key];
    if (!by) return;
    const shown = levels.map(({ button }) => button).filter(({ hidden }) => !hidden);
    const at = shown.findIndex((button) => button === event.target);
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const to = rowStep(at, shown.length, columns, by);
    const past = by < 0 || turns.hidden ? first : previous;
    (to === null ? past : shown[to]!).focus();
    event.preventDefault();
  });

  return {
    element,
    first,
    show(_, latest) {
      if (latest === save) return;
      save = latest;
      draw();
    },
    leave() {
      page = save = undefined;
    },
  };
}
