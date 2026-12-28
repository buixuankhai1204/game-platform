import { Scene } from 'phaser';

export class PreloadScene extends Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    this.load.setPath('assets');
    this.load.spritesheet('tiles', 'tiles/basic.png', { frameWidth: 16, frameHeight: 16 });
    this.load.tilemapTiledJSON('room', 'maps/room.json');
  }

  create() {
    this.scene.start('Game');
  }
}
