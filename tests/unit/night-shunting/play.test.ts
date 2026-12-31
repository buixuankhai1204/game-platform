import { describe, expect, it } from 'vitest';
import {
  act,
  choose,
  isEndShown,
  pass,
  type Outcome,
  type Play,
} from '../../../src/logic/night-shunting/play';
import {
  createRound,
  pause,
  pressArrow,
  pressP,
  pressSpace,
  tap,
  type Round,
} from '../../../src/logic/night-shunting/round';
import { SHOWN_FOR_MS } from '../../../src/logic/night-shunting/showing';
import type { Siding, Yard } from '../../../src/logic/night-shunting/yard';

const LOWEST = () => 0;
const FULL: Siding = [0, 1, 0, 1, 2];
const tapOn = (siding: number) => (round: Round) => tap(round, siding, LOWEST);
const space = (round: Round) => pressSpace(round, LOWEST);

function playing(yard: Partial<Yard>): Play {
  const round = tap(createRound(LOWEST), null, LOWEST);
  return { round: { ...round, yard: { ...round.yard, chosen: 0, ...yard } }, showing: null };
}

const trainThenArrival = () =>
  choose(
    playing({
      sidings: [[1, 0, 0], [0, 0], [2], [1], []],
      next: { siding: 2, colour: 1, movesLeft: 1 },
    }),
    tapOn(1),
  );
const end = () =>
  choose(
    playing({
      sidings: [[1], [], FULL, [], []],
      next: { siding: 2, colour: 0, movesLeft: 1 },
    }),
    tapOn(1),
  );
const paused = ({ play }: Outcome) => act(play, pause).play;

describe('a round and the showing of what happened', () => {
  it('begins a showing with its first sound, and goes on with the time', () => {
    const { play, begun } = trainThenArrival();
    expect(begun).toEqual(['moved']);
    const second = pass(play, SHOWN_FOR_MS);
    expect(second.begun).toEqual(['trainLeft']);
    expect(pass(second.play, 3 * SHOWN_FOR_MS)).toMatchObject({
      begun: ['arrived', 'announced'],
      play: { showing: null },
    });
  });

  it.each([
    ['a tap', tapOn(3)],
    ['Space', (round: Round) => pressSpace(pressArrow(round, 1), LOWEST)],
  ])('is ended by %s while playing, which also counts', (_, press) => {
    const { play, begun } = choose(trainThenArrival().play, press);
    expect(begun).toEqual(['trainLeft', 'arrived', 'announced']);
    expect(play).toMatchObject({ round: { phase: 'playing' }, showing: null });
    expect(play.round.yard.chosen).not.toBeNull();
  });

  it('is heard once for each kind that is skipped', () => {
    const sidings: Siding[] = [[0, 2], [0, 1, 0, 2], FULL, FULL, [1]];
    const next = { siding: 4, colour: 1, movesLeft: 3 } as const;
    const { play } = choose(playing({ sidings, next }), tapOn(1));
    expect(play.showing!.steps.length).toBeGreaterThan(6);
    expect(choose(play, tapOn(4)).begun).toEqual(['arrived', 'announced', 'trainLeft']);
  });

  it('stands still while paused or hidden, and every way back goes on with it', () => {
    const { play } = trainThenArrival();
    const held = paused({ play, begun: [] });
    expect(held).toEqual({ ...play, round: { ...play.round, phase: 'paused' } });
    expect(pass(held, 60_000)).toEqual({ play: held, begun: [] });
    for (const back of [choose(held, tapOn(3)), choose(held, space), act(held, pressP)]) {
      expect(back.begun).toEqual([]);
      expect(back.play.showing).toBe(play.showing);
      expect(back.play.round).toMatchObject({ phase: 'playing', yard: play.round.yard });
    }
  });

  it.each([
    ['a tap', tapOn(3)],
    ['Space', space],
  ])('is only ended by %s at the end of a round, and half a second starts then', (_, press) => {
    const { play } = end();
    expect(play.round.phase).toBe('over');
    expect(isEndShown(play)).toBe(false);
    expect(pass(play, SHOWN_FOR_MS).play.round.overForMs).toBe(0);
    const shown = choose(play, press);
    expect(shown).toEqual({ play: { round: play.round, showing: null }, begun: ['full'] });
    expect(isEndShown(shown.play)).toBe(true);
    expect(choose(pass(shown.play, 499).play, press).play.round.phase).toBe('over');
    expect(choose(pass(shown.play, 500).play, press).play.round.phase).toBe('ready');
  });

  it('is left as it is by P and by hiding while the end is shown', () => {
    const { play } = end();
    for (const press of [pressP, pause]) expect(act(play, press).play).toBe(play);
  });

  it('goes on while an arrow moves the mark', () => {
    const { play } = trainThenArrival();
    const { play: after, begun } = act(play, (round) => pressArrow(round, -1));
    expect(after.showing).toBe(play.showing);
    expect(after.round.mark).toMatchObject({ isShown: true });
    expect(begun).toEqual([]);
  });
});
