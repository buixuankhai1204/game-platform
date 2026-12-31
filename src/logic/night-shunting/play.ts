import { step, type Round } from './round';
import { advance, begunBetween, currentStep, show, type Showing } from './showing';
import type { Happening } from './yard';

export interface Play {
  readonly round: Round;
  readonly showing: Showing | null;
}

export interface Outcome {
  readonly play: Play;
  readonly begun: readonly Happening['kind'][];
}

export type Press = (round: Round) => Round;

export function pass(play: Play, elapsedMs: number): Outcome {
  const { round, showing } = play;
  if (!showing) return quiet({ round: step(round, elapsedMs), showing });
  if (round.phase === 'paused') return quiet(play);
  return showOn(play, showing, advance(showing, elapsedMs));
}

export function act(play: Play, press: Press): Outcome {
  const round = press(play.round);
  if (round === play.round) return quiet(play);
  if (round.yard === play.round.yard) return quiet({ ...play, round });
  const showing = show(play.round.yard, round.happened);
  const begun = showing ? [currentStep(showing).happening.kind] : [];
  return { play: { round, showing }, begun };
}

export function choose(play: Play, press: Press): Outcome {
  const { round, showing } = play;
  if (!showing || round.phase === 'paused') return act(play, press);
  const ended = showOn(play, showing, null);
  if (round.phase === 'over') return ended;
  const chosen = act(ended.play, press);
  return { play: chosen.play, begun: [...ended.begun, ...chosen.begun] };
}

export function isEndShown({ round, showing }: Play): boolean {
  return round.phase === 'over' && !showing;
}

function showOn({ round }: Play, before: Showing, showing: Showing | null): Outcome {
  const kinds = begunBetween(before, showing).map(({ kind }) => kind);
  return { play: { round, showing }, begun: [...new Set(kinds)] };
}

function quiet(play: Play): Outcome {
  return { play, begun: [] };
}
