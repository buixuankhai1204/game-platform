import { isDoublePress, type Press } from '../../logic/hens/presses';

export function ignoreDoublePresses() {
  let last: (Press & { changedMenu: boolean }) | null = null;
  let ignored = false;

  const judge = (event: MouseEvent) => {
    const isClick = event.type === 'click';
    const byKey = isClick && event.detail === 0;
    const press = {
      at: byKey ? null : { x: event.clientX, y: event.clientY },
      time: event.timeStamp / 1000,
    };
    const endsPress = isClick && !byKey;
    if (!endsPress) ignored = !!last?.changedMenu && isDoublePress(last, press);
    if (ignored) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else {
      last = { ...press, changedMenu: endsPress && !!last?.changedMenu };
    }
  };
  window.addEventListener('pointerdown', judge, true);
  window.addEventListener('click', judge, true);
  window.addEventListener(
    'keydown',
    ({ key }) => {
      if (key !== 'Enter' && key !== ' ') last = null;
    },
    true,
  );

  return {
    menuChanged() {
      if (last) last.changedMenu = true;
    },
  };
}
