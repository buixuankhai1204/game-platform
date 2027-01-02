import { AUTO, Game, Scale } from 'phaser';
import { ROOM } from './room';
import { PlayScene } from './scenes/PlayScene';
import { HEIGHT, WIDTH } from './view';

new Game({
  type: AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: ROOM,
  scale: { mode: Scale.EXPAND, autoCenter: Scale.CENTER_BOTH, expandParent: false },
  input: { activePointers: 2 },
  scene: [PlayScene],
});
