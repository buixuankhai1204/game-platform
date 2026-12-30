import { timeText } from '../../logic/hens/timing';
import {
  createButton,
  createExactButton,
  createSection,
  createTitle,
  type Menu,
  type MenuActions,
} from './parts';

export function createPauseCard({ goOn, restart, open, home }: MenuActions): Menu {
  const first = createButton('Go on', goOn);
  const buttons = document.createElement('div');
  buttons.append(
    first,
    createExactButton('Start again', restart),
    createButton('Settings', () => open('settings')),
    createExactButton('Home', home),
  );
  const element = createSection('Paused', createTitle('h2', 'Paused'), buttons);
  element.id = 'pause-card';
  element.className = 'paper';
  return { element, first, show() {} };
}

export function createResultCard({ goOn, home }: MenuActions): Menu {
  const title = createTitle('h2', '');
  const time = document.createElement('p');
  const badge = document.createElement('strong');
  const words = document.createElement('div');
  words.ariaLive = 'polite';
  words.append(title, time, badge);
  const first = createButton('', goOn);
  const element = createSection('Result', words, first, createExactButton('Home', home));
  element.id = 'result-card';
  element.className = 'paper';
  return {
    element,
    first,
    show({ name, level }, _, { milliseconds, newBest }) {
      const took = timeText(milliseconds);
      const won = name === 'won';
      const texts = [
        [title, won ? `Level ${level} done!` : 'Same hen twice!'],
        [time, won ? took : `Level ${level} · ${took}`],
        [badge, won && newBest ? 'New best!' : ''],
        [first, won ? 'Next level' : 'Try again'],
      ] as const;
      for (const [part, text] of texts) if (part.textContent !== text) part.textContent = text;
    },
    leave() {
      title.textContent = time.textContent = badge.textContent = '';
    },
  };
}
