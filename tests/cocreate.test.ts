import test from 'node:test';
import assert from 'node:assert/strict';
import { localCoCreate } from '../src/nl2blocks.ts';
import { storyCases } from '../src/cases.ts';

const { scene, goal } = storyCases[0];

test('unrecognized instructions produce no replacement blocks', () => {
  const result = localCoCreate('你今天好吗', 'direct', scene, goal);
  assert.deepEqual(result.blocks, []);
  assert.equal(result.verified, false);
});

test('the local bug hunt leaves an already failing plan as the child described it', () => {
  const direct = localCoCreate('前进两格，再点灯', 'direct', scene, goal);
  const scaffold = localCoCreate('前进两格，再点灯', 'scaffold', scene, goal);
  assert.ok(direct.blocks.length >= 2);
  assert.deepEqual(scaffold.blocks, direct.blocks);
  assert.equal(scaffold.plantedBug, null);
});
