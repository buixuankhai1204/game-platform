export interface Difficulty {
  readonly colours: number;
  readonly moves: number;
}

const COLOURS_FROM_TRAINS = [0, 0, 0, 3, 8, 14];
const MOST_MOVES = 3;
const FEWER_MOVES_FROM_TRAINS = [3, 15];

export function difficultyAfter(trains: number): Difficulty {
  const reached = (from: number) => trains >= from;
  return {
    colours: COLOURS_FROM_TRAINS.filter(reached).length,
    moves: MOST_MOVES - FEWER_MOVES_FROM_TRAINS.filter(reached).length,
  };
}
