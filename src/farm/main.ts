import { FARMER_START, startingFlock, type Hen } from '../logic/hens/flock';
import { HEN_LENGTH, hensIn, YARD } from '../logic/hens/rules';
import { steps, turned, walk, walkTowards, type Spot } from '../logic/hens/steering';
import { fromKeys } from '../logic/movement';
import { createInput, type Input } from './input';
import { createView, HEN_MIDDLE_HEIGHT, type View } from './view';

function report(state: () => object) {
  if (import.meta.env.MODE !== 'production') document.body.dataset.state = JSON.stringify(state());
}

function move(farmer: Spot, input: Input, view: View, seconds: number): Spot {
  const keys = fromKeys(input.keys());
  if (keys.x !== 0 || keys.y !== 0) return walk(farmer, turned(keys, view.side()), seconds);
  const finger = input.finger();
  const target = finger && view.toGround(finger);
  return target ? walkTowards(farmer, target, seconds) : farmer;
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
    name: 'Playing',
    side: view.side(),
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
      screen: view.toScreen({ ...hen, y: HEN_MIDDLE_HEIGHT }),
    })),
  };
}

function open(container: HTMLElement, message: HTMLElement) {
  const view = createView(container);
  if (!view) {
    message.hidden = false;
    report(() => ({ name: 'Unsupported' }));
    return;
  }
  const input = createInput(container);
  const hens = startingFlock(hensIn(1), Math.random);
  let farmer = FARMER_START;
  let last: number | undefined;
  const show = () => {
    view.draw(farmer, hens);
    report(() => measure(view, container, farmer, hens));
  };
  new ResizeObserver(() => {
    view.resize();
    show();
  }).observe(container);
  view.animate((now) => {
    for (const step of steps((now - (last ?? now)) / 1000)) {
      farmer = move(farmer, input, view, step);
    }
    last = now;
    show();
  });
}

open(document.getElementById('farm')!, document.getElementById('message')!);
