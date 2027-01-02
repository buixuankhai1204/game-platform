import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';

export type Brush = GameObjects.Graphics;
export type Corner = readonly [number, number];

export const PAPER = 0xf7f0d8;
export const PALE_GRASS = 0xd6eebe;
export const INK = 0x1d3219;
export const INK_LETTERS = '#1d3219';

const ROUNDNESS = 40;

export function bake(
  scene: Scene,
  key: string,
  width: number,
  height: number,
  draw: (brush: Brush) => void,
) {
  if (scene.textures.exists(key)) return;
  const brush = scene.make.graphics({ lineJoin: 'round' }, false);
  draw(brush);
  brush.generateTexture(key, width, height);
  brush.destroy();
}

export function oval(
  x: number,
  y: number,
  across: number,
  down = across,
  turned = 0,
): readonly Corner[] {
  return Array.from({ length: ROUNDNESS }, (_, nth) => {
    const angle = (nth / ROUNDNESS) * PhaserMath.TAU;
    const [dx, dy] = [Math.cos(angle) * across, Math.sin(angle) * down];
    return [
      x + dx * Math.cos(turned) - dy * Math.sin(turned),
      y + dx * Math.sin(turned) + dy * Math.cos(turned),
    ] as const;
  });
}

export const onCanvas = (corners: readonly Corner[], middle: number, size: number) =>
  corners.map(([x, y]) => new PhaserMath.Vector2(middle + x * size, middle + y * size));
