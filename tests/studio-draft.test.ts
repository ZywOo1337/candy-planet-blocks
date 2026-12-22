import test from 'node:test';
import assert from 'node:assert/strict';
import { meetsGoal2D, runProgram2D, solve2DScene, type GridScene } from '../src/engine2d.ts';
import { readStudioDraft, writeStudioDraft, type StudioDraft } from '../src/studioDraft.ts';
import { decodeStudioShareCase, encodeStudioShareCode } from '../src/studioShare.ts';

const draft: StudioDraft = {
  title: '月光工坊',
  scene: {
    cols: 6,
    rows: 5,
    start: { x: 1, y: 4, dir: 'W' },
    tiles: [
      { x: 2, y: 3, lamp: true, color: 'blue' },
      { x: 3, y: 1, portal: 'A' },
    ],
  },
};

test('workshop draft round-trips title, start direction and placed tiles independently of published progress', () => {
  const values = new Map([['block-detective-isle-v2', 'published cases']]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  assert.equal(writeStudioDraft(draft, storage), true);
  assert.deepEqual(readStudioDraft(storage), draft);

  const cleared = { title: '', scene: { ...draft.scene, tiles: [] } };
  assert.equal(writeStudioDraft(cleared, storage), true);
  assert.deepEqual(readStudioDraft(storage), cleared);
  assert.equal(values.get('block-detective-isle-v2'), 'published cases');
});

test('workshop rejects damaged layouts and unsupported draft versions', () => {
  const brokenSnapshots = [
    '{',
    JSON.stringify({ version: 0, ...draft }),
    JSON.stringify({ version: 1, ...draft, scene: { ...draft.scene, start: { x: 6, y: 0, dir: 'E' } } }),
    JSON.stringify({ version: 1, ...draft, scene: { ...draft.scene, start: { x: 0, y: 0, dir: 'up' } } }),
    JSON.stringify({ version: 1, ...draft, scene: { ...draft.scene, tiles: [draft.scene.tiles[0], draft.scene.tiles[0]] } }),
    JSON.stringify({ version: 1, ...draft, scene: { ...draft.scene, tiles: [{ x: 1, y: 1, lamp: 'yes' }] } }),
  ];
  for (const snapshot of brokenSnapshots) {
    assert.equal(readStudioDraft({ getItem: () => snapshot }), null, snapshot);
  }
});

test('unavailable storage leaves the workshop draft helpers safe to call', () => {
  const unavailable = () => { throw new Error('Storage unavailable'); };
  assert.equal(readStudioDraft({ getItem: unavailable }), null);
  assert.equal(writeStudioDraft(draft, { setItem: unavailable }), false);
});

test('workshop supports paired Portal A and Portal B drafts and solves chained portal puzzles', () => {
  const dualPortalScene: GridScene = {
    cols: 6,
    rows: 5,
    start: { x: 0, y: 4, dir: 'E' },
    tiles: [
      { x: 1, y: 4, portal: 'A' },
      { x: 1, y: 2, portal: 'A' },
      { x: 2, y: 2, portal: 'B' },
      { x: 4, y: 0, portal: 'B' },
      { x: 5, y: 0, star: true, goal: true },
      { x: 0, y: 3, rock: true }, { x: 1, y: 3, rock: true }, { x: 2, y: 3, rock: true },
      { x: 3, y: 3, rock: true }, { x: 4, y: 3, rock: true }, { x: 5, y: 3, rock: true },
      { x: 0, y: 1, rock: true }, { x: 1, y: 1, rock: true }, { x: 2, y: 1, rock: true },
      { x: 3, y: 1, rock: true }, { x: 4, y: 1, rock: true }, { x: 5, y: 1, rock: true },
    ],
  };
  const saved = new Map<string, string>();
  const storage = {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => { saved.set(k, v); },
  };
  assert.equal(writeStudioDraft({ title: '双传送阵迷宫', scene: dualPortalScene }, storage), true);
  assert.deepEqual(readStudioDraft(storage)?.scene, dualPortalScene);

  const goal = { collected: ['5,0'] };
  const solved = solve2DScene(dualPortalScene, goal);
  assert.equal(solved.solvable, true);
  if (solved.solvable) {
    assert.equal(meetsGoal2D(runProgram2D(solved.blocks, dualPortalScene), goal), true);
  }

  const code = encodeStudioShareCode('双传送阵迷宫', dualPortalScene);
  assert.ok(code.startsWith('BD2-'));
  const decoded = decodeStudioShareCase(`http://127.0.0.1:5178/?share=${code}`);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.islandCase.title, '双传送阵迷宫');
    assert.equal(meetsGoal2D(runProgram2D(decoded.islandCase.solution, decoded.islandCase.scene), decoded.islandCase.goal), true);
  }
  assert.equal(decodeStudioShareCase('BD2-broken').ok, false);
});
