export type Sky = 'day' | 'evening' | 'night';

export interface Glow {
  colour: number;
  strength: number;
}

export interface Light {
  sky: Sky;
  sun: Glow;
  skyShare: number;
  haze: Glow;
  exposure: number;
  lantern: Glow;
}

const LANTERN_COLOUR = 0xffb45e;
const UNLIT = { colour: LANTERN_COLOUR, strength: 0 };

const LIGHTS: readonly Light[] = [
  {
    sky: 'day',
    sun: { colour: 0xffe4bd, strength: 4.6 },
    skyShare: 1.15,
    haze: { colour: 0xffffff, strength: 0 },
    exposure: 1.15,
    lantern: UNLIT,
  },
  {
    sky: 'evening',
    sun: { colour: 0xff9a4d, strength: 3.8 },
    skyShare: 0.65,
    haze: { colour: 0xffb48a, strength: 0.35 },
    exposure: 1.1,
    lantern: UNLIT,
  },
  {
    sky: 'night',
    sun: { colour: 0x8fb2ff, strength: 2.4 },
    skyShare: 0.22,
    haze: { colour: 0x5f82d6, strength: 1.2 },
    exposure: 1.1,
    lantern: { colour: LANTERN_COLOUR, strength: 5 },
  },
];

export function lightOf(level: number): Light {
  return LIGHTS[(level - 1) % LIGHTS.length]!;
}
