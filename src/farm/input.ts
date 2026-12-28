import type { Directions } from '../logic/movement';

export interface Input {
  keys(): Directions;
  finger(): { x: number; y: number } | null;
}

const ARROWS: Record<string, keyof Directions> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

export function createInput(yard: HTMLElement): Input {
  const held = { left: false, right: false, up: false, down: false };
  let pointer: { id: number; x: number; y: number } | null = null;

  const follow = (event: PointerEvent) => {
    const box = yard.getBoundingClientRect();
    pointer = { id: event.pointerId, x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId === pointer?.id) pointer = null;
  };
  const forget = () => {
    Object.assign(held, { left: false, right: false, up: false, down: false });
    pointer = null;
  };

  window.addEventListener('keydown', (event) => {
    const arrow = ARROWS[event.code];
    if (!arrow || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    held[arrow] = true;
  });
  window.addEventListener('keyup', (event) => {
    const arrow = ARROWS[event.code];
    if (arrow) held[arrow] = false;
  });
  window.addEventListener('blur', forget);
  document.addEventListener('visibilitychange', forget);
  yard.addEventListener('pointerdown', (event) => {
    if (pointer || event.button !== 0) return;
    yard.setPointerCapture(event.pointerId);
    follow(event);
  });
  yard.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer?.id) follow(event);
  });
  yard.addEventListener('pointerup', lift);
  yard.addEventListener('pointercancel', lift);
  yard.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    keys: () => held,
    finger: () => pointer && { x: pointer.x, y: pointer.y },
  };
}
