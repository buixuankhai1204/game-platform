import type { Directions } from '../logic/movement';

export interface Input {
  keys(): Directions;
  finger(): { x: number; y: number } | null;
  used(): boolean;
  unuse(): void;
}

export interface Presses {
  space(time: number): void;
  tap(pixel: { x: number; y: number }, time: number): { walks: boolean };
}

const ARROWS: Record<string, keyof Directions> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

export function createInput(yard: HTMLElement, presses: Presses): Input {
  const held = { left: false, right: false, up: false, down: false };
  let pointer: { id: number; x: number; y: number; walks: boolean } | null = null;
  let used = false;

  const pixel = (event: PointerEvent) => {
    const box = yard.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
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
    const space = event.code === 'Space';
    if ((!arrow && !space) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    used = true;
    if (arrow) held[arrow] = true;
    else if (!event.repeat) presses.space(event.timeStamp / 1000);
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
    used = true;
    const at = pixel(event);
    const { walks } = presses.tap(at, event.timeStamp / 1000);
    pointer = { id: event.pointerId, walks, ...at };
  });
  yard.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer?.id) return;
    if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) pointer = null;
    else Object.assign(pointer, pixel(event));
  });
  yard.addEventListener('pointerup', lift);
  yard.addEventListener('pointercancel', lift);
  yard.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    keys: () => held,
    finger: () => (pointer?.walks ? { x: pointer.x, y: pointer.y } : null),
    used: () => used,
    unuse: () => (used = false),
  };
}
