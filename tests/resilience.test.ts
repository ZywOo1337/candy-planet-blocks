import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { sound } from '../src/sound.ts';
import { islandBlockTypes, readWorkspaceDraft, writeWorkspaceDraft } from '../src/workspaceDraft.ts';

function useWindow(context: TestContext, value: object) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
}

test('Web Audio failures cannot interrupt game interactions', context => {
  let attempts = 0;
  let nodeAttempts = 0;
  class BrokenAudioContext {
    state = 'running';

    constructor() {
      attempts += 1;
      if (attempts === 1) throw new DOMException('Audio unavailable', 'NotSupportedError');
    }

    createOscillator() {
      nodeAttempts += 1;
      throw new DOMException('Audio device failed', 'InvalidStateError');
    }
  }
  useWindow(context, { AudioContext: BrokenAudioContext });

  assert.doesNotThrow(() => sound.tap());
  assert.doesNotThrow(() => sound.move());
  assert.equal(attempts, 2);
  assert.equal(nodeAttempts, 1);
});

test('workspace drafts keep valid edits and reject outdated block states before loading', context => {
  const saved = new Map<string, string>();
  useWindow(context, {
    localStorage: { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) },
  });

  const key = 'isle2d:windmill-lamps';
  const starter = 'starter-fingerprint';
  const entry = { id: 'run-start', type: islandBlockTypes.start };
  const light = { id: 'light', type: islandBlockTypes.light };
  const repeat = { id: 'repeat', type: islandBlockTypes.repeat, inputs: { DO: { block: light } } };
  const orphan = { id: 'spare', type: islandBlockTypes.move };
  const workspace = (blocks: object[]) => ({ blocks: { languageVersion: 0, blocks } });

  const normal = workspace([{ ...entry, next: { block: repeat } }, orphan]);
  writeWorkspaceDraft(key, starter, normal);
  assert.deepEqual(readWorkspaceDraft(key, starter), normal);
  assert.equal(readWorkspaceDraft(key, 'another-starter'), null);

  const emptyProgram = workspace([entry]);
  writeWorkspaceDraft(key, starter, emptyProgram);
  assert.deepEqual(readWorkspaceDraft(key, starter), emptyProgram);

  for (const blocks of [
    [{ ...entry, type: 'old_start' }],
    [{ ...entry, next: { block: { ...light, type: 'old_light' } } }],
    [{ ...entry, next: { block: { ...repeat, inputs: { THEN: { block: light } } } } }],
    [entry, { ...orphan, id: 'run-start' }],
  ]) {
    writeWorkspaceDraft(key, starter, workspace(blocks));
    assert.equal(readWorkspaceDraft(key, starter), null);
  }
});
