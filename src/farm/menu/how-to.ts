import { createPanel, type Menu, type MenuActions } from './parts';

export const createHowTo = (actions: MenuActions): Menu => createPanel('How to play', actions);
