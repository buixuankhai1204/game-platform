import type { GameObjects, Scene } from 'phaser';
import type { Beam } from '../../logic/before-noon/ball';
import { BALL_Y } from '../../logic/before-noon/round';
import { DEPTHS, FAR } from './wood';

const RIM = { width: 4, colour: 0x8f5200 };
const AIR_COLOUR = 0xfff0bd;
const FILL_COLOUR = 0xf0a01e;
const STRIKE_COLOUR = 0xffffff;
const GLOW = { colour: 0xf2b01f, width: 12 };
const DAPPLE = { every: 84, length: 46 };

export interface Light {
  draw(announced: readonly Beam[], filled: number, struck: readonly Beam[], fading: number): void;
}

export function createLight(scene: Scene): Light {
  const light = scene.add.graphics().setDepth(DEPTHS.light);
  const along = ({ x, angle }: Beam, paint: (brush: GameObjects.Graphics) => void) => {
    light.save().translateCanvas(x, BALL_Y).rotateCanvas(-angle);
    paint(light);
    light.restore();
  };
  const strip = (from: number, to: number) => light.fillRect(from, -FAR / 2, to - from, FAR);
  const rims = ({ halfWidth }: Beam, width: number) => {
    strip(-halfWidth, width - halfWidth);
    strip(halfWidth - width, halfWidth);
  };

  return {
    draw(announced, filled, struck, fading) {
      light.clear();
      for (const beam of announced)
        along(beam, () => {
          light.fillStyle(AIR_COLOUR, 0.55);
          strip(-beam.halfWidth, beam.halfWidth);
          light.fillStyle(STRIKE_COLOUR, 0.6);
          for (let y = -FAR / 2; y < FAR / 2; y += DAPPLE.every)
            light.fillEllipse(0, y, beam.halfWidth * 0.8, DAPPLE.length);
        });
      for (const beam of announced)
        along(beam, () => {
          light.fillStyle(FILL_COLOUR, 0.75);
          rims(beam, RIM.width + (beam.halfWidth - RIM.width) * filled);
        });
      for (const beam of announced)
        along(beam, () => {
          light.fillStyle(RIM.colour);
          rims(beam, RIM.width);
        });
      for (const beam of struck)
        along(beam, () => {
          const { halfWidth } = beam;
          light.fillStyle(GLOW.colour, 0.8 * fading);
          strip(-halfWidth - GLOW.width, halfWidth + GLOW.width);
          light.fillStyle(STRIKE_COLOUR, 0.6 + 0.4 * fading);
          strip(-halfWidth, halfWidth);
        });
    },
  };
}
