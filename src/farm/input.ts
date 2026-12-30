import type { Directions } from '../logic/movement';

export interface Input {
  keys(): Directions;
  finger(): { x: number; y: number } | null;
  hold(event: PointerEvent, from: number): void;
  letGo(): void;
  forget(): void;
}

export interface Presses {
  space(time: number): void;
  pause(time: number): void;
  escape(time: number): void;
  sound(): void;
  tap(pixel: { x: number; y: number }, time: number): { walks: boolean };
}

const MOVES: Record<string, keyof Directions> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
};

export function createInput(yard: HTMLElement, presses: Presses): Input {
  const pressed = new Set<string>();
  let pointer: { id: number; x: number; y: number; walks: boolean; from: number } | null = null;

  const pixel = (event: PointerEvent) => {
    const box = yard.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId === pointer?.id) pointer = null;
  };
  const directions = () => {
    const held = { left: false, right: false, up: false, down: false };
    for (const code of pressed) held[MOVES[code]!] = true;
    return held;
  };
  const forget = () => {
    pressed.clear();
    pointer = null;
  };

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    if (event.code === 'KeyM' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (!event.repeat) presses.sound();
      return;
    }
    if (event.code === 'Escape') {
      if (!event.repeat) presses.escape(event.timeStamp / 1000);
      return;
    }
    const move = event.code in MOVES;
    const space = event.code === 'Space';
    const pause = event.code === 'KeyP';
    if ((!move && !space && !pause) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (space && event.target instanceof HTMLButtonElement) return;
    if (!pause && event.target instanceof Element && event.target.closest('#menu')) return;
    event.preventDefault();
    if (event.repeat) return;
    if (move) pressed.add(event.code);
    else if (space) presses.space(event.timeStamp / 1000);
    else presses.pause(event.timeStamp / 1000);
  });
  window.addEventListener('keyup', (event) => pressed.delete(event.code));
  window.addEventListener('blur', forget);
  document.addEventListener('visibilitychange', forget);
  yard.addEventListener('pointerdown', (event) => {
    if (pointer || event.button !== 0) return;
    yard.setPointerCapture(event.pointerId);
    const at = pixel(event);
    const from = event.timeStamp / 1000;
    const { walks } = presses.tap(at, from);
    pointer = { id: event.pointerId, walks, from, ...at };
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
    keys: directions,
    finger() {
      const walks = pointer?.walks && performance.now() / 1000 >= pointer.from;
      return walks ? { x: pointer!.x, y: pointer!.y } : null;
    },
    hold(event, from) {
      if (pointer || event.button !== 0 || !yard.contains(event.target as Node)) return;
      yard.setPointerCapture(event.pointerId);
      pointer = { id: event.pointerId, walks: true, from, ...pixel(event) };
    },
    letGo() {
      pointer = null;
    },
    forget,
  };
}
