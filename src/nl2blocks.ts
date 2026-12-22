import { meetsGoal2D, runProgram2D, type Block, type GridGoal, type GridScene, type SensorCondition } from './engine2d.ts';

export type CoCreateMode = 'scaffold' | 'direct';

export interface CoCreateResult {
  source: 'local' | 'model';
  blocks: Block[];
  message: string;
  plantedBug: string | null;
  verified: boolean;
}

const cnNums: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8 };

function extractCount(text: string, fallback = 1): number {
  const digit = text.match(/(\d+)/);
  if (digit) return Math.max(1, Math.min(8, Number(digit[1])));
  for (const [k, v] of Object.entries(cnNums)) {
    if (text.includes(k)) return v;
  }
  return fallback;
}

function parseSensor(text: string): SensorCondition | null {
  if (/果冻池|水洼|积水/.test(text)) return 'front-puddle';
  if (/陨石|石头|石块|障碍|挡路/.test(text)) return 'front-blocked';
  if (/蓝莓|蓝/.test(text)) return 'on-blue';
  if (/蜜桃|橙/.test(text)) return 'on-orange';
  if (/糖果星|星星|宝物/.test(text)) return 'on-star';
  if (/彩虹钥匙|金?钥匙/.test(text)) return 'has-key';
  if (/星光灯|魔法灯|灯/.test(text)) return 'on-lamp';
  return null;
}

/** Parses one or more atomic actions from a Chinese phrase while preserving exact spoken order. */
function parseAtomic(clause: string, nextId: () => string): Block[] {
  const matches: Array<{ index: number; block: Block }> = [];
  const patterns: Array<{ regex: RegExp; make: (m: RegExpExecArray) => Block }> = [
    { regex: /(?:跳过|跨过|跳|跨)(?:果冻池|水洼|积水)?/g, make: () => ({ id: nextId(), kind: 'jump' }) },
    {
      regex: /(?:前进|往前走|往前|直走|走)\s*([0-9一两二三四五六])?\s*[格步]?/g,
      make: m => ({ id: nextId(), kind: 'move', distance: Math.min(6, m[1] ? extractCount(m[1], 1) : 1) }),
    },
    { regex: /左转|向左转?/g, make: () => ({ id: nextId(), kind: 'turn', direction: 'left' }) },
    { regex: /右转|向右转?/g, make: () => ({ id: nextId(), kind: 'turn', direction: 'right' }) },
    { regex: /点亮(?:魔法|星光)?灯|点灯|亮灯/g, make: () => ({ id: nextId(), kind: 'light' }) },
    { regex: /(?:收集|拿走|拿起|捡起|摘下|拿|捡|收|摘)(?:彩虹钥匙|金?钥匙|糖果星|星星|宝物|物品)?/g, make: () => ({ id: nextId(), kind: 'collect' }) },
  ];

  // Track covered spans so overlapping words don't emit duplicates
  const taken: Array<[number, number]> = [];
  const rawHits: Array<{ start: number; end: number; block: Block }> = [];
  for (const { regex, make } of patterns) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(clause)) !== null) {
      if (!m[0]) break;
      rawHits.push({ start: m.index, end: m.index + m[0].length, block: make(m) });
    }
  }
  rawHits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  for (const hit of rawHits) {
    if (taken.some(([s, e]) => hit.start < e && hit.end > s)) continue;
    taken.push([hit.start, hit.end]);
    matches.push({ index: hit.start, block: hit.block });
  }
  matches.sort((a, b) => a.index - b.index);
  return matches.map(m => m.block);
}

/**
 * Deterministic Chinese Natural Language → 2D Blockly AST parser (offline fallback + quick prototyping).
 */
export function parseChineseToBlocks(idea: string): Block[] {
  let seq = 0;
  const nextId = () => `nl-${++seq}`;
  const cleaned = idea.trim().replace(/[。！!？?]/g, '，');
  if (!cleaned) return [];

  const blocks: Block[] = [];
  const repeatMatch = cleaned.match(/(.*?)(?:再|然后)?(?:重复|循环)\s*([0-9一两二三四五六七八]+)\s*[次遍轮]([：:])?[，,\s]*(.+)/);
  if (repeatMatch) {
    const [, before, rawCount, hasColon, after] = repeatMatch;
    if (before.trim()) blocks.push(...parseSequence(before, nextId));
    const count = Math.min(8, extractCount(rawCount, 2));
    // If the user used a colon ("重复 4 次：..."), only "最后" ends the loop; otherwise "，然后" or "最后" ends the loop.
    const splitter = hasColon ? /[，,\s]*最后[，,\s]*/ : /[，,\s]*(?:最后|然后)[，,\s]*/;
    const parts = after.split(splitter);
    const bodyText = parts[0] ?? '';
    const tailText = parts.slice(1).join('，');
    const body = parseSequence(bodyText, nextId);
    if (body.length > 0) blocks.push({ id: nextId(), kind: 'repeat', count, body });
    if (tailText.trim()) blocks.push(...parseSequence(tailText, nextId));
    return blocks;
  }

  return parseSequence(cleaned, nextId);
}

