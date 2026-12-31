import { describe, expect, it } from 'vitest';
import {
  advance,
  begunBetween,
  currentStep,
  show,
  SHOWN_FOR_MS,
  type Showing,
} from '../../../src/logic/night-shunting/showing';
import { choose, type Yard } from '../../../src/logic/night-shunting/yard';

const FOUR_TOGETHER: Yard = {
  sidings: [[1, 0, 0], [0, 0], [2], [1], []],
  chosen: 0,
  next: { siding: 2, colour: 1, movesLeft: 1 },
  trains: 2,
};
const kindsOf = (showing: Showing) => showing.steps.map(({ happening }) => happening.kind);

describe('showing what happened', () => {
  it('goes through every step of an act, and each looks as it did then', () => {
    const { happened } = choose(FOUR_TOGETHER, 1, () => 0);
    const showing = show(FOUR_TOGETHER, happened)!;
    expect(kindsOf(showing)).toEqual(['moved', 'trainLeft', 'arrived', 'announced']);
    expect(showing.steps.map(({ yard }) => yard)).toMatchObject([
      { sidings: [[1], [0, 0, 0, 0], [2], [1], []], chosen: null, trains: 2 },
      { sidings: [[1], [0, 0, 0, 0], [2], [1], []], next: { movesLeft: 0 }, trains: 3 },
      { sidings: [[1], [], [2, 1], [1], []], next: null },
      { next: { siding: 0, colour: 0, movesLeft: 2 } },
    ]);
  });

  it('keeps the group that was chosen before a refusal, to shake it', () => {
    const { happened, yard } = choose(FOUR_TOGETHER, 2, () => 0);
    expect(yard.chosen).toBe(2);
    expect(show(FOUR_TOGETHER, happened)!.steps[0]!.yard.chosen).toBe(0);
    expect(show(FOUR_TOGETHER, [])).toBeNull();
  });

  it('gives each step its time, and tells once that it began, also after a slow frame', () => {
    const { happened } = choose(FOUR_TOGETHER, 1, () => 0);
    const happenings = happened.map(({ happening }) => happening);
    const start = show(FOUR_TOGETHER, happened)!;
    const late = advance(start, SHOWN_FOR_MS - 1)!;
    expect(currentStep(late)).toMatchObject({ happening: { kind: 'moved' } });
    expect(begunBetween(start, late)).toEqual([]);
    const second = advance(late, 1)!;
    expect(currentStep(second)).toMatchObject({ happening: { kind: 'trainLeft' }, done: 0 });
    expect(begunBetween(late, second)).toEqual([happenings[1]]);
    expect(begunBetween(second, advance(second, 2 * SHOWN_FOR_MS))).toEqual(happenings.slice(2));
    expect(advance(second, 3 * SHOWN_FOR_MS)).toBeNull();
    expect(begunBetween(start, null)).toEqual(happenings.slice(1));
  });
});
