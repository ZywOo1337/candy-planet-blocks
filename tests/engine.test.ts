import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileToPython, countBlocks2D, getFeedback2D, meetsGoal2D, narrateProgram, runProgram2D, solve2DScene,
  type Block,
} from '../src/engine2d.ts';
import { storyCases } from '../src/cases.ts';
import { localCoCreate, parseChineseToBlocks } from '../src/nl2blocks.ts';
import { generateLocal2DCase, verify2DCase } from '../src/verifier2d.ts';

test('all twelve island cases start from zero blocks and require building to earn three stars', () => {
  assert.deepEqual(storyCases.map(item => item.id), [
    'harbor-beacon', 'coral-corner', 'puddle-bridge',
    'windmill-lamps', 'honey-garden', 'firefly-courtyard',
    'misty-greenhouse', 'amber-orchard', 'star-observatory',
    'twin-clocktower', 'crystal-cavern', 'cloud-lighthouse',
  ]);
  for (const item of storyCases) {
    assert.deepEqual(item.starter, [], `${item.id} should start with zero pre-filled blocks`);
    const startRun = runProgram2D(item.starter, item.scene);
    assert.equal(meetsGoal2D(startRun, item.goal), false, `${item.id} empty starter should not auto-pass`);
    const solRun = runProgram2D(item.solution, item.scene);
    assert.equal(meetsGoal2D(solRun, item.goal), true, `${item.id} solution should pass main map`);
    assert.ok(countBlocks2D(item.solution) <= item.parBlocks, `${item.id} solution should earn 3 stars`);
    if (item.alternate) {
      const altRun = runProgram2D(item.solution, item.alternate.scene);
      assert.equal(meetsGoal2D(altRun, item.alternate.goal), true, `${item.id} solution should pass alternate map`);
    }
  }
});

test('the windmill loop lights only the last lamp if light is placed outside the loop', () => {
  const c = storyCases.find(item => item.id === 'windmill-lamps')!;
  const walkLoop: Block = { id: 'w-rep', kind: 'repeat', count: 3, body: [{ id: 'w-m1', kind: 'move', distance: 1 }] };
  const before = runProgram2D([walkLoop], c.scene);
  assert.equal(before.issue, null);
  assert.deepEqual(before.frames.filter(frame => frame.event === 'move').map(frame => frame.state.x), [1, 2, 3]);
  assert.deepEqual(before.final.lit, []);

  const light: Block = { id: 'lesson-light', kind: 'light' };
  assert.equal(meetsGoal2D(runProgram2D([walkLoop, light], c.scene), c.goal), false);
  const repaired: Block[] = [{ ...walkLoop, body: [...walkLoop.body, light] }];
  assert.equal(meetsGoal2D(runProgram2D(repaired, c.scene), c.goal), true);
});

test('a color shortcut passes the east clocktower but misses stars on the west map', () => {
  const c = storyCases.find(item => item.id === 'twin-clocktower')!;
  assert.ok(c.alternate);
  const shortcut: Block[] = [{
    id: 't-rep',
    kind: 'repeat',
    count: 4,
    body: [
      { id: 't-puddle', kind: 'if', condition: 'front-puddle', yes: [{ id: 't-jmp', kind: 'jump' }], no: [{ id: 't-mv', kind: 'move', distance: 1 }] },
      { id: 't-blue', kind: 'if', condition: 'on-blue', yes: [{ id: 't-col', kind: 'collect' }], no: null },
    ],
  }];
  assert.equal(meetsGoal2D(runProgram2D(shortcut, c.scene), c.goal), true);

  const west = runProgram2D(shortcut, c.alternate.scene);
  assert.equal(west.issue, null);
  assert.deepEqual(west.final.collected, ['1,2']);
  assert.equal(meetsGoal2D(west, c.alternate.goal), false);
  assert.equal(meetsGoal2D(runProgram2D(c.solution, c.alternate.scene), c.alternate.goal), true);
});

test('2D mechanics: key unlocks gate, jump clears puddle, portal teleports cleanly', () => {
  const scene = {
    cols: 6,
    rows: 4,
    start: { x: 0, y: 2, dir: 'E' as const },
    tiles: [
      { x: 1, y: 2, puddle: true },
      { x: 2, y: 2, key: true },
      { x: 3, y: 2, gate: true },
      { x: 4, y: 2, portal: 'A' as const },
      { x: 1, y: 0, portal: 'A' as const },
      { x: 2, y: 0, star: true },
    ],
  };

  const splashed = runProgram2D([{ id: '1', kind: 'move', distance: 1 }], scene);
  assert.ok(splashed.issue?.includes('果冻池'));

  const locked = runProgram2D([{ id: '1', kind: 'jump' }, { id: '2', kind: 'move', distance: 1 }], scene);
  assert.ok(locked.issue?.includes('彩虹闸门'));

  const passed = runProgram2D([
    { id: '1', kind: 'jump' },
    { id: '2', kind: 'collect' },
    { id: '3', kind: 'move', distance: 2 },
    { id: '4', kind: 'move', distance: 1 },
    { id: '5', kind: 'collect' },
  ], scene);
  assert.equal(passed.issue, null);
  assert.equal(passed.final.hasKey, true);
  assert.equal(passed.final.x, 2);
  assert.equal(passed.final.y, 0);
  assert.equal(meetsGoal2D(passed, { collected: ['2,2', '2,0'] }), true);
});