function parseSequence(text: string, nextId: () => string): Block[] {
  const segments = text.split(/[，,、；;]|然后|接着|并(?:且)?/).map(s => s.trim()).filter(Boolean);
  const out: Block[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    let seg = segments[i];
    // Handle inline conditional attached to preceding action, e.g. "走 1 格遇蓝砖点灯"
    const condIdx = seg.search(/如果|遇到|遇|看到|踩到/);
    if (condIdx > 0) {
      out.push(...parseAtomic(seg.slice(0, condIdx), nextId));
      seg = seg.slice(condIdx);
    }
    if (/^(?:如果|遇到|遇|看到|踩到)/.test(seg)) {
      const cond = parseSensor(seg) ?? 'on-blue';
      const elseSplit = seg.split(/否则|不然/);
      const yesPart = elseSplit[0].replace(/^(?:如果|遇到|遇|看到|踩到)(?:前方有|脚下是|脚下有|手里有)?(?:果冻池|水洼|积水|陨石|石头|石块|障碍|蓝莓能量板|蓝莓|蓝砖|蓝色|蜜桃能量板|蜜桃|橙砖|橙色|糖果星|星星|宝物|彩虹钥匙|金钥匙|钥匙|星光灯|魔法灯|路灯|灯)?(?:就|则)?/, '');
      const yes = parseAtomic(yesPart, nextId);
      let no: Block[] | null = null;
      if (elseSplit[1]) {
        no = parseAtomic(elseSplit[1], nextId);
      } else if (segments[i + 1] && /^(?:否则|不然)/.test(segments[i + 1])) {
        no = parseAtomic(segments[i + 1].replace(/^(?:否则|不然)/, ''), nextId);
        i += 1;
      }
      out.push({ id: nextId(), kind: 'if', condition: cond, yes: yes.length ? yes : [{ id: nextId(), kind: 'light' }], no });
      continue;
    }
    out.push(...parseAtomic(seg, nextId));
  }
  return out;
}

/**
 * Intentionally injects ONE playful, teachable micro-bug into a block tree for "队长共创模式",
 * so kids actively test, observe, and debug instead of getting a free answer!
 */
function plantTeachingBug(blocks: Block[]): Block[] | null {
  const copy: Block[] = structuredClone(blocks);

  for (const b of copy) {
    if (b.kind === 'repeat' && b.count >= 2) {
      b.count -= 1;
      return copy;
    }
  }
  for (const b of copy) {
    if (b.kind === 'move' && b.distance >= 2) {
      b.distance -= 1;
      return copy;
    }
  }
  if (copy.length >= 2) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
    return copy;
  }
  return null;
}

export function localCoCreate(
  idea: string,
  mode: CoCreateMode,
  scene: GridScene,
  goal: GridGoal,
): CoCreateResult {
  const parsed = parseChineseToBlocks(idea);
  if (parsed.length === 0) {
    return {
      source: 'local',
      blocks: [],
      message: '再说一个具体动作试试，比如「前进一格，再点灯」。',
      plantedBug: null,
      verified: false,
    };
  }
  if (mode === 'scaffold' && meetsGoal2D(runProgram2D(parsed, scene), goal)) {
    const blocks = plantTeachingBug(parsed);
    if (blocks && !meetsGoal2D(runProgram2D(blocks, scene), goal)) {
      return {
        source: 'local',
        blocks,
        message: '我给积木留了一处小破绽。先猜结果，再让布丁跑一遍。',
        plantedBug: '本地试跑确认这套积木有一处需要修',
        verified: true,
      };
    }
  }
  return {
    source: 'local',
    blocks: parsed,
    message: '积木搭好了，先看看跟你的想法一不一样。',
    plantedBug: null,
    verified: true,
  };
}
