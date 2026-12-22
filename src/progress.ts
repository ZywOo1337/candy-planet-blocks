import type { IslandCase } from './cases.ts';

export interface CaseRecord {
  attempts: number;
  stars: number; // 1..3 based on code elegance & solving
  usedCoCreate: boolean;
  usedNarrate: boolean;
  explained?: boolean;
  solvedAt: number;
}

export interface AdventureProgress {
  done: Record<string, CaseRecord>;
  customCases: IslandCase[];
  coCreateCount: number;
  bugsCaught: number;
  studioCreated: number;
}

const KEY = 'block-detective-isle-v2';

export function readProgress(): AdventureProgress {
  const empty: AdventureProgress = { done: {}, customCases: [], coCreateCount: 0, bugsCaught: 0, studioCreated: 0 };
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<AdventureProgress> | null;
    if (!raw || typeof raw !== 'object') return empty;
    const done: Record<string, CaseRecord> = {};
    if (raw.done && typeof raw.done === 'object') {
      for (const [id, rec] of Object.entries(raw.done)) {
        if (rec && typeof rec === 'object') {
          done[id] = {
            attempts: typeof rec.attempts === 'number' ? rec.attempts : 1,
            stars: typeof rec.stars === 'number' ? rec.stars : 2,
            usedCoCreate: Boolean(rec.usedCoCreate),
            usedNarrate: Boolean(rec.usedNarrate),
            explained: rec.explained === true,
            solvedAt: typeof rec.solvedAt === 'number' ? rec.solvedAt : Date.now(),
          };
        }
      }
    }
    return {
      done,
      customCases: Array.isArray(raw.customCases) ? raw.customCases.slice(0, 8) : [],
      coCreateCount: typeof raw.coCreateCount === 'number' ? raw.coCreateCount : 0,
      bugsCaught: typeof raw.bugsCaught === 'number' ? raw.bugsCaught : 0,
      studioCreated: typeof raw.studioCreated === 'number' ? raw.studioCreated : 0,
    };
  } catch {
    return empty;
  }
}

export function saveProgress(progress: AdventureProgress) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors.
  }
}
