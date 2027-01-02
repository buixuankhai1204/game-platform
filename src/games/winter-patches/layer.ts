import { Geom, type GameObjects, type Scene } from 'phaser';
import type { Box } from './cloth';

export interface Layer {
  readonly root: GameObjects.Container;
  readonly under: GameObjects.Graphics;
  readonly pen: GameObjects.Graphics;
  clear(): void;
  add(key: string, box: Box, alpha?: number): void;
  drawn(): Box | null;
}

export function createLayer(scene: Scene): Layer {
  const under = scene.add.graphics();
  const images = scene.add.container();
  const pen = scene.add.graphics();
  const root = scene.add.container(0, 0, [under, images, pen]);
  const pool: GameObjects.Image[] = [];
  let used = 0;
  return {
    root,
    under,
    pen,
    clear() {
      under.clear();
      pen.clear();
      for (const image of pool) image.setVisible(false);
      used = 0;
    },
    add(key, { left, right, top, bottom }, alpha = 1) {
      let image = pool[used++];
      if (!image) {
        image = scene.add.image(0, 0, key).setOrigin(0);
        pool.push(image);
        images.add(image);
      }
      image.setTexture(key).setPosition(left, top).setAlpha(alpha).setVisible(true);
      image.setDisplaySize(right - left, bottom - top);
    },
    drawn() {
      const shown = root.visible ? pool.filter((image) => image.visible) : [];
      if (shown.length === 0) return null;
      const around = shown
        .map((image) => image.getBounds())
        .reduce((all, one) => Geom.Rectangle.Union(all, one));
      const { left, right, top, bottom } = around;
      return { left, right, top, bottom };
    },
  };
}
