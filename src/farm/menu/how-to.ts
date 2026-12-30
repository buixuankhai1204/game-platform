import './how-to.css';
import { createPanel, type Menu, type MenuActions } from './parts';

const hen = (x: number, y: number) => `
  <g transform="translate(${x} ${y})">
    <path d="M2 11c4 3 9 3 13-1 1-6 4-9 8-9 4 0 6 3 6 6l5 2-5 2c1 9-4 15-12 15C8 26 2 20 2 11z" />
    <path d="M14 26v6h4M21 25v7h4" />
    <circle class="solid" cx="24" cy="7" r="1" />
  </g>`;

const key = (x: number, y: number, arrow: string) => `
  <rect x="${x}" y="${y}" width="15" height="15" rx="3" />
  <path d="${arrow}" />`;

const STEPS = [
  {
    picture: `
      ${key(19, 13, 'm23 22 3.5-4 3.5 4')}
      ${key(2, 30, 'm11 34-4 3.5 4 3.5')}
      ${key(19, 30, 'm23 36 3.5 4 3.5-4')}
      ${key(36, 30, 'm42 34 4 3.5-4 3.5')}
      <path d="M66 58V28a4 4 0 0 1 8 0v14l8 3c3 1 4 3 4 6v7" />
      <path d="M60 28a10 10 0 0 1 20 0" />`,
    text: 'Walk with the arrow keys or WASD, or hold a finger on the yard.',
  },
  {
    picture: `
      <ellipse cx="44" cy="50" rx="34" ry="10" />
      ${hen(27, 17)}`,
    text: 'Pick a hen close to you: press Space, or tap her.',
  },
  {
    picture: `
      ${hen(4, 28)}
      ${hen(50, 28)}
      <path d="m13 13 5 5 9-11M60 7l11 11m0-11L60 18" />`,
    text: 'Remember her: pick every hen once, and never the same hen twice.',
  },
];

export function createHowTo(actions: MenuActions): Menu {
  const menu = createPanel('How to play', actions);
  menu.element.id = 'how-to';
  const steps = document.createElement('ol');
  steps.innerHTML = STEPS.map(
    ({ picture, text }) =>
      `<li><svg viewBox="0 0 88 66" aria-hidden="true">${picture}</svg><span>${text}</span></li>`,
  ).join('');
  menu.first.before(steps);
  return menu;
}
