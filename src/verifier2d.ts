import {
  countBlocks2D, meetsGoal2D, runProgram2D,
  type Block, type Dir, type GridGoal, type GridScene, type GridTile, type SensorCondition,
} from './engine2d.ts';
import type { ChapterId, IslandCase } from './cases.ts';

export type StoryThemeFocus = 'loop-corner' | 'sensor-lamp' | 'key-gate' | 'portal-adventure';

export type Verify2DResult =
  | { valid: true; islandCase: IslandCase; checks: string[] }
  | { valid: false; reason: string };

const validDirs = new Set<Dir>(['N', 'E', 'S', 'W']);
const validSensors = new Set<SensorCondition>([
  'front-blocked', 'front-puddle', 'on-blue', 'on-orange', 'on-lamp', 'on-star', 'has-key',
]);

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

export function sanitizeBlocks2D(raw: unknown, prefix: string, counter = { n: 0 }, depth = 0): Block[] | null {
  if (!Array.isArray(raw) || depth > 4 || raw.length > 14) return null;
  const out: Block[] = [];
  for (const item of raw) {
    if (!isObj(item) || typeof item.kind !== 'string') return null;
    counter.n += 1;
    if (counter.n > 28) return null;
    const id = typeof item.id === 'string' && item.id.trim().length > 0 && item.id.length <= 32
      ? item.id.trim() : `${prefix}-${counter.n}`;
    if (item.kind === 'move') {
      if (!isInt(item.distance, 1, 6)) return null;
      out.push({ id, kind: 'move', distance: item.distance });
    } else if (item.kind === 'jump' || item.kind === 'light' || item.kind === 'collect') {
      out.push({ id, kind: item.kind });
    } else if (item.kind === 'turn') {
      if (item.direction !== 'left' && item.direction !== 'right') return null;
      out.push({ id, kind: 'turn', direction: item.direction });
    } else if (item.kind === 'repeat') {
      if (!isInt(item.count, 1, 8)) return null;
      const body = sanitizeBlocks2D(item.body, prefix, counter, depth + 1);
      if (!body || body.length === 0) return null;
      out.push({ id, kind: 'repeat', count: item.count, body });
    } else if (item.kind === 'if') {
      if (typeof item.condition !== 'string' || !validSensors.has(item.condition as SensorCondition)) return null;
      const yes = sanitizeBlocks2D(item.yes, prefix, counter, depth + 1);
      if (!yes) return null;
      let no: Block[] | null = null;
      if (item.no !== undefined && item.no !== null) {
        const parsedNo = sanitizeBlocks2D(item.no, prefix, counter, depth + 1);
        if (!parsedNo) return null;
        no = parsedNo;
      }
      out.push({ id, kind: 'if', condition: item.condition as SensorCondition, yes, no });
    } else {
      return null;
    }
  }
  return out;
}

function sanitizeScene2D(raw: unknown): GridScene | null {
  if (!isObj(raw) || !isInt(raw.cols, 4, 7) || !isInt(raw.rows, 4, 6) || !isObj(raw.start)) return null;
  if (!isInt(raw.start.x, 0, raw.cols - 1) || !isInt(raw.start.y, 0, raw.rows - 1)) return null;
  if (typeof raw.start.dir !== 'string' || !validDirs.has(raw.start.dir as Dir)) return null;
  if (!Array.isArray(raw.tiles) || raw.tiles.length > raw.cols * raw.rows) return null;

  const seen = new Set<string>();
  const tiles: GridTile[] = [];
  for (const item of raw.tiles) {
    if (!isObj(item) || !isInt(item.x, 0, raw.cols - 1) || !isInt(item.y, 0, raw.rows - 1)) return null;
    const k = `${item.x},${item.y}`;
    if (seen.has(k)) return null;
    seen.add(k);
    const tile: GridTile = { x: item.x, y: item.y };
    if (item.rock === true) tile.rock = true;
    if (item.puddle === true) tile.puddle = true;
    if (item.color === 'blue' || item.color === 'orange') tile.color = item.color;
    if (item.lamp === true) tile.lamp = true;
    if (item.star === true) tile.star = true;
    if (item.key === true) tile.key = true;
    if (item.gate === true) tile.gate = true;
    if (item.portal === 'A' || item.portal === 'B') tile.portal = item.portal;
    if (item.goal === true) tile.goal = true;
    tiles.push(tile);
  }
  return {
    cols: raw.cols,
    rows: raw.rows,
    start: { x: raw.start.x, y: raw.start.y, dir: raw.start.dir as Dir },
    tiles,
  };
}

