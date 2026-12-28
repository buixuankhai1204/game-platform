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
  if (isWon(round)) return 'You win! Tap or space';
  const coins = `Coins ${round.collected}/${round.total}`;
  return round.collected === 0 ? `${coins} - arrows or hold` : coins;
}
