import type { Game, Panel } from '../../logic/hens/game';
import type { Save } from '../../logic/hens/save';

export interface MenuActions {
  play(level: number): void;
  open(panel: Panel): void;
  back(): void;
  change(part: Partial<Save>): void;
  pressed(): void;
}

export interface Menu {
  element: HTMLElement;
  first: HTMLElement;
  show(game: Game, save: Save): void;
}

export function createButton(text: string, press: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', press);
  return button;
}

export function createTitle(level: 'h1' | 'h2', text: string): HTMLElement {
  const title = document.createElement(level);
  title.textContent = text;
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
  return { element, first, show() {} };
}
