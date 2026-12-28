import { AUTO, Game, Scale } from 'phaser';
import { GameScene } from './scenes/GameScene';
import { PreloadScene } from './scenes/PreloadScene';

new Game({
  type: AUTO,
  parent: 'game',
  width: 320,
  height: 192,
  pixelArt: true,
  scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
  physics: { default: 'arcade' },
  scene: [PreloadScene, GameScene],
});
