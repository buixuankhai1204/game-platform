import { AUTO, Game, Scale } from 'phaser';
import { PlayScene } from './scenes/PlayScene';
import { GARDEN, HEIGHT, WIDTH } from './view';

new Game({
  type: AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: GARDEN,
  scale: { mode: Scale.EXPAND, autoCenter: Scale.CENTER_BOTH, expandParent: false },
  input: { activePointers: 2 },
  disableContextMenu: true,
  scene: [PlayScene],
});
