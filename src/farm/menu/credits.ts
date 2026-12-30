import { createPanel, type Menu, type MenuActions } from './parts';

export const createCredits = (actions: MenuActions): Menu => createPanel('Credits', actions);
