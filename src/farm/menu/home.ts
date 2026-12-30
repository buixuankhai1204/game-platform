import { createButton, createSection, createTitle, type Menu, type MenuActions } from './parts';

export function createHome({ play, open }: MenuActions): Menu {
  let level = 1;
  const first = createButton('', () => play(level));
  const buttons = document.createElement('div');
  buttons.append(
    first,
    createButton('Levels', () => open('levels')),
    createButton('Settings', () => open('settings')),
    createButton('How to play', () => open('howTo')),
    createButton('Credits', () => open('credits')),
  );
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
