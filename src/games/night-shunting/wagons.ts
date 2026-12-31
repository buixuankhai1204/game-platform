import { Math as PhaserMath, type GameObjects, type Scene } from 'phaser';
import type { Colour } from '../../logic/night-shunting/yard';

export const NIGHT = 0x0f1a30;
export const WAGON = { width: 92, height: 116 };
export const TRACK = { width: 116, height: 900 };
export const SIGNAL_RADIUS = 34;
export const LIGHT_RADIUS = 300;

export const LIVERIES = [
  { colour: 0xf0616d, sign: 'ring' },
  { colour: 0xffd166, sign: 'triangle' },
  { colour: 0x5aa2ff, sign: 'square' },
  { colour: 0x4cc38a, sign: 'cross' },
  { colour: 0xf4f1e8, sign: 'star' },
  { colour: 0xb58aff, sign: 'bar' },
] as const;

export type Sign = (typeof LIVERIES)[Colour]['sign'];

type Pen = GameObjects.Graphics;

const SHADOW_ROOM = 10;
const SIGN_COLOUR = 0x10182a;
const IRON = 0x46536b;
const SHINE = 0x7d8ba5;
const SLEEPER = 0x2b2a33;
const SLEEPER_EVERY = 30;
const RAIL_FROM_MIDDLE = 27;
const FADE_LENGTH = 200;
const BUFFER_ROOM = 34;
const LAMP_RADIUS = 13;
const LAMP_LIGHT = 0xffc877;

export const wagonTexture = (colour: Colour) => `wagon-${LIVERIES[colour].sign}`;

export function drawTextures(scene: Scene) {
  const bake = (key: string, width: number, height: number, draw: (pen: Pen) => void) => {
    if (scene.textures.exists(key)) return;
    const pen = scene.make.graphics();
    draw(pen);
    pen.generateTexture(key, width, height);
    pen.destroy();
  };
  LIVERIES.forEach(({ colour, sign }, index) =>
    bake(
      wagonTexture(index as Colour),
      WAGON.width + SHADOW_ROOM * 2,
      WAGON.height + SHADOW_ROOM * 2,
      (pen) => drawWagon(pen, colour, sign),
    ),
  );
  bake('track', TRACK.width, TRACK.height, drawTrack);
  bake('light', LIGHT_RADIUS * 2, LIGHT_RADIUS * 2, drawLight);
  bake('lamp', LAMP_RADIUS * 2, LAMP_RADIUS * 2, drawLamp);
  bake('signal-go', SIGNAL_RADIUS * 2, SIGNAL_RADIUS * 2, (pen) => drawSignal(pen, 0x1f7a4d));
  bake('signal-last', SIGNAL_RADIUS * 2, SIGNAL_RADIUS * 2, (pen) => drawSignal(pen, 0xc2303a));
}

function drawWagon(pen: Pen, colour: number, sign: Sign) {
  const { width, height } = WAGON;
  pen.translateCanvas(SHADOW_ROOM, SHADOW_ROOM);
  pen.fillStyle(0x000000, 0.35).fillRoundedRect(4, 12, width + 2, height - 14, 12);
  pen.fillStyle(IRON).fillRect(width / 2 - 5, 0, 10, height);
  for (const x of [18, width - 28]) pen.fillRect(x, 3, 10, height - 6);
  pen.fillStyle(shaded(colour, 0.55)).fillRoundedRect(0, 8, width, height - 16, 10);
  const roof = [shaded(colour, 0.78), colour, shaded(colour, 0.86)];
  pen.fillLinearGradient(5, 0, width - 5, 0, roof).fillRoundedRect(5, 12, width - 10, 92, 7);
  pen.fillStyle(shaded(colour, 0.6));
  for (const y of [16, height - 26]) pen.fillRect(width / 2 - 2, y, 4, 10);
  for (const y of [28, height - 30]) {
    pen.fillRect(8, y, 14, 2).fillRect(width - 22, y, 14, 2);
  }
  pen.fillStyle(SIGN_COLOUR).lineStyle(12, SIGN_COLOUR);
  drawSign[sign](pen, width / 2, height / 2);
}

function shaded(colour: number, light: number): number {
  const channel = (shift: number) => Math.round(((colour >> shift) & 0xff) * light) << shift;
  return channel(16) | channel(8) | channel(0);
}

const drawSign: Record<Sign, (pen: Pen, x: number, y: number) => void> = {
  ring: (pen, x, y) => pen.strokeCircle(x, y, 22),
  triangle: (pen, x, y) => pen.fillTriangle(x, y - 30, x + 32, y + 24, x - 32, y + 24),
  square: (pen, x, y) => pen.fillRect(x - 24, y - 24, 48, 48),
  cross: (pen, x, y) => pen.fillRect(x - 8, y - 32, 16, 64).fillRect(x - 32, y - 8, 64, 16),
  star: (pen, x, y) => pen.fillPoints(starAround(x, y), true),
  bar: (pen, x, y) => pen.fillRect(x - 34, y - 9, 68, 18),
};

function starAround(x: number, y: number): PhaserMath.Vector2[] {
  return Array.from({ length: 10 }, (_, corner) => {
    const angle = (corner / 10) * PhaserMath.TAU - PhaserMath.PI_OVER_2;
    const reach = corner % 2 === 0 ? 36 : 15;
    return new PhaserMath.Vector2(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  });
}

function drawTrack(pen: Pen) {
  const middle = TRACK.width / 2;
  const end = TRACK.height - BUFFER_ROOM;
  const fading = (colour: number) => [{ color: colour, alpha: 0 }, colour];
  pen.fillLinearGradient(0, 0, 0, FADE_LENGTH, fading(SLEEPER));
  for (let y = 0; y < end; y += SLEEPER_EVERY) pen.fillRect(middle - 46, y, 92, 12);
  for (const x of [middle - RAIL_FROM_MIDDLE, middle + RAIL_FROM_MIDDLE]) {
    pen.fillLinearGradient(0, 0, 0, FADE_LENGTH, fading(IRON)).fillRect(x - 4, 0, 8, end + 14);
    pen.fillLinearGradient(0, 0, 0, FADE_LENGTH, fading(SHINE)).fillRect(x - 1, 0, 2, end + 14);
  }
  pen.fillStyle(0x8a4a45).fillRoundedRect(middle - 46, end + 8, 92, 14, 4);
  pen.fillStyle(0xb9b4a8);
  for (const x of [-32, -4, 24]) pen.fillRect(middle + x, end + 8, 10, 14);
}

function drawLight(pen: Pen) {
  const middle = LIGHT_RADIUS;
  const glow = [
    { color: LAMP_LIGHT, alpha: 0.42 },
    { color: LAMP_LIGHT, alpha: 0.16, offset: 0.4 },
    { color: LAMP_LIGHT, alpha: 0 },
  ];
  pen.fillRadialGradient(middle, middle, 0, middle, glow).fillCircle(middle, middle, middle);
}

function drawLamp(pen: Pen) {
  pen.fillStyle(IRON).fillCircle(LAMP_RADIUS, LAMP_RADIUS, LAMP_RADIUS);
  pen.fillStyle(0xfff0cf).fillCircle(LAMP_RADIUS, LAMP_RADIUS, 8);
}

function drawSignal(pen: Pen, light: number) {
  const middle = SIGNAL_RADIUS;
  pen.fillStyle(IRON).fillCircle(middle, middle, middle);
  pen.fillStyle(0x05080f).fillCircle(middle, middle, middle - 3);
  pen.fillStyle(light).fillCircle(middle, middle, middle - 7);
}
