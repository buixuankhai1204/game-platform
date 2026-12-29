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
  exposure: number;
  lantern: Glow;
}

const LANTERN_COLOUR = 0xffb84e;
const UNLIT = { colour: LANTERN_COLOUR, strength: 0 };

const LIGHTS: readonly Light[] = [
  {
    sky: 'day',
    sun: { colour: 0xffe4bd, strength: 4.6 },
    shade: 0.66,
    skyShare: 1.4,
    haze: { colour: 0xffffff, strength: 0 },
    exposure: 1.17,
    lantern: UNLIT,
  },
  {
    sky: 'evening',
    sun: { colour: 0xff9638, strength: 5.4 },
    shade: 0.5,
    skyShare: 0.2,
    haze: { colour: 0x70a8b0, strength: 3.3 },
    exposure: 1.12,
    lantern: UNLIT,
  },
  {
    sky: 'night',
    sun: { colour: 0x86b4ff, strength: 3 },
    shade: 0.7,
    skyShare: 0.2,
    haze: { colour: 0x5383f0, strength: 2.8 },
    exposure: 1.2,
    lantern: { colour: LANTERN_COLOUR, strength: 3.4 },
  },
];

export function lightOf(level: number): Light {
  return LIGHTS[(level - 1) % LIGHTS.length]!;
}
