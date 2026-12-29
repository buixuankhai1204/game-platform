export type Sky = 'day' | 'evening' | 'night';

export interface Glow {
  colour: number;
  strength: number;
}

export interface Light {
  sky: Sky;
  sun: Glow;
  shade: number;
  skyShare: number;
  haze: Glow;
  ground: Glow;
  exposure: number;
  lantern: Glow;
}

const LANTERN_COLOUR = 0xffb84e;
const UNLIT = { colour: LANTERN_COLOUR, strength: 0 };

const LIGHTS: readonly Light[] = [
  {
    sky: 'day',
    sun: { colour: 0xffe4bd, strength: 3.9 },
    shade: 0.66,
    skyShare: 1.4,
    haze: { colour: 0xffffff, strength: 0.9 },
    ground: { colour: 0xffffff, strength: 1.06 },
    exposure: 1.28,
    lantern: UNLIT,
  },
  {
    sky: 'evening',
    sun: { colour: 0xff9638, strength: 5 },
    shade: 0.5,
    skyShare: 0.2,
    haze: { colour: 0x70b0a0, strength: 4.2 },
    ground: { colour: 0xffffff, strength: 1.06 },
    exposure: 1.47,
    lantern: UNLIT,
  },
  {
    sky: 'night',
    sun: { colour: 0x86b0ff, strength: 2.4 },
    shade: 0.75,
    skyShare: 0.05,
    haze: { colour: 0x4a80f0, strength: 3.6 },
    ground: { colour: 0xc0d8ff, strength: 1.95 },
    exposure: 1.2,
    lantern: { colour: LANTERN_COLOUR, strength: 3 },
  },
];

export function lightOf(level: number): Light {
  return LIGHTS[(level - 1) % LIGHTS.length]!;
}