test('2D BFS solver solves every main story case and diagnoses unsolvable maps cleanly', () => {
  for (const item of storyCases) {
    const res = solve2DScene(item.scene, item.goal);
    assert.equal(res.solvable, true, `${item.id} should be solved by BFS`);
    if (res.solvable) {
      assert.equal(meetsGoal2D(runProgram2D(res.blocks, item.scene), item.goal), true, item.id);
    }
  }

  const missingKey = solve2DScene(
    {
      cols: 4, rows: 3, start: { x: 0, y: 1, dir: 'E' },
      tiles: [
        { x: 1, y: 0, rock: true }, { x: 1, y: 1, gate: true }, { x: 1, y: 2, rock: true },
        { x: 2, y: 1, star: true },
      ],
    },
    { collected: ['2,1'] },
  );
  assert.equal(missingKey.solvable, false);
  if (!missingKey.solvable) assert.ok(missingKey.reason.includes('彩虹钥匙'));
});

test('compileToPython generates readable Python with matching blockIds', () => {
  const clocktower = storyCases.find(item => item.id === 'twin-clocktower')!;
  const lines = compileToPython(clocktower.solution);
  assert.ok(lines.some(l => l.code.startsWith('for round in range(4):')));
  assert.ok(lines.some(l => l.code.includes('if rover.front_puddle():')));
  assert.ok(lines.some(l => l.code.includes('rover.jump_puddle()')));
  assert.ok(lines.every(l => l.blockId.length > 0));
});

test('natural language to blocks parses Chinese instructions for all 12 cases and scaffold mode plants one teachable bug', () => {
  for (const c of storyCases) {
    const directBlocks = parseChineseToBlocks(c.hintIdea);
    assert.ok(directBlocks.length > 0, c.id);
    assert.equal(meetsGoal2D(runProgram2D(directBlocks, c.scene), c.goal), true, `${c.id} hintIdea should solve main map`);
    if (c.alternate) {
      assert.equal(meetsGoal2D(runProgram2D(directBlocks, c.alternate.scene), c.alternate.goal), true, `${c.id} hintIdea should solve alt map`);
    }
  }

  const c = storyCases.find(item => item.id === 'windmill-lamps')!;
  const scaffold = localCoCreate(c.hintIdea, 'scaffold', c.scene, c.goal);
  assert.ok(scaffold.plantedBug);
  assert.equal(meetsGoal2D(runProgram2D(scaffold.blocks, c.scene), c.goal), false);

  const story = narrateProgram(c.solution);
  assert.deepEqual(story.map(line => line.blockId), ['w-rep', 'w-m1', 'w-lt']);
});

test('neuro-symbolic 2D verifier passes all local story themes and rejects invalid specs', () => {
  for (const focus of ['loop-corner', 'sensor-lamp', 'key-gate', 'portal-adventure'] as const) {
    const res = generateLocal2DCase(focus, 1);
    assert.equal(res.valid, true, focus);
  }
  const bad = verify2DCase({
    title: '坏关卡',
    goalText: '前进1格',
    scene: { cols: 5, rows: 5, start: { x: 0, y: 0, dir: 'E' }, tiles: [] },
    goal: { pos: '1,0' },
    starter: [{ id: 'a', kind: 'move', distance: 1 }],
    solution: [{ id: 'a', kind: 'move', distance: 1 }],
  });
  assert.equal(bad.valid, false);
});

test('getFeedback2D returns crisp feedback on unmet goals and null on success', () => {
  const c = storyCases[0];
  const failRun = runProgram2D(c.starter, c.scene);
  const fb = getFeedback2D(failRun, c.goal);
  assert.ok(fb);
  assert.ok(fb.cells.length >= 1);
  const okRun = runProgram2D(c.solution, c.scene);
  assert.equal(getFeedback2D(okRun, c.goal), null);
  const empty: Block[] = [];
  assert.ok(narrateProgram(empty)[0].text.includes('空空'));
});
