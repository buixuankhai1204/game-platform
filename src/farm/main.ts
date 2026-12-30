import { lightOf } from '../logic/hens/daylight';
import {
  FARMER_START,
  frighten,
  isFrightened,
  shortenWalks,
  startingFlock,
  stepFlock,
  type Hen,
} from '../logic/hens/flock';
import {
  advance,
  escapeMeans,
  levelReached,
  soundAfter,
  startLoading,
  takesPress,
  type GameEvent,
} from '../logic/hens/game';
import { marks, ringedHen, touchedHen } from '../logic/hens/picking';
import { HEN_LENGTH, YARD } from '../logic/hens/rules';
import { startQuality, watchFrame } from '../logic/hens/quality';
import { bestsOf, changeSave, keepWin, readSave, type Save } from '../logic/hens/save';
import { steps, turned, walk, walkTowards, type Spot } from '../logic/hens/steering';
import {
  askedSurprise,
  startSurprises,
  stepSurprises,
  whereabouts,
  type Surprise,
} from '../logic/hens/surprises';
import { keepBest, NEW_TIMER, runTimer, startTimer } from '../logic/hens/timing';
import { windStrength } from '../logic/hens/wind';
import { fromKeys } from '../logic/movement';
import { createHud } from './hud';
import { createInput, type Input } from './input';
import { createMenus } from './menu/menus';
import { createSounds } from './sound';
import { createView, HEN_MIDDLE_HEIGHT, type View } from './view';

function report(state: () => object) {
  if (import.meta.env.MODE !== 'production') document.body.dataset.state = JSON.stringify(state());
}

function move(farmer: Spot, hens: Hen[], input: Input, view: View, seconds: number): Spot {
  const keys = fromKeys(input.keys());
  if (keys.x !== 0 || keys.y !== 0) return walk(farmer, turned(keys, view.side()), seconds, hens);
  const finger = input.finger();
  const target = finger && view.toGround(finger);
  return target ? walkTowards(farmer, target, seconds, hens) : farmer;
}

function moving(input: Input): boolean {
  const { x, y } = fromKeys(input.keys());
  return x !== 0 || y !== 0 || input.finger() !== null;
}

const onGround = ({ x, z }: Spot) => ({ x, y: z });

function asSeen(view: View, hen: Hen) {
  const pixel = view.toScreen({ x: hen.x, y: HEN_MIDDLE_HEIGHT, z: hen.z });
  return { id: hen.id, place: onGround(hen), pixel };
}

function surpriseSeen(view: View, surprise: Surprise | null) {
  if (!surprise) return null;
  const places = Object.entries(whereabouts(surprise)).map(([actor, place]) => [
    actor,
    { ...place, screen: view.toScreen(place) },
  ]);
  return { kind: surprise.kind, seconds: surprise.seconds, ...Object.fromEntries(places) };
}

function measure(view: View, container: HTMLElement, farmer: Spot, hens: Hen[]) {
  const x = YARD.width / 2;
  const z = YARD.length / 2;
  const half = HEN_LENGTH / 2;
  const [from, to] =
    view.side() === 'short'
      ? [
          { x: -half, y: 0, z: -z },
          { x: half, y: 0, z: -z },
        ]
      : [
          { x: -x, y: 0, z: -half },
          { x: -x, y: 0, z: half },
        ];
  const a = view.toScreen(from);
  const b = view.toScreen(to);
  return {
    side: view.side(),
    shadows: view.shadows(),
    feathers: view.feathers(),
    width: container.clientWidth,
    height: container.clientHeight,
    corners: [
      { x: -x, y: 0, z: -z },
      { x, y: 0, z: -z },
      { x, y: 0, z },
      { x: -x, y: 0, z },
    ].map((corner) => view.toScreen(corner)),
    farHenLength: Math.hypot(b.x - a.x, b.y - a.y),
    farmer: { ...farmer, screen: view.toScreen({ ...farmer, y: 0 }) },
    hens: hens.map((hen) => ({
      ...hen,
      screen: asSeen(view, hen).pixel,
      lift: view.lift(hen.id),
    })),
  };
}

const storage = () => localStorage;

const NAMES = {
  loading: 'Loading',
  loadFailed: 'LoadFailed',
  home: 'Home',
  playing: 'Playing',
  paused: 'Paused',
  won: 'Won',
  lost: 'Lost',
};