function sanitizeGoal2D(raw: unknown): GridGoal | null {
  if (!isObj(raw)) return null;
  const goal: GridGoal = {};
  if (typeof raw.pos === 'string' && /^\d+,\d+$/.test(raw.pos)) goal.pos = raw.pos;
  if (Array.isArray(raw.lit) && raw.lit.every(v => typeof v === 'string' && /^\d+,\d+$/.test(v))) {
    goal.lit = [...new Set(raw.lit as string[])];
  }
  if (Array.isArray(raw.collected) && raw.collected.every(v => typeof v === 'string' && /^\d+,\d+$/.test(v))) {
    goal.collected = [...new Set(raw.collected as string[])];
  }
  if (!goal.pos && !goal.lit && !goal.collected) return null;
  return goal;
}

export function verify2DCase(raw: unknown, idSuffix = String(Date.now())): Verify2DResult {
  if (!isObj(raw)) return { valid: false, reason: 'JSON 顶层必须是对象' };
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 18) : '';
  const goalText = typeof raw.goalText === 'string' ? raw.goalText.trim().slice(0, 90) : '';
  if (!title || !goalText) return { valid: false, reason: '缺少案卷标题或目标描述' };

  const scene = sanitizeScene2D(raw.scene);
  if (!scene) return { valid: false, reason: '2D 场景地图结构不合法' };
  const goal = sanitizeGoal2D(raw.goal);
  if (!goal) return { valid: false, reason: '目标条件结构不合法' };

  const rawStarter = raw.starter === undefined ? [] : sanitizeBlocks2D(raw.starter, `ai-${idSuffix}-p`);
  const solution = sanitizeBlocks2D(raw.solution, `ai-${idSuffix}-s`);
  if (!rawStarter) return { valid: false, reason: '初始积木结构不合法' };
  if (!solution || solution.length === 0) return { valid: false, reason: '参考修复积木为空或不合法' };

  if (rawStarter.length > 0) {
    const starterRun = runProgram2D(rawStarter, scene);
    if (starterRun.frames.length >= 160) return { valid: false, reason: '初始积木触发了无限循环上限' };
    if (meetsGoal2D(starterRun, goal)) return { valid: false, reason: '初始故障积木直接通关了，缺少待修复点' };
  }
  if (meetsGoal2D(runProgram2D([], scene), goal)) return { valid: false, reason: '空程序已满足目标，关卡无效' };

  const solRun = runProgram2D(solution, scene);
  if (!meetsGoal2D(solRun, goal)) return { valid: false, reason: '参考修复方案无法在 2D 引擎中通过验收' };

  const chapter: ChapterId = raw.chapter === 'sequence' || raw.chapter === 'loop' || raw.chapter === 'sensor' || raw.chapter === 'mastery'
    ? raw.chapter : 'mastery';
  const storyOpening = typeof raw.story === 'string' && raw.story.trim()
    ? raw.story.trim().slice(0, 100)
    : '糖果星球深处传来了新求助，快用积木和想法帮帮布丁吧！';
  const epilogueText = typeof raw.epilogue === 'string' && raw.epilogue.trim()
    ? raw.epilogue.trim().slice(0, 100)
    : '精彩绝伦！你又一次修复了糖果星球的新机关！';

  const checks = [
    '2D 网格地图与积木语法校验通过',
    '2D 确定性引擎确认：初始关卡存在真实故障',
    `2D 确定性引擎确认：参考解法在 ${solRun.frames.length} 步内精确通关`,
  ];

  const islandCase: IslandCase = {
    id: `ai-case-${idSuffix}`,
    chapter,
    chapterLabel: '星宝队长续写',
    title,
    landmark: typeof raw.landmark === 'string' && raw.landmark.trim() ? raw.landmark.trim().slice(0, 12) : '糖果新星球',
    badge: '星球创想徽章',
    unlock: 'full',
    parBlocks: Math.max(3, countBlocks2D(solution)),
    pin: { x: 82, y: 66 },
    goalText,
    hintIdea: typeof raw.hintIdea === 'string' && raw.hintIdea.trim() ? raw.hintIdea.trim().slice(0, 60) : goalText,
    intro: [
      { speaker: 'owl', name: '星宝队长（AI 导演）', text: storyOpening },
      { speaker: 'rover', name: '布丁', text: '收到任务！你可以直接告诉我思路，让我帮你搭积木试试看！' },
    ],
    epilogue: [
      { speaker: 'owl', name: '星宝队长（AI 导演）', text: epilogueText },
    ],
    sceneName: typeof raw.sceneName === 'string' && raw.sceneName.trim() ? raw.sceneName.trim().slice(0, 18) : 'AI 糖果秘境',
    scene,
    goal,
    starter: [],
    solution,
    custom: true,
    verificationNotes: checks,
  };
  return { valid: true, islandCase, checks };
}

