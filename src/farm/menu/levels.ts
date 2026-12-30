import { createPanel, type Menu, type MenuActions } from './parts';

export const createLevels = (actions: MenuActions): Menu => createPanel('Levels', actions);
