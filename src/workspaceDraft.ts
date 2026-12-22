type Snapshot = Record<string, unknown>;

const prefix = 'block-detective-workspace-v1:';

export const islandBlockTypes = {
  start: 'isle_start',
  move: 'isle_move',
  jump: 'isle_jump',
  turn: 'isle_turn',
  light: 'isle_light',
  collect: 'isle_collect',
  repeat: 'isle_repeat',
  if: 'isle_if',
  ifElse: 'isle_if_else',
} as const;

const knownBlockTypes = new Set<string>(Object.values(islandBlockTypes));

function isRecord(value: unknown): value is Snapshot {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasValidBlockTree(topBlocks: unknown[]) {
  const pending = topBlocks.map(block => ({ block, top: true }));
  const ids = new Set<string>();
  let hasStart = false;

  function addConnection(state: unknown) {
    if (state === undefined) return true;
    if (!isRecord(state)) return false;
    for (const child of [state.block, state.shadow]) {
      if (child !== undefined) pending.push({ block: child, top: false });
    }
    return true;
  }

  while (pending.length > 0) {
    const { block, top } = pending.pop()!;
    if (!isRecord(block) || typeof block.type !== 'string' || !knownBlockTypes.has(block.type)) return false;
    if (block.id !== undefined) {
      if (typeof block.id !== 'string' || !block.id || ids.has(block.id)) return false;
      ids.add(block.id);
    }
    if (block.id === 'run-start' || block.type === islandBlockTypes.start) {
      if (!top || block.id !== 'run-start' || block.type !== islandBlockTypes.start) return false;
      hasStart = true;
    }
    if (block.fields !== undefined && !isRecord(block.fields)) return false;
    if (!addConnection(block.next)) return false;
    if (block.inputs !== undefined) {
      if (!isRecord(block.inputs)) return false;
      const hasBody = block.type === islandBlockTypes.repeat || block.type === islandBlockTypes.if || block.type === islandBlockTypes.ifElse;
      for (const [input, state] of Object.entries(block.inputs)) {
        const allowed = input === 'DO' && hasBody || input === 'ELSE' && block.type === islandBlockTypes.ifElse;
        if (!allowed || !addConnection(state)) return false;
      }
    }
  }

  return hasStart;
}

export function readWorkspaceDraft(key: string, starter: string): Snapshot | null {
  try {
    const raw = window.localStorage.getItem(prefix + key);
    if (!raw) return null;
    const draft: unknown = JSON.parse(raw);
    if (!isRecord(draft) || draft.starter !== starter || !isRecord(draft.workspace)) return null;
    const blocks = draft.workspace.blocks;
    if (!isRecord(blocks) || !Array.isArray(blocks.blocks)) return null;
    if (!hasValidBlockTree(blocks.blocks)) return null;
    return draft.workspace;
  } catch {
    return null;
  }
}

export function writeWorkspaceDraft(key: string, starter: string, workspace: Snapshot) {
  try {
    window.localStorage.setItem(prefix + key, JSON.stringify({ starter, workspace }));
  } catch {
    // The editor still works without local storage.
  }
}

export function clearWorkspaceDraft(key: string) {
  try {
    window.localStorage.removeItem(prefix + key);
  } catch {
    // The editor can always reset in memory.
  }
}
