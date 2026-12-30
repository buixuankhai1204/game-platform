import type { Save } from '../../logic/hens/save';
import { createButton, createPanel, type Menu, type MenuActions } from './parts';
import './settings.css';

type Change = MenuActions['change'];

const LOUDEST = 10;

const TEMPERS = [
  { temper: 'calm', name: 'Calm', means: 'Short, straight walks' },
  { temper: 'lively', name: 'Lively', means: 'Long walks with turns' },
  { temper: 'wild', name: 'Wild', means: 'Far walks with sharp turns' },
] as const satisfies readonly { temper: Save['hens']; name: string; means: string }[];

const FROM_THE_NEXT_ROUND = ' from the next round';

function createText(tag: 'span' | 'legend', text: string): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function createVolume(part: 'music' | 'effects', name: string, change: Change) {
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.max = String(LOUDEST);
  slider.ariaLabel = name;
  slider.addEventListener('input', () => change({ [part]: slider.valueAsNumber }));
  const number = createText('span', '');
  number.className = 'number';
  const element = document.createElement('label');
  element.append(createText('span', name), slider, number);
  return {
    element,
    show(save: Save) {
      const volume = String(save[part]);
      slider.value = volume;
      slider.style.setProperty('--filled', `${(save[part] / LOUDEST) * 100}%`);
      number.textContent = volume;
    },
  };
}

function createSoundSwitch(change: Change) {
  let on = true;
  const element = createButton('', () => change({ sound: !on }));
  element.role = 'switch';
  element.ariaLabel = 'All sound';
  const answer = createText('span', '');
  element.append(createText('span', 'All sound'), answer);
  return {
    element,
    show({ sound }: Save) {
      on = sound;
      element.ariaChecked = String(on);
      answer.textContent = on ? 'On' : 'Off';
    },
  };
}

function createHensChoice(change: Change) {
  const element = document.createElement('fieldset');
  const note = createText('span', FROM_THE_NEXT_ROUND);
  const legend = createText('legend', 'Hens');
  legend.append(note);
  const choices = TEMPERS.map(({ temper, name, means }) => {
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'hens';
    radio.ariaLabel = name;
    radio.addEventListener('change', () => change({ hens: temper }));
    const meaning = createText('span', means);
    meaning.id = `${temper}-means`;
    meaning.className = 'meaning';
    radio.setAttribute('aria-describedby', meaning.id);
    const label = document.createElement('label');
    label.append(radio, createText('span', name), meaning);
    return { temper, radio, label };
  });
  element.append(legend, ...choices.map(({ label }) => label));
  return {
    element,
    show({ hens }: Save, inRound: boolean) {
      for (const { temper, radio } of choices) radio.checked = temper === hens;
      note.hidden = !inRound;
    },
  };
}

export function createSettings(actions: MenuActions): Menu {
  const { element, first } = createPanel('Settings', actions);
  element.id = 'settings';
  const music = createVolume('music', 'Music', actions.change);
  const effects = createVolume('effects', 'Sounds', actions.change);
  const sound = createSoundSwitch(actions.change);
  const hens = createHensChoice(actions.change);
  const loudness = document.createElement('div');
  loudness.className = 'loudness';
  loudness.append(music.element, effects.element, sound.element);
  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(loudness, hens.element);
  first.before(controls);

  let shown: Save | undefined;
  return {
    element,
    first,
    show(game, save) {
      if (save === shown) return;
      shown = save;
      music.show(save);
      effects.show(save);
      sound.show(save);
      hens.show(save, game.name === 'paused');
    },
    leave() {
      shown = undefined;
    },
  };
}
