import { coordKey, type GridScene, type GridTile } from './engine2d.ts';

export interface StudioDraft {
  title: string;
  scene: GridScene;
}

export const studioTitleMaxLength = 14;

const storageKey = 'block-detective-studio-draft';
const version = 1;
const tileFlags = ['rock', 'puddle', 'lamp', 'star', 'key', 'gate', 'goal'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntWithin(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function parseScene(value: unknown): GridScene | null {
  if (!isRecord(value)) return null;
  const { cols, rows, start, tiles } = value;
  if (!isIntWithin(cols, 4, 7) || !isIntWithin(rows, 4, 6) || !isRecord(start)) return null;
  if (!isIntWithin(start.x, 0, cols - 1) || !isIntWithin(start.y, 0, rows - 1)) return null;
  const { x, y, dir } = start;
  if (dir !== 'N' && dir !== 'E' && dir !== 'S' && dir !== 'W') return null;
  if (!Array.isArray(tiles) || tiles.length > cols * rows) return null;

  const seen = new Set<string>();
  const parsedTiles: GridTile[] = [];
  for (const item of tiles) {
    if (!isRecord(item) || !isIntWithin(item.x, 0, cols - 1) || !isIntWithin(item.y, 0, rows - 1)) return null;
    const key = coordKey(item.x, item.y);
    if (seen.has(key)) return null;
    seen.add(key);

    const tile: GridTile = { x: item.x, y: item.y };
    for (const flag of tileFlags) {
      const value = item[flag];
      if (value === undefined) continue;
      if (typeof value !== 'boolean') return null;
      tile[flag] = value;
    }
    if (item.color !== undefined) {
      if (item.color !== 'blue' && item.color !== 'orange') return null;
      tile.color = item.color;
    }
    if (item.portal !== undefined) {
      if (item.portal !== 'A' && item.portal !== 'B') return null;
      tile.portal = item.portal;
    }
    if (tile.x === x && tile.y === y && (tile.rock || tile.puddle || tile.gate)) return null;
    parsedTiles.push(tile);
  }
  return { cols, rows, start: { x, y, dir }, tiles: parsedTiles };
}

export function readStudioDraft(storage?: Pick<Storage, 'getItem'>): StudioDraft | null {
  try {
    const raw: unknown = JSON.parse((storage ?? window.localStorage).getItem(storageKey) ?? 'null');
    if (!isRecord(raw) || raw.version !== version || typeof raw.title !== 'string' || raw.title.length > studioTitleMaxLength) return null;
    const scene = parseScene(raw.scene);
    return scene ? { title: raw.title, scene } : null;
  } catch {
    return null;
  }
}

export function writeStudioDraft(draft: StudioDraft, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    (storage ?? window.localStorage).setItem(storageKey, JSON.stringify({ version, ...draft }));
    return true;
  } catch {
    return false;
  }
}
