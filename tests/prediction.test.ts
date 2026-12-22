import test from 'node:test';
import assert from 'node:assert/strict';
import { meetsGoal2D, runProgram2D, solve2DScene, type GridScene } from '../src/engine2d.ts';
import { storyCases } from '../src/cases.ts';
import { chooseGuessMode, compareGuess } from '../src/prediction2d.ts';

const scene: GridScene = {
  cols: 5, rows: 3, start: { x: 0, y: 1, dir: 'E' },
  tiles: [{ x: 1, y: 1, lamp: true }, { x: 2, y: 1, lamp: true }],
};

test('a stop guess is judged against the final cell and never against visited cells', () => {
  const run = runProgram2D([{ id: 'walk', kind: 'move', distance: 2 }], scene);
  assert.equal(compareGuess({ mode: 'stop', cells: ['1,1'] }, run.final, scene).correct, false);
  assert.equal(compareGuess({ mode: 'stop', cells: ['2,1'] }, run.final, scene).correct, true);
});

test('light guesses compare exact lamp locations, including a correct guess of none', () => {
  const run = runProgram2D([
    { id: 'wrong', kind: 'light' }, { id: 'walk', kind: 'move', distance: 2 }, { id: 'right', kind: 'light' },
  ], scene);
  assert.deepEqual(compareGuess({ mode: 'lights', cells: ['1,1'] }, run.final, scene),
    { actual: ['2,1'], wrong: ['1,1'], missed: ['2,1'], correct: false });
  const empty = runProgram2D([], scene);
  assert.equal(compareGuess({ mode: 'lights', cells: [] }, empty.final, scene).correct, true);
});

test('chooseGuessMode selects lights mode for lamp-only cases and stop mode otherwise', () => {
  const byId = (id: string) => storyCases.find(c => c.id === id)!.goal;
  assert.equal(chooseGuessMode(byId('windmill-lamps')), 'lights');
  assert.equal(chooseGuessMode(byId('honey-garden')), 'stop');
  assert.equal(chooseGuessMode(byId('misty-greenhouse')), 'lights');
  assert.equal(chooseGuessMode(byId('cloud-lighthouse')), 'stop');
  assert.equal(chooseGuessMode({ pos: '4,0' }), 'stop');
});

test('workshop solver can skip over a portal that would otherwise trap the robot', () => {
  const map: GridScene = {
    cols: 6, rows: 5, start: { x: 0, y: 0, dir: 'E' },
    tiles: [
      { x: 1, y: 0, portal: 'A' }, { x: 5, y: 4, portal: 'A' },
      { x: 4, y: 4, rock: true }, { x: 5, y: 3, rock: true }, { x: 0, y: 1, rock: true },
    ],
  };
  const goal = { pos: '2,0' };
  const answer = solve2DScene(map, goal);
  assert.ok(answer.solvable);
  assert.equal(answer.blocks[0].kind, 'jump');
  assert.equal(meetsGoal2D(runProgram2D(answer.blocks, map), goal), true);
});
