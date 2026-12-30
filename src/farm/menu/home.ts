import { rowStep } from '../../logic/hens/level-pages';
import {
  createButton,
  createSection,
  createTitle,
  ROW_STEPS,
  type Menu,
  type MenuActions,
} from './parts';

const COLUMNS = 2;

export function createHome({ play, open }: MenuActions): Menu {
  let level = 1;
  const first = createButton('', () => play(level));
  const buttons = document.createElement('div');
  const panels = [
    createButton('Levels', () => open('levels')),
    createButton('Settings', () => open('settings')),
    createButton('How to play', () => open('howTo')),
    createButton('Credits', () => open('credits')),
  ];
  buttons.append(first, ...panels);
  buttons.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const by = ROW_STEPS[event.key];
    const at = panels.findIndex((button) => button === event.target);
    if (!by || at < 0) return;
    const to = rowStep(at, panels.length, COLUMNS, by);
    (to === null ? first : panels[to]!).focus();
    event.preventDefault();
  });
  const element = createSection('Home', createTitle('h1', 'Same Hen Twice'), buttons);
  element.id = 'home';
  return {
    element,
    first,
    show(game) {
      level = game.level;
      const text = `Play level ${level}`;
      if (first.textContent !== text) first.textContent = text;
    },
  };
}
