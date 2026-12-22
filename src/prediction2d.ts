import { coordKey, type GridGoal, type GridScene, type RoverState } from './engine2d.ts';

export type GuessMode = 'lights' | 'stop';
export type Guess = { mode: GuessMode; cells: string[] };

export function chooseGuessMode(goal: GridGoal): GuessMode {
  return (goal.lit?.length ?? 0) > 0 && !(goal.collected?.length) ? 'lights' : 'stop';
}

export function compareGuess(guess: Guess, outcome: RoverState, scene: GridScene) {
  const actual = guess.mode === 'lights'
    ? scene.tiles.filter(tile => tile.lamp).map(tile => coordKey(tile.x, tile.y)).filter(cell => outcome.lit.includes(cell))
    : [coordKey(outcome.x, outcome.y)];
  const wrong = guess.cells.filter(cell => !actual.includes(cell));
  const missed = actual.filter(cell => !guess.cells.includes(cell));
  return { actual, wrong, missed, correct: wrong.length === 0 && missed.length === 0 };
}
