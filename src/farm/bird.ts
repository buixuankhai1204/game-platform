import { Group, MathUtils, Mesh } from 'three';
import { begunBird, BIRD_ALONG, birdAlong, crossingPlace } from '../logic/hens/crossings';
import { createEagleShape, eagleMaterial, type EaglePose } from './eagle-shape';
import { createSpot } from './spots';
import type { SurprisePart } from './surprises';

const { clamp, degToRad, lerp, smoothstep } = MathUtils;

const SPOTS = [
  { wide: 1.9, long: 0.5 },
  { wide: 0.45, long: 1.1 },
];

type Track = readonly (readonly [along: number, value: number])[];

const { drops, climbed } = BIRD_ALONG;

const FLIGHT = {
  drawn: [
    [drops, 0],
    [0.32, 0.75],
    [0.39, 1],
    [0.49, -0.75],
    [0.55, -0.9],
    [0.62, -0.15],
    [climbed, 0],
  ],
  raised: [
    [drops, 6],
    [0.32, 12],
    [0.39, 3],
    [0.49, 16],
    [0.55, 27],
    [0.6, 7],
    [climbed, 6],
  ],
  twist: [
    [0.4, 1],
    [0.48, 11],
    [0.55, 3],
    [0.62, 1],
  ],
  curl: [
    [drops, 0.22],
    [0.33, 0.05],
    [0.42, 0.05],
    [0.5, 0.5],
    [0.62, 0.25],
  ],
  tail: [
    [drops, 0.4],
    [0.33, 0],
    [0.42, 0],
    [0.5, 1],
    [0.56, 0.9],
    [0.66, 0.4],
    [climbed, 0.35],
  ],
  tailDown: [
    [0.42, 0],
    [0.5, 22],
    [0.62, 4],
    [climbed, 0],
  ],
  feet: [
    [0.4, 0],
    [0.49, 1],
    [0.54, 1],
    [0.64, 0],
  ],
  tilt: [
    [drops, 0],
    [0.33, -28],
    [0.41, -22],
    [0.5, 26],
    [0.56, 24],
    [0.66, 14],
    [climbed, 0],
  ],
} satisfies Record<string, Track>;

const BEATS = { from: 0.54, to: climbed, count: 2, up: 27, easing: 0.07 };

function tracked(track: Track, along: number): number {
  if (track[0]![0] > along) return track[0]![1];
  for (let i = 1; i < track.length; i++) {
    const from = track[i - 1]!;
    const to = track[i]!;
    if (to[0] > along) return lerp(from[1], to[1], smoothstep(along, from[0], to[0]));
  }
  return track[track.length - 1]![1];
}

export function eaglePose(along: number, seconds: number): EaglePose {
  const { from, to, count, up, easing } = BEATS;
  const force = smoothstep(along, from, from + easing) * (1 - smoothstep(along, to - easing, to));
  const turn = (2 * Math.PI * count * (along - from)) / (to - from);
  const [height, downwards] = [force * Math.cos(turn), force * Math.sin(turn)];
  const folding = Math.max(-downwards, 0);
  const wave = (perSecond: number, late = 0) => Math.sin(seconds * perSecond + late);
  const calm = 1 - force;
  const at = (key: keyof typeof FLIGHT) => tracked(FLIGHT[key], along);
  return {
    drawn: at('drawn') + 0.42 * folding + 0.04 * wave(2.3),
    raised: at('raised') + up * height + 2.5 * calm * wave(3.1),
    hand: 4 + (downwards > 0 ? 14 : 30) * downwards + 4 * calm * wave(4.3, 1),
    twist: at('twist') - 9 * downwards + 1.5 * wave(2.7, 2),
    curl: at('curl') + 0.3 * downwards + 0.05 * wave(5.1),
    tail: clamp(at('tail') + 0.08 * wave(2.9, 1), 0, 1),
    tailDown: at('tailDown') - 4 * height + 2 * wave(3.7),
    feet: at('feet'),
    tilt: at('tilt') + 3 * downwards,
    bank: (6 * wave(1.9) + 2 * wave(4.1, 1)) * calm,
    gaze: 16 * wave(2.1, 2) * (1 - smoothstep(along, drops, 0.35)) + 4 * wave(3.3),
  };
}

const REHEARSED = { poses: 60, every: 0.05 };

function rehearse(part: SurprisePart) {
  const bird = begunBird([], () => 0);
  for (let i = 0; i < REHEARSED.poses; i++) {
    part.show({ ...bird, seconds: i * REHEARSED.every }, 'full');
  }
  part.show(null, 'full');
}

export function createBird(): SurprisePart {
  const { shape, pose } = createEagleShape();
  const flyer = new Mesh(shape, eagleMaterial());
  flyer.castShadow = true;
  const below = SPOTS.map(({ wide, long }) => {
    const spot = createSpot(wide);
    spot.scale.z = long;
    return { spot, rise: spot.position.y };
  });
  const object = new Group();
  object.add(flyer, ...below.map(({ spot }) => spot));

  const part: SurprisePart = {
    object,
    show(surprise, picture) {
      object.visible = surprise?.kind === 'bird';
      if (!surprise || !object.visible) return;
      const now = eaglePose(birdAlong(surprise), surprise.seconds);
      pose(now);
      flyer.rotation.set(-degToRad(now.tilt), 0, degToRad(now.bank));
      object.position.copy(crossingPlace(surprise));
      object.rotation.y = surprise.way;
      for (const { spot, rise } of below) {
        spot.visible = picture === 'lighter';
        spot.position.y = rise - object.position.y;
      }
    },
  };
  rehearse(part);
  return part;
}
