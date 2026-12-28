import { HEN_LENGTH, YARD } from '../logic/hens/rules';
import { createView, type View } from './view';

function report(state: object) {
  if (import.meta.env.MODE !== 'production') document.body.dataset.state = JSON.stringify(state);
}

function measure(view: View, container: HTMLElement) {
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
  };
}

function open(container: HTMLElement, message: HTMLElement) {
  const view = createView(container);
  if (!view) {
    message.hidden = false;
    report({ name: 'Unsupported' });
    return;
  }
  new ResizeObserver(() => {
    view.resize();
    view.draw();
    report(measure(view, container));
  }).observe(container);
  const loop = () => {
    view.draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

open(document.getElementById('farm')!, document.getElementById('message')!);
