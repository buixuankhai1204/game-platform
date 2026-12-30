import type { Game, Panel } from '../../logic/hens/game';
import type { Save } from '../../logic/hens/save';
import type { Clock } from '../hud';
import titlePicture from './title.svg';

export interface MenuActions {
  play(level: number): void;
  open(panel: Panel): void;
  back(): void;
  home(time: number): void;
  goOn(time: number): void;
  restart(): void;
  change(part: Partial<Save>): void;
  pressed(time: number): void;
  held(event: PointerEvent, from: number): void;
}

export interface Menu {
  element: HTMLElement;
  first: HTMLElement;
  show(game: Game, save: Save, clock: Clock): void;
  leave?(): void;
}

export const ROW_STEPS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowDown: 1 };

export function createButton(text: string, press: (time: number) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', (event) => {
    button.focus();
    press(event.timeStamp / 1000);
  });
  return button;
}

export function createExactButton(text: string, press: (time: number) => void) {
  const button = createButton(text, press);
  button.dataset.exact = '';
  return button;
}

export function createTitle(level: 'h1' | 'h2', text: string): HTMLElement {
  const title = document.createElement(level);
  if (level === 'h2') title.textContent = text;
  else
    title.append(Object.assign(new Image(), { className: 'title', src: titlePicture, alt: text }));
  return title;
}

export function createSection(name: string, ...parts: HTMLElement[]): HTMLElement {
  const section = document.createElement('section');
  section.ariaLabel = name;
  section.hidden = true;
  section.append(...parts);
  return section;
}

export function createPanel(title: string, { back }: MenuActions): Menu {
  const first = createButton('Back', back);
  const element = createSection(title, createTitle('h2', title), first);
  element.className = 'panel paper';
  return { element, first, show() {} };
}
