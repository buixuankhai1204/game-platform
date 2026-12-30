import './how-to.css';
import { createPanel, type Menu, type MenuActions } from './parts';

const hen = (x: number, y: number) => `
  <g transform="translate(${x} ${y})">
    <path d="M15 28v6h4M21 28v6h4" />
    <path class="tail" d="M10 20C2 18 0 10 2 4c4 1 6 4 7 8 0-4 2-7 5-8 2 5 1 10-1 14z" />
    <path class="comb" d="M23 6c-3-4 1-6 3-3 0-4 4-4 4-1 3-2 5 2 2 5zM32 14c3 1 3 5 0 5-2 0-2-4 0-5z" />
    <path class="straw" d="m32 9 6 3-6 2z" />
    <path class="feather" d="M8 17c4 2 9 1 11-3 2-6 4-9 8-9s6 4 6 8c0 9-6 17-16 17-8 0-12-7-9-13z" />
    <path class="wing" d="M11 19c4 2 8 1 12-2 0 6-3 9-7 9-3 0-5-3-5-7z" />
    <circle class="eye" cx="28.5" cy="10" r="0.8" />
  </g>`;

const key = (x: number, y: number, wide: number, sign: string) => `
  <g transform="translate(${x} ${y})">
    <rect class="side" y="3" width="${wide}" height="17" rx="4" />
    <rect class="key" width="${wide}" height="16" rx="4" />
    <path d="${sign}" />
  </g>`;

const hand = (x: number, y: number) => `
  <g transform="translate(${x} ${y})">
    <path d="M1 8a9 9 0 0 1 18 0" />
    <path class="hand" d="M6 27V8a4 4 0 0 1 8 0v11l8 2c3 1 4 3 4 6 0 6-2 10-4 14H11C8 36 3 32 1 28c-1-3 3-5 5-1z" />
  </g>`;

const FARMER = `
  <path class="hand" d="M7 14a5 5 0 0 0 10 0zM5 23l-3 9M19 23l3 9" />
  <path class="cloth" d="M6 20h12l1 25h-5l-2-12-2 12H5z" />
  <path class="straw" d="M7 11C7 1 17 1 17 11c4 0 6 2 6 3H1c0-1 2-3 6-3z" />`;

const badge = (x: number, kind: 'right' | 'wrong', sign: string) => `
  <circle class="${kind}" cx="${x}" cy="13" r="9" />
  <path class="mark" d="${sign}" />`;

const STEPS = [
  {
    picture: `
      ${key(19, 14, 17, 'm5 10 3.5-4 3.5 4')}
      ${key(0, 36, 17, 'm10 4.5-4 3.5 4 3.5')}
      ${key(19, 36, 17, 'm5 6 3.5 4 3.5-4')}
      ${key(38, 36, 17, 'm7 4.5 4 3.5-4 3.5')}
      ${hand(61, 16)}`,
    text: 'Walk with the arrow keys or WASD, or hold a finger or the mouse on the yard.',
  },
  {
    picture: `
      <ellipse class="grass" cx="44" cy="36" rx="44" ry="9" />
      <ellipse class="ring" cx="45" cy="36" rx="18" ry="5" />
      <g transform="translate(2 -3) scale(0.88)">${FARMER}</g>
      ${hen(27, 1)}
      ${key(3, 48, 54, 'M18 6v4h18V6')}
      ${hand(63, 24)}`,
    text: 'Pick a hen close to you: press Space, or tap or click her.',
  },
  {
    picture: `
      <ellipse class="grass" cx="44" cy="55" rx="44" ry="10" />
      ${hen(1, 22)}
      ${hen(48, 22)}
      ${badge(16, 'right', 'm11.5 13 3.5 3.5 6-7')}
      ${badge(64, 'wrong', 'm60 9 8 8m0-8-8 8')}`,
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
