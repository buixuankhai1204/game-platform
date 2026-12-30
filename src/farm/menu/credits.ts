import './credits.css';
import { createPanel, type Menu, type MenuActions } from './parts';

export const CREDITS = [
  { work: 'Sky', author: 'Sergej Majboroda', license: 'CC0-1.0' },
  { work: 'Grass', author: 'Charlotte Baglioni', license: 'CC0-1.0' },
  { work: 'Wood', author: 'Dimitrios Savva and Rico Cilliers', license: 'CC0-1.0' },
  { work: '3D engine', author: 'three.js authors', license: 'MIT' },
];

export function createCredits(actions: MenuActions): Menu {
  const menu = createPanel('Credits', actions);
  menu.element.id = 'credits';
  const list = document.createElement('ul');
  const lines = CREDITS.map(({ work, author, license }) => {
    const about = document.createElement('small');
    about.textContent = `${work} · ${license}`;
    return [author, about];
  });
  list.append(
    ...[...lines, ['Everything else was made for this game.']].map((parts) => {
      const item = document.createElement('li');
      item.append(...parts);
      return item;
    }),
  );
  menu.first.before(list);
  return menu;
}