const element = (id: string) => document.getElementById(id)!;

function open(container: HTMLElement) {
  const options = new URLSearchParams(location.search);
  const asked = askedSurprise(options.get('surprise'));
  let quality = startQuality(options.get('quality'));
  const view = createView(container, quality.picture);
  const loading = element('loading');
  if (!view) {
    loading.hidden = true;
    element('message').hidden = false;
    report(() => ({ name: 'Unsupported' }));
    return;
  }
  const hud = createHud(element('hud'), loading, element('failed'), {
    pause: (time) => pauseOrGoOn(time),
    sound: () => toggleSound(),
  });
  let save = readSave(storage);
  const sounds = createSounds();
  const hearSave = () => {
    sounds.setVolumes(save);
    sounds.setMuted(!save.sound);
  };
  hearSave();
  const adopt = (next: Save) => {
    save = next;
    hearSave();
  };
  const keep = (part: Partial<Save>) => adopt(changeSave(storage, save, part));
  const change = (part: Partial<Save>) => {
    keep(part);
    if (game.name === 'home' && save.hens !== hensAre) {
      hensAre = save.hens;
      hens = shortenWalks(hens, Math.random);
    }
    show();
  };
  for (const type of ['keydown', 'pointerup']) {
    window.addEventListener(type, () => sounds.unlock(), true);
  }
  const toggleSound = () => {
    change({ sound: !save.sound });
    sounds.unlock();
  };
  const choose = (event: GameEvent) => {
    dispatch(event);
    show();
  };
  const goHome = (time: number) => {
    keep({});
    choose({ type: 'home', level: save.level, time });
  };
  const menus = createMenus(element('menu'), {
    play: (level) => choose({ type: 'play', level }),
    open: (panel) => choose({ type: 'open', panel }),
    back: () => choose({ type: 'back' }),
    home: goHome,
    goOn: (time) => choose({ type: 'press', time }),
    restart: () => choose({ type: 'restart' }),
    change(part) {
      change(part);
      if (part.sound) sounds.play('press');
    },
    pressed(time) {
      if (takesPress(game, time)) sounds.play('press');
    },
    held(event, from) {
      if (game.name === 'playing') input.hold(event, from);
    },
  });
  let game = startLoading(save.level);
  let timer = NEW_TIMER;
  let newBest = false;
  let hensAre = save.hens;
  let farmer = FARMER_START;
  let hens = startingFlock(game.round.hens, Math.random);
  const surprisesAt = (level: number) => startSurprises({ level, asked, random: Math.random });
  let surprises = surprisesAt(game.level);
  view.light(lightOf(game.level));
  let windSeconds = 0;
  const wind = () => ({
    seconds: windSeconds,
    gust: surprises.going?.kind === 'gust' ? surprises.going.seconds : null,
  });
  let last: number | undefined;

  const dispatch = (event: GameEvent) => {
    const next = advance(game, event);
    if (event.type === 'pick' && next.round.picked.length > game.round.picked.length) {
      view.hop(event.hen);
    }
    const heard = soundAfter(game, event, next);
    if (heard) sounds.play(heard);
    if (event.type === 'pick' && next.round !== game.round) timer = startTimer(timer);
    if (event.type !== 'pick' && next.round !== game.round) {
      farmer = FARMER_START;
      hensAre = save.hens;
      hens = startingFlock(next.round.hens, Math.random);
      surprises = surprisesAt(next.level);
      view.light(lightOf(next.level));
      sounds.setSky(lightOf(next.level).sky);
      view.reset();
      input.letGo();
      timer = NEW_TIMER;
      newBest = false;
    }
    if (next.name === 'won' && game.name !== 'won') {
      const bests = bestsOf(readSave(storage, save), hensAre);
      const kept = keepBest(bests, next.level, timer.milliseconds);
      newBest = kept.isNew;
      adopt(keepWin(storage, save, levelReached(next), kept.bests, hensAre));
    }
    if (event.type === 'restart' && next !== game) keep({});
    if (next.name === 'loading' && game.name === 'loadFailed') load();
    const comesFromHome = next.name === 'playing' && game.name === 'home';
    const pauses = (next.name === 'paused') !== (game.name === 'paused');
    if (comesFromHome || pauses) input.forget();
    if (event.type === 'loaded') sounds.setSky(lightOf(next.level).sky);
    if (pauses) sounds.setPaused(next.name === 'paused');
    if (pauses && next.name === 'paused') sounds.stop();
    game = next;
  };
  const load = () =>
    view.load(hud.progress).then(
      () => {
        view.draw(farmer, hens, { white: null, red: null, yellow: [] }, null, wind());
        view.waitUntilDrawn();
        last = undefined;
        dispatch({ type: 'loaded' });
      },
      (error) => {
        console.warn(error);
        dispatch({ type: 'loadFailed' });
      },
    );
  const seen = () => hens.map((hen) => asSeen(view, hen));
  const pauseOrGoOn = (time: number) =>
    dispatch(game.name === 'paused' ? { type: 'press', time } : { type: 'pause' });
  const input = createInput(container, {
    pause: pauseOrGoOn,
    escape(time) {
      const type = escapeMeans(game);
      if (type === 'home') goHome(time);
      else choose({ type, time });
    },
    sound: toggleSound,
    space(time) {
      if (game.name !== 'playing') return dispatch({ type: 'press', time });
      const hen = ringedHen(onGround(farmer), seen());
      if (hen) dispatch({ type: 'pick', hen: hen.id, time });
    },
    tap(finger, time) {
      if (game.name !== 'playing') {
        dispatch({ type: 'press', time });
        return { walks: false };
      }
      const hen = touchedHen(finger, onGround(farmer), seen());
      if (hen) dispatch({ type: 'pick', hen: hen.id, time });
      return { walks: !hen };
    },
  });
  const show = () => {
    const near = game.name === 'home' ? null : ringedHen(onGround(farmer), seen());
    const rings = marks(game.round, near?.id);
    if (game.name !== 'loading' && game.name !== 'loadFailed') {
      view.draw(farmer, hens, rings, surprises.going, wind());
    }
    const best = bestsOf(save, hensAre)[game.level];
    const clock = { milliseconds: timer.milliseconds, best, newBest };
    hud.show(game, !timer.started, clock, save.sound);
    menus.show(game, save, clock);
    report(() => ({
      name: NAMES[game.name],
      panel: game.panel,
      level: game.level,
      hensAre,
      picked: game.round.picked,
      rings,
      quality: quality.picture,
      soundOn: save.sound,
      lastSound: sounds.last(),
      ...sounds.heard(),
      ...clock,
      ...measure(view, container, farmer, hens),
      sky: view.lit().sky,
      lantern: view.lit().lantern.strength > 0,
      surprise: surpriseSeen(view, surprises.going),
      wind: { seconds: windSeconds, strength: windStrength(windSeconds, wind().gust) },
      running: hens.filter(isFrightened).map((hen) => hen.id),
    }));
  };
  document.addEventListener('visibilitychange', () => {
    sounds.setHidden(document.hidden);
    if (!document.hidden) return;
    dispatch({ type: 'pause' });
    last = undefined;
    show();
  });
  load();
  new ResizeObserver(() => {
    view.resize();
    show();
  }).observe(container);
  view.animate((now) => {
    const seconds = (now - (last ?? now)) / 1000;
    const watched = watchFrame(quality, seconds, game.name === 'playing');
    if (watched.picture !== quality.picture) view.picture(watched.picture);
    quality = watched;
    for (const step of game.name === 'paused' ? [] : steps(seconds)) {
      view.step(step);
      windSeconds += step;
      const over = game.name !== 'playing';
      if (!over && moving(input)) timer = startTimer(timer);
      const round = { hens, side: view.side(), running: timer.started, over };
      const stepped = stepSurprises(surprises, round, step, Math.random);
      surprises = stepped.surprises;
      if (stepped.sound) sounds.play(stepped.sound);
      for (const scare of stepped.scares) hens = frighten(hens, scare, Math.random, hensAre);
      if (over && game.name !== 'home') continue;
      timer = runTimer(timer, step);
      if (!over) farmer = move(farmer, hens, input, view, step);
      hens = stepFlock(hens, farmer, step, Math.random, hensAre);
    }
    last = now;
    show();
  });
}

open(element('farm'));
