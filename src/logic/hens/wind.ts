export const WIND_WAY = { x: 1, z: 0 };
export const GUST_SECONDS = { risen: 1, calming: 2.5, over: 3.5 };

const BREEZE = 0.3;
const SWELLS = [
  { strength: 0.09, perSecond: 0.7, from: 0 },
  { strength: 0.06, perSecond: 1.9, from: 1 },
];

function breeze(windSeconds: number): number {
  return SWELLS.reduce(
    (sum, { strength, perSecond, from }) =>
      sum + strength * Math.sin(perSecond * windSeconds + from),
    BREEZE,
  );
}

function gustShare(gustSeconds: number): number {
  const { risen, calming, over } = GUST_SECONDS;
  const rising = gustSeconds / risen;
  const falling = (over - gustSeconds) / (over - calming);
  return Math.max(0, Math.min(1, rising, falling));
}

export function windStrength(windSeconds: number, gustSeconds: number | null): number {
  const calm = breeze(windSeconds);
  return gustSeconds === null ? calm : calm + (1 - calm) * gustShare(gustSeconds);
}
