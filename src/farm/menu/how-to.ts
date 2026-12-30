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

const fingertip = (x: number, y: number) => `
  <g transform="translate(${x} ${y})">
    <path d="M6 40V10a4 4 0 0 1 8 0v14l8 3c3 1 4 3 4 6v7" />
    <path d="M0 10a10 10 0 0 1 20 0" />
  </g>`;

const FARMER = `
  <path d="M2 10h18M6 10c0-9 10-9 10 0" />
  <path d="M7 10c0 8 8 8 8 0M11 16v14M4 26l7-6 7 6M6 42l5-12 5 12" />`;

const SPACE_BAR = `
  <rect x="2" y="50" width="48" height="14" rx="3" />
  <path d="M17 55v4h18v-4" />`;

const markedHen = (x: number, y: number) => `
  ${hen(x, y)}
  <path class="solid" transform="translate(${x} ${y})" d="M8 16c3 2 6 1 9-2 0 7-7 8-9 2z" />`;

const STEPS = [
  {
    picture: `
      ${key(19, 13, 'm23 22 3.5-4 3.5 4')}
      ${key(2, 30, 'm11 34-4 3.5 4 3.5')}
      ${key(19, 30, 'm23 36 3.5 4 3.5-4')}
      ${key(36, 30, 'm42 34 4 3.5-4 3.5')}
      ${fingertip(60, 18)}`,
    text: 'Walk with the arrow keys or WASD, or hold a finger or the mouse on the yard.',
  },
  {
    picture: `
      ${FARMER}
      <ellipse cx="42" cy="37" rx="17" ry="7" />
      ${hen(26, 5)}
      ${SPACE_BAR}
      ${fingertip(61, 24)}`,
    text: 'Pick a hen close to you: press Space, or tap or click her.',
  },
  {
    picture: `
      ${markedHen(0, 30)}
      ${markedHen(52, 30)}
      <path d="M38 48h10m-4-4 4 4-4 4" />
      <path d="m6 9 4-3v13m7-6 4 5 9-11" />
      <path d="M58 9c0-5 8-5 8 0 0 3-8 6-8 10h8m6-12 11 11m0-11L72 18" />`,
    text: 'Remember her: pick each hen once, and never the same hen twice.',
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
