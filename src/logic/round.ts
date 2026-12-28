export interface Round {
  collected: number;
  total: number;
}

export function collect(round: Round): Round {
  return { ...round, collected: Math.min(round.collected + 1, round.total) };
}

export function isWon(round: Round): boolean {
  return round.total > 0 && round.collected === round.total;
}

export function label(round: Round): string {
  return isWon(round) ? 'You win! Tap or space' : `Coins ${round.collected}/${round.total}`;
}
