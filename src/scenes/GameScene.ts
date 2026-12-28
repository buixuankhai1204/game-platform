import { Scene, type Physics, type Types } from 'phaser';
import { velocityFor } from '../logic/movement';

const SPEED = 80;
const PLAYER_FRAME = 2;
const COIN_FRAME = 3;

export class GameScene extends Scene {
  private player!: Physics.Arcade.Sprite;
  private cursors!: Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('Game');
  }

  create() {
    const map = this.make.tilemap({ key: 'room' });
    const tileset = map.addTilesetImage('basic', 'tiles');
    if (!tileset) throw new Error('tileset "basic" is missing from room.json');
    map.createLayer('floor', tileset);
    const walls = map.createLayer('walls', tileset);
    if (!walls) throw new Error('layer "walls" is missing from room.json');
    walls.setCollisionByExclusion([-1]);

    const objects = map.getObjectLayer('objects')?.objects ?? [];
    const spawn = objects.find((o) => o.name === 'spawn');
    this.player = this.physics.add.sprite(spawn?.x ?? 24, spawn?.y ?? 24, 'tiles', PLAYER_FRAME);
    this.player.setSize(12, 12);
    this.physics.add.collider(this.player, walls);

    const coins = this.physics.add.staticGroup();
    for (const o of objects.filter((o) => o.name === 'coin')) {
      coins.create(o.x ?? 0, o.y ?? 0, 'tiles', COIN_FRAME);
    }
    const total = coins.getLength();
    let collected = 0;
    const score = this.add.text(20, 2, `Coins 0/${total}`, { fontSize: '10px' });
    this.physics.add.overlap(this.player, coins, (_player, coin) => {
      (coin as Physics.Arcade.Sprite).destroy();
      collected += 1;
      score.setText(collected === total ? 'You win' : `Coins ${collected}/${total}`);
    });

    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('keyboard input is disabled');
    this.cursors = keyboard.createCursorKeys();
  }

  update() {
    const { left, right, up, down } = this.cursors;
    const v = velocityFor(
      { left: left.isDown, right: right.isDown, up: up.isDown, down: down.isDown },
      SPEED,
    );
    this.player.setVelocity(v.x, v.y);
    if (import.meta.env.DEV) {
      document.body.dataset.player = `${Math.round(this.player.x)},${Math.round(this.player.y)}`;
    }
  }
}
