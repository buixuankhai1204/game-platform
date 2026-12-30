import type { Game } from '../../logic/hens/game';
import type { Save } from '../../logic/hens/save';
import type { Clock } from '../hud';
import { createPauseCard, createResultCard } from './cards';
import { createCredits } from './credits';
import { ignoreDoublePresses } from './double-press';
import { createHome } from './home';
import { createHowTo } from './how-to';
import { createLevels } from './levels';
import './menu.css';
import type { MenuActions } from './parts';
import { createSettings } from './settings';

const CONTROLS = 'button, input, label';
const UNCHOSEN = "[type='radio']:not(:checked)";
const REACHED_BY_ARROWS = `:is(button, input):not(:disabled, ${UNCHOSEN})`;
const WORKING_BUTTON = "button:not([aria-disabled='true'])";
const NEAR_CONTROL_PX = 12;
const STEPS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };
const SIDEWAYS = ['ArrowLeft', 'ArrowRight'];

const within = (event: Event, selector: string) =>
  event.target instanceof Element && event.target.closest(selector) !== null;

function isNear({ clientX, clientY }: MouseEvent, control: Element, px = NEAR_CONTROL_PX) {
  const { left, right, top, bottom } = control.getBoundingClientRect();
  const across = clientX >= left - px && clientX <= right + px;
  return across && clientY >= top - px && clientY <= bottom + px;
}

export function createMenus(root: HTMLElement, actions: MenuActions) {
  const result = createResultCard(actions);
  const screens = {
    home: createHome(actions),
    paused: createPauseCard(actions),
    won: result,
    lost: result,
    playing: null,
    loading: null,
    loadFailed: null,
  };
  const panels = {
    levels: createLevels(actions),
    settings: createSettings(actions),
    howTo: createHowTo(actions),
    credits: createCredits(actions),
  };
  const cards = [screens.paused, result];
  for (const { element } of [screens.home, ...cards, ...Object.values(panels)]) {
    root.append(element);
  }

  let shown: (typeof screens)[Game['name']] = null;
  let opener: HTMLElement | null = null;
  const isCard = () => shown !== null && cards.includes(shown);
  const focused = () => {
    const element = document.activeElement;
    return element instanceof HTMLElement && root.contains(element) ? element : null;
  };
  const controls = () => [
    ...(shown?.element.querySelectorAll<HTMLElement>(REACHED_BY_ARROWS) ?? []),
  ];

  let landed: PointerEvent | null = null;
  let lifted: PointerEvent | null = null;
  const forgetFinger = () => (landed = lifted = null);
  window.addEventListener(
    'pointerdown',
    (event) => {
      forgetFinger();
      landed = event;
    },
    true,
  );
  window.addEventListener('pointerup', (event) => (lifted = event), true);

  const doublePresses = ignoreDoublePresses(actions.held);
  const pressedWhileHeld = (event: KeyboardEvent) =>
    event.repeat && (event.key === 'Enter' || event.key === ' ');
  root.addEventListener('keydown', (event) => {
    if (pressedWhileHeld(event)) event.preventDefault();
  });
  window.addEventListener('keydown', (event) => {
    if (!shown || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const at = focused();
    const step = STEPS[event.key];
    if (!at) {
      const enters = step || (event.key === 'Tab' && !event.shiftKey);
      if (!enters || event.repeat) return;
      shown.first.focus();
    } else {
      if (!step || (at instanceof HTMLInputElement && SIDEWAYS.includes(event.key))) return;
      const all = controls();
      all.at((all.indexOf(at) + step) % all.length)?.focus();
    }
    event.preventDefault();
  });
  root.addEventListener('mousedown', (event) => {
    if (!within(event, CONTROLS)) event.preventDefault();
  });
  root.addEventListener('pointerdown', (event) => {
    if (!isCard() || event.button !== 0 || within(event, CONTROLS)) return;
    if (!controls().some((control) => isNear(event, control))) actions.goOn(event.timeStamp / 1000);
  });
  const missesExactButton = (event: MouseEvent) => {
    const button = event.target instanceof Element && event.target.closest('[data-exact]');
    if (!button || event.detail === 0) return false;
    return [landed, lifted].every((finger) => finger && !isNear(finger, button, 0));
  };
  root.addEventListener(
    'click',
    (event) => {
      if (missesExactButton(event)) event.stopPropagation();
      else if (within(event, WORKING_BUTTON)) actions.pressed(event.timeStamp / 1000);
      forgetFinger();
    },
    true,
  );

  const turnTo = (next: typeof shown, isPanel: boolean) => {
    const left = focused();
    left?.blur();
    root.hidden = !next;
    if (shown) shown.element.hidden = true;
    shown?.leave?.();
    if (next) next.element.hidden = false;
    shown = next;
    root.classList.toggle('card', isCard());
    if (isPanel) next?.first.focus();
    else if (opener) opener.focus();
    else if (!isCard()) next?.first.focus();
    opener = isPanel ? left : null;
    doublePresses.menuChanged();
  };

  return {
    show(game: Game, save: Save, clock: Clock) {
      const next = game.panel ? panels[game.panel] : screens[game.name];
      if (next !== shown) turnTo(next, game.panel !== null);
      next?.show(game, save, clock);
    },
  };
}
