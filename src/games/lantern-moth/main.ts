import { AUTO, Game, Scale } from 'phaser';
import { HEIGHT, PlayScene, WIDTH } from './scenes/PlayScene';

new Game({
  type: AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#101a30',
  scale: { mode: Scale.EXPAND, autoCenter: Scale.CENTER_BOTH, expandParent: false },
  fps: { smoothStep: false },
  input: { activePointers: 2 },
  scene: [PlayScene],
});
