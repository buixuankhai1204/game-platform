import { expect, it, vi } from 'vitest';
import { farmyardLoop, type Loop } from '../../../src/farm/farmyard';
import { tuneLoop } from '../../../src/farm/music';

interface FakeNode {
  kind: string;
  next: unknown;
  from: number;
  until: number;
}

function heardIn({ seconds, ringsOn, draw }: Loop) {
  const nodes: FakeNode[] = [];
  const speaker = {};
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setValueCurveAtTime() {},
  });
  const add = (kind: string) => {
    const node = {
      kind,
      next: null as unknown,
      from: Infinity,
      until: Infinity,
      gain: param(),
      frequency: param(),
      setPeriodicWave() {},
      connect: (next: unknown) => (node.next = next),
      start: (at: number) => (node.from = at),
      stop: (at: number) => (node.until = at),
    };
    nodes.push(node);
    return node;
  };
  draw({
    sampleRate: 100,
    destination: speaker,
    createPeriodicWave: () => ({}),
    createGain: () => add('gain'),
    createBiquadFilter: () => add('filter'),
    createOscillator: () => add('voice'),
    createBufferSource: () => add('noise'),
    createBuffer: (_: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
  } as unknown as BaseAudioContext);

  const reachesSpeaker = ({ next }: FakeNode): boolean =>
    next === speaker || nodes.some((node) => node === next && reachesSpeaker(node));
  const heard = nodes.filter((node) => node.from < seconds && reachesSpeaker(node));
  const voices = heard.filter(({ kind }) => kind === 'voice');
  return {
    chirps: voices.filter(({ until }) => until <= seconds + ringsOn).length,
    crickets: voices.filter(({ until }) => until === Infinity).length,
    breezes: heard.filter(({ kind }) => kind === 'noise').length,
  };
}

it.each(['day', 'evening', 'night'] as const)('repeats by %s in 8 to 12 seconds', (sky) => {
  const { seconds } = farmyardLoop(sky);
  expect(seconds).toBeGreaterThanOrEqual(8);
  expect(seconds).toBeLessThanOrEqual(12);
});

it('draws many chirps by day, few and one cricket in the evening, only crickets at night', () => {
  const [day, evening, night] = (['day', 'evening', 'night'] as const).map((sky) =>
    heardIn(farmyardLoop(sky, () => 0.5)),
  );
  expect(day).toMatchObject({ crickets: 0, breezes: 1 });
  expect(evening).toMatchObject({ crickets: 1, breezes: 1 });
  expect(night).toMatchObject({ chirps: 0, breezes: 1 });
  expect(evening!.chirps).toBeGreaterThan(0);
  expect(day!.chirps).toBeGreaterThan(evening!.chirps * 2);
  expect(night!.crickets).toBeGreaterThan(1);
});

it('leaves the dice of the game alone, so that sound changes no round', () => {
  const dice = vi.spyOn(Math, 'random');
  const farmyards = (['day', 'evening', 'night'] as const).map((sky) => farmyardLoop(sky));
  for (const loop of [tuneLoop(), ...farmyards]) heardIn(loop);
  expect(dice).not.toHaveBeenCalled();
  dice.mockRestore();
});