export function generateLocal2DCase(focus: StoryThemeFocus, seed = Date.now()): Verify2DResult {
  const templates: Record<StoryThemeFocus, Record<string, unknown>> = {
    'loop-corner': {
      title: '糖果拐角灯阵',
      landmark: '拐角糖果径',
      chapter: 'loop',
      story: '糖果节快到了，拐角糖果径两边的星光灯还没全亮，帮布丁沿着拐角把 4 盏灯全点亮吧！',
      epilogue: '哇，整条拐角糖果径暖洋洋的，糖果舞会可以开场啦！',
      goalText: '点亮 (2,4)、(3,4) 和 (3,3)、(3,2) 共 4 盏星光灯！',
      hintIdea: '重复 2 次前进 1 格并点灯，然后左转，再重复 2 次前进 1 格并点灯',
      sceneName: '糖果拐角路',
      scene: {
        cols: 6, rows: 5, start: { x: 0, y: 3, dir: 'E' },
        tiles: [
          { x: 1, y: 3, lamp: true }, { x: 2, y: 3, lamp: true },
          { x: 2, y: 2, lamp: true }, { x: 2, y: 1, lamp: true, goal: true },
          { x: 1, y: 2, rock: true }, { x: 3, y: 3, rock: true },
        ],
      },
      goal: { lit: ['1,3', '2,3', '2,2', '2,1'] },
      starter: [
        { id: 'lc-r1', kind: 'repeat', count: 2, body: [{ id: 'lc-m1', kind: 'move', distance: 1 }, { id: 'lc-l1', kind: 'light' }] },
        { id: 'lc-t', kind: 'turn', direction: 'right' },
        { id: 'lc-r2', kind: 'repeat', count: 2, body: [{ id: 'lc-m2', kind: 'move', distance: 1 }, { id: 'lc-l2', kind: 'light' }] },
      ],
      solution: [
        { id: 'lc-r1', kind: 'repeat', count: 2, body: [{ id: 'lc-m1', kind: 'move', distance: 1 }, { id: 'lc-l1', kind: 'light' }] },
        { id: 'lc-t', kind: 'turn', direction: 'left' },
        { id: 'lc-r2', kind: 'repeat', count: 2, body: [{ id: 'lc-m2', kind: 'move', distance: 1 }, { id: 'lc-l2', kind: 'light' }] },
      ],
    },
    'sensor-lamp': {
      title: '能量板巡逻',
      landmark: '彩虹长廊',
      chapter: 'sensor',
      story: '彩虹长廊里铺着蓝莓和蜜桃能量板，只有蜜桃板需要点亮暖灯，别点错了哦！',
      epilogue: '蜜桃色暖灯全部亮起，彩虹长廊闪闪发光！',
      goalText: '走到 (5,3)，只点亮蜜桃能量板上的 2 盏星光灯！',
      hintIdea: '重复 4 次：前进 1 格，如果脚下是蜜桃能量板就点灯',
      sceneName: '彩虹能量长廊',
      scene: {
        cols: 6, rows: 5, start: { x: 0, y: 2, dir: 'E' },
        tiles: [
          { x: 1, y: 2, color: 'blue' }, { x: 2, y: 2, color: 'orange', lamp: true },
          { x: 3, y: 2, color: 'blue' }, { x: 4, y: 2, color: 'orange', lamp: true, goal: true },
          { x: 2, y: 1, rock: true }, { x: 3, y: 3, rock: true },
        ],
      },
      goal: { pos: '4,2', lit: ['2,2', '4,2'] },
      starter: [
        {
          id: 'sl-r', kind: 'repeat', count: 4, body: [
            { id: 'sl-m', kind: 'move', distance: 1 },
            { id: 'sl-if', kind: 'if', condition: 'on-blue', yes: [{ id: 'sl-l', kind: 'light' }], no: null },
          ],
        },
      ],
      solution: [
        {
          id: 'sl-r', kind: 'repeat', count: 4, body: [
            { id: 'sl-m', kind: 'move', distance: 1 },
            { id: 'sl-if', kind: 'if', condition: 'on-orange', yes: [{ id: 'sl-l', kind: 'light' }], no: null },
          ],
        },
      ],
    },
    'key-gate': {
      title: '彩虹钥匙密室',
      landmark: '彩虹钥匙站',
      chapter: 'sensor',
      story: '古树屋的宝箱被彩虹闸门锁住了，先跨过果冻池捡彩虹钥匙，再开闸门拿走糖果星！',
      epilogue: '彩虹闸门敞开，糖果星重见天日！',
      goalText: '跳过果冻池拿彩虹钥匙，穿过彩虹闸门并收下糖果星！',
      hintIdea: '跳过果冻池，收集彩虹钥匙，前进 2 格收集糖果星',
      sceneName: '彩虹钥匙密室',
      scene: {
        cols: 6, rows: 5, start: { x: 0, y: 2, dir: 'E' },
        tiles: [
          { x: 1, y: 2, puddle: true }, { x: 2, y: 2, key: true },
          { x: 3, y: 2, gate: true }, { x: 4, y: 2, star: true, goal: true },
          { x: 2, y: 1, rock: true }, { x: 3, y: 3, rock: true },
        ],
      },
      goal: { collected: ['2,2', '4,2'] },
      starter: [
        { id: 'kg-m1', kind: 'move', distance: 1 },
        { id: 'kg-c1', kind: 'collect' },
        { id: 'kg-m2', kind: 'move', distance: 2 },
        { id: 'kg-c2', kind: 'collect' },
      ],
      solution: [
        { id: 'kg-j', kind: 'jump' },
        { id: 'kg-c1', kind: 'collect' },
        { id: 'kg-m2', kind: 'move', distance: 2 },
        { id: 'kg-c2', kind: 'collect' },
      ],
    },
    'portal-adventure': {
      title: '星环泡泡大冒险',
      landmark: '星环祭坛',
      chapter: 'mastery',
      story: '石壁把祭坛隔成上下两层，踩进粉色星际泡泡飞到上层，点亮蓝莓灯再摘下糖果星！',
      epilogue: '穿越星环星际泡泡成功！你真是糖果星球最棒的小工程师！',
      goalText: '走进星际泡泡飞到上层，点亮两盏蓝莓灯并收集糖果星！',
      hintIdea: '前进 2 格进星际泡泡，再重复 3 次往前走遇蓝莓板点灯，最后收糖果星',
      sceneName: '双层星环台',
      scene: {
        cols: 6, rows: 5, start: { x: 0, y: 4, dir: 'E' },
        tiles: [
          { x: 2, y: 4, portal: 'A' },
          { x: 0, y: 2, rock: true }, { x: 1, y: 2, rock: true }, { x: 2, y: 2, rock: true },
          { x: 3, y: 2, rock: true }, { x: 4, y: 2, rock: true }, { x: 5, y: 2, rock: true },
          { x: 1, y: 1, portal: 'A' },
          { x: 2, y: 1, color: 'blue', lamp: true },
          { x: 3, y: 1, color: 'orange' },
          { x: 4, y: 1, color: 'blue', lamp: true, star: true, goal: true },
        ],
      },
      goal: { lit: ['2,1', '4,1'], collected: ['4,1'] },
      starter: [
        { id: 'pa-m1', kind: 'move', distance: 2 },
        {
          id: 'pa-r', kind: 'repeat', count: 2, body: [
            { id: 'pa-s', kind: 'move', distance: 1 },
            { id: 'pa-if', kind: 'if', condition: 'on-blue', yes: [{ id: 'pa-l', kind: 'light' }], no: null },
          ],
        },
        { id: 'pa-c', kind: 'collect' },
      ],
      solution: [
        { id: 'pa-m1', kind: 'move', distance: 2 },
        {
          id: 'pa-r', kind: 'repeat', count: 3, body: [
            { id: 'pa-s', kind: 'move', distance: 1 },
            { id: 'pa-if', kind: 'if', condition: 'on-blue', yes: [{ id: 'pa-l', kind: 'light' }], no: null },
          ],
        },
        { id: 'pa-c', kind: 'collect' },
      ],
    },
  };
  return verify2DCase(templates[focus], `${focus}-${seed}`);
}
