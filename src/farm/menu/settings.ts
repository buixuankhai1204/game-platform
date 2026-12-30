import { createPanel, type Menu, type MenuActions } from './parts';

export const createSettings = (actions: MenuActions): Menu => createPanel('Settings', actions);
