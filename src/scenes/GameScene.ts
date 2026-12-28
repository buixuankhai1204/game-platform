import { Input, Scene, type GameObjects, type Physics, type Types } from 'phaser';
import { fromKeys, towards, velocity } from '../logic/movement';
import { collect, isWon, label, type Round } from '../logic/round';

const SPEED = 80;
const POINTER_DEAD_ZONE = 3;
const PLAYER_FRAME = 2;
const COIN_FRAME = 3;

export class GameScene extends Scene {
  private player!: Physics.Arcade.Sprite;
  private cursors?: Types.Input.Keyboard.CursorKeys;
  private status!: GameObjects.Text;
  private round!: Round;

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
    if (!spawn) throw new Error('object "spawn" is missing from room.json');
    this.player = this.physics.add.sprite(spawn.x ?? 0, spawn.y ?? 0, 'tiles', PLAYER_FRAME);
    this.player.setSize(12, 12);
    this.physics.add.collider(this.player, walls);

    const coins = this.physics.add.staticGroup();
    for (const o of objects.filter((o) => o.name === 'coin')) {
      coins.create(o.x ?? 0, o.y ?? 0, 'tiles', COIN_FRAME);
    }
    this.round = { collected: 0, total: coins.getLength() };
    this.status = this.add.text(20, 2, label(this.round), {
      fontSize: '12px',
      backgroundColor: '#262834',
    });
    this.physics.add.overlap(this.player, coins, (_player, coin) => {
      (coin as Physics.Arcade.Sprite).destroy();
      this.onCoin();
    });

    this.cursors = this.input.keyboard?.createCursorKeys();
  }

  update() {
    const won = isWon(this.round);
    const v = velocity(won ? { x: 0, y: 0 } : this.direction(), SPEED);
    this.player.setVelocity(v.x, v.y);
    if (import.meta.env.MODE !== 'production') {
      const { x, y } = this.player;
      document.body.dataset.state = JSON.stringify({ x, y, ...this.round });
    }
  }

  private direction() {
    const pointer = this.input.activePointer;
    if (pointer.isDown) {
      const target = pointer.positionToCamera(this.cameras.main) as { x: number; y: number };
      return towards(this.player, target, POINTER_DEAD_ZONE);
    }
    const c = this.cursors;
    if (!c) return { x: 0, y: 0 };
    return fromKeys({
      left: c.left.isDown,
      right: c.right.isDown,
      up: c.up.isDown,
      down: c.down.isDown,
    });
  }

  private onCoin() {
    this.round = collect(this.round);
    this.status.setText(label(this.round));
    if (!isWon(this.round)) return;
    const restart = () => this.scene.restart();
    this.input.once(Input.Events.POINTER_DOWN, restart);
    this.input.keyboard?.once(`${Input.Keyboard.Events.KEY_DOWN}SPACE`, restart);
  }
}
