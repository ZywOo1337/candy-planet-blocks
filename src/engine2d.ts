export type Dir = 'N' | 'E' | 'S' | 'W';
export type TurnDir = 'left' | 'right';
export type SensorCondition =
  | 'front-blocked'
  | 'front-puddle'
  | 'on-blue'
  | 'on-orange'
  | 'on-lamp'
  | 'on-star'
  | 'has-key';

export type Block =
  | { id: string; kind: 'move'; distance: number }
  | { id: string; kind: 'jump' }
  | { id: string; kind: 'turn'; direction: TurnDir }
  | { id: string; kind: 'light' }
  | { id: string; kind: 'collect' }
  | { id: string; kind: 'repeat'; count: number; body: Block[] }
  | { id: string; kind: 'if'; condition: SensorCondition; yes: Block[]; no: Block[] | null };

export interface GridTile {
  x: number;
  y: number;
  rock?: boolean;
  puddle?: boolean;
  color?: 'blue' | 'orange';
  lamp?: boolean;
  star?: boolean;
  key?: boolean;
  gate?: boolean;
  portal?: 'A' | 'B';
  goal?: boolean;
}

export interface GridScene {
  cols: number;
  rows: number;
  start: { x: number; y: number; dir: Dir };
  tiles: GridTile[];
}

export interface GridGoal {
  pos?: string;
  lit?: string[];
  collected?: string[];
}

export interface RoverState {
  x: number;
  y: number;
  dir: Dir;
  lit: string[];
  collected: string[];
  hasKey: boolean;
  blocked: boolean;
  teleported: boolean;
}

export type FrameEvent =
  | 'move'
  | 'jump'
  | 'turn'
  | 'light'
  | 'collect'
  | 'key'
  | 'portal'
  | 'repeat'
  | 'if'
  | 'bump'
  | 'puddle'
  | 'gate';

export interface Frame {
  blockId: string;
  event: FrameEvent;
  round: number | null;
  match: boolean | null;
  state: RoverState;
  description: string;
}

export interface Run2D {
  initial: RoverState;
  frames: Frame[];
  final: RoverState;
  issue: string | null;
}

export const coordKey = (x: number, y: number) => `${x},${y}`;

export const dirVectors: Record<Dir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export const dirLabels: Record<Dir, string> = {
  N: '北（上）',
  E: '东（右）',
  S: '南（下）',
  W: '西（左）',
};

export const sensorLabels: Record<SensorCondition, string> = {
  'front-blocked': '前方有陨石',
  'front-puddle': '前方有果冻池',
  'on-blue': '脚下是蓝莓能量板',
  'on-orange': '脚下是蜜桃能量板',
  'on-lamp': '脚下有星光灯',
  'on-star': '脚下有糖果星',
  'has-key': '手里有彩虹钥匙',
};

const sensorPython: Record<SensorCondition, string> = {
  'front-blocked': 'rover.front_blocked()',
  'front-puddle': 'rover.front_puddle()',
  'on-blue': 'rover.on_tile("blue")',
  'on-orange': 'rover.on_tile("orange")',
  'on-lamp': 'rover.on_lamp()',
  'on-star': 'rover.on_star()',
  'has-key': 'rover.has_key()',
};

const leftOrder: Record<Dir, Dir> = { N: 'W', W: 'S', S: 'E', E: 'N' };
const rightOrder: Record<Dir, Dir> = { N: 'E', E: 'S', S: 'W', W: 'N' };

function cloneState(s: RoverState): RoverState {
  return { ...s, lit: [...s.lit], collected: [...s.collected] };
}

function sameSet(actual: string[], expected: string[]): boolean {
  return actual.length === expected.length && expected.every(k => actual.includes(k));
}

const MAX_FRAMES = 160;
const MAX_DEPTH = 10;

export function runProgram2D(program: Block[], scene: GridScene): Run2D {
  const state: RoverState = {
    x: scene.start.x,
    y: scene.start.y,
    dir: scene.start.dir,
    lit: [],
    collected: [],
    hasKey: false,
    blocked: false,
    teleported: false,
  };
  const initial = cloneState(state);
  const frames: Frame[] = [];
  const tileMap = new Map<string, GridTile>();
  const portals = new Map<string, GridTile[]>();
  for (const t of scene.tiles) {
    const key = coordKey(t.x, t.y);
    tileMap.set(key, t);
    if (t.portal) {
      const list = portals.get(t.portal) ?? [];
      list.push(t);
      portals.set(t.portal, list);
    }
  }
  let issue: string | null = null;

  const inBounds = (x: number, y: number) => x >= 0 && x < scene.cols && y >= 0 && y < scene.rows;
  const tileAt = (x: number, y: number) => tileMap.get(coordKey(x, y));

  function checkSensor(cond: SensorCondition): boolean {
    const { dx, dy } = dirVectors[state.dir];
    const nx = state.x + dx;
    const ny = state.y + dy;
    const front = tileAt(nx, ny);
    const here = tileAt(state.x, state.y);
    const hereKey = coordKey(state.x, state.y);
    switch (cond) {
      case 'front-blocked':
        return !inBounds(nx, ny) || Boolean(front?.rock) || Boolean(front?.gate && !state.hasKey);
      case 'front-puddle':
        return Boolean(front?.puddle);
      case 'on-blue':
        return here?.color === 'blue';
      case 'on-orange':
        return here?.color === 'orange';
      case 'on-lamp':
        return Boolean(here?.lamp);
      case 'on-star':
        return Boolean(here?.star && !state.collected.includes(hereKey));
      case 'has-key':
        return state.hasKey;
    }
  }

  function pushFrame(blockId: string, event: FrameEvent, description: string, round: number | null, match: boolean | null = null) {
    frames.push({ blockId, event, round, match, state: cloneState(state), description });
    state.teleported = false;
  }

  function maybeTeleport(blockId: string, round: number | null) {
    const here = tileAt(state.x, state.y);
    if (!here?.portal) return;
    const pair = portals.get(here.portal) ?? [];
    const target = pair.find(p => p.x !== here.x || p.y !== here.y);
    if (!target) return;
    state.x = target.x;
    state.y = target.y;
    state.teleported = true;
    pushFrame(blockId, 'portal', `踩上星际泡泡 ${here.portal}，咻地飞到 (${target.x + 1}, ${target.y + 1})！`, round);
  }

  function execute(blocks: Block[], round: number | null, depth: number) {
    for (const block of blocks) {
      if (issue) return;
      if (depth > MAX_DEPTH || frames.length >= MAX_FRAMES) {
        issue = '积木运行步数太多啦！检查一下是不是循环次数太大了。';
        return;
      }

      if (block.kind === 'turn') {
        state.dir = block.direction === 'left' ? leftOrder[state.dir] : rightOrder[state.dir];
        pushFrame(block.id, 'turn', `${block.direction === 'left' ? '向左转' : '向右转'}，现在面向${dirLabels[state.dir]}。`, round);
        continue;
      }

      if (block.kind === 'move') {
        const steps = Math.max(1, Math.min(6, Math.round(block.distance)));
        const { dx, dy } = dirVectors[state.dir];
        for (let s = 0; s < steps; s += 1) {
          if (issue) return;
          if (frames.length >= MAX_FRAMES) {
            issue = '积木运行步数太多啦！';
            return;
          }
          const nx = state.x + dx;
          const ny = state.y + dy;
          if (!inBounds(nx, ny)) {
            state.blocked = true;
            issue = '布丁飞到星球边界停下来了！试试转向或减少步数。';
            pushFrame(block.id, 'bump', issue, round);
            return;
          }
          const nextTile = tileAt(nx, ny);
          if (nextTile?.rock) {
            state.blocked = true;
            issue = `前方 (${nx + 1}, ${ny + 1}) 有大陨石挡路！试试转向绕开它。`;
            pushFrame(block.id, 'bump', issue, round);
            return;
          }
          if (nextTile?.gate && !state.hasKey) {
            state.blocked = true;
            issue = `彩虹闸门锁着呢！先去捡起彩虹钥匙，闸门才会打开。`;
            pushFrame(block.id, 'gate', issue, round);
            return;
          }
          state.x = nx;
          state.y = ny;
          if (nextTile?.puddle) {
            state.blocked = true;
            issue = `布丁掉进 (${nx + 1}, ${ny + 1}) 的果冻池滑倒了！试试用「跳过果冻池」跨过去。`;
            pushFrame(block.id, 'puddle', issue, round);
            return;
          }
          pushFrame(block.id, 'move', `向前走一步，来到 (${nx + 1}, ${ny + 1})。`, round);
          maybeTeleport(block.id, round);
        }
        continue;
      }

      if (block.kind === 'jump') {
        const { dx, dy } = dirVectors[state.dir];
        const midX = state.x + dx;
        const midY = state.y + dy;
        const landX = state.x + dx * 2;
        const landY = state.y + dy * 2;
        const midTile = tileAt(midX, midY);
        if (!inBounds(landX, landY)) {
          state.blocked = true;
          issue = '跳过头会掉出星球边缘啦！';
          pushFrame(block.id, 'bump', issue, round);
          return;
        }
        if (midTile?.rock || (midTile?.gate && !state.hasKey)) {
          state.blocked = true;
          issue = '前面是高高的陨石或关着的彩虹闸门，跳不过去哦！';
          pushFrame(block.id, 'bump', issue, round);
          return;
        }
        const landTile = tileAt(landX, landY);
        if (landTile?.rock || (landTile?.gate && !state.hasKey)) {
          state.blocked = true;
          issue = `落脚点 (${landX + 1}, ${landY + 1}) 被挡住了，跳不过去！`;
          pushFrame(block.id, 'bump', issue, round);
          return;
        }
        state.x = landX;
        state.y = landY;
        if (landTile?.puddle) {
          state.blocked = true;
          issue = `正好落进 (${landX + 1}, ${landY + 1}) 的果冻池里了！`;
          pushFrame(block.id, 'puddle', issue, round);
          return;
        }
        pushFrame(block.id, 'jump', `纵身一跃跨 2 格，稳稳落到 (${landX + 1}, ${landY + 1})！`, round);
        maybeTeleport(block.id, round);
        continue;
      }

      if (block.kind === 'light') {
        const key = coordKey(state.x, state.y);
        const fresh = !state.lit.includes(key);
        if (fresh) state.lit.push(key);
        pushFrame(
          block.id,
          'light',
          fresh ? `点亮了 (${state.x + 1}, ${state.y + 1}) 的星光灯！` : `(${state.x + 1}, ${state.y + 1}) 的星光灯已经亮着了。`,
          round,
        );
        continue;
      }

      if (block.kind === 'collect') {
        const key = coordKey(state.x, state.y);
        const here = tileAt(state.x, state.y);
        const hasStar = Boolean(here?.star && !state.collected.includes(key));
        const hasKeyItem = Boolean(here?.key && !state.collected.includes(key));
        if (hasKeyItem) {
          state.collected.push(key);
          state.hasKey = true;
          pushFrame(block.id, 'key', `捡起彩虹钥匙！星球上的彩虹闸门咔哒一声打开了！`, round);
        } else if (hasStar) {
          state.collected.push(key);
          pushFrame(block.id, 'collect', `收下 (${state.x + 1}, ${state.y + 1}) 的糖果星！`, round);
        } else {
          pushFrame(block.id, 'collect', `(${state.x + 1}, ${state.y + 1}) 脚下没有可收集的糖果星或彩虹钥匙。`, round);
        }
        continue;
      }

      if (block.kind === 'repeat') {
        const count = Math.max(0, Math.min(8, Math.round(block.count)));
        if (count === 0) {
          pushFrame(block.id, 'repeat', '重复 0 次，跳过里面的积木。', round);
          continue;
        }
        for (let i = 1; i <= count; i += 1) {
          if (issue) return;
          if (frames.length >= MAX_FRAMES) {
            issue = '积木运行步数太多啦！';
            return;
          }
          pushFrame(block.id, 'repeat', `开始第 ${i} 轮重复。`, i);
          execute(block.body, i, depth + 1);
        }
        continue;
      }

      if (block.kind === 'if') {
        const match = checkSensor(block.condition);
        pushFrame(block.id, 'if', `检查「${sensorLabels[block.condition]}」：${match ? '成立！' : '不成立'}`, round, match);
        if (match) execute(block.yes, round, depth + 1);
        else if (block.no !== null) execute(block.no, round, depth + 1);
      }
    }
  }

  execute(program, null, 0);
  return { initial, frames, final: cloneState(state), issue };
}

export function meetsGoal2D(run: Run2D, goal: GridGoal): boolean {
  if (run.issue) return false;
  if (goal.pos !== undefined && coordKey(run.final.x, run.final.y) !== goal.pos) return false;
  if (goal.lit !== undefined && !sameSet(run.final.lit, goal.lit)) return false;
  if (goal.collected !== undefined && !sameSet(run.final.collected, goal.collected)) return false;
  return true;
}

export function countBlocks2D(blocks: Block[]): number {
  let n = 0;
  for (const b of blocks) {
    n += 1;
    if (b.kind === 'repeat') n += countBlocks2D(b.body);
    if (b.kind === 'if') n += countBlocks2D(b.yes) + (b.no ? countBlocks2D(b.no) : 0);
  }
  return n;
}

export interface PythonLine {
  blockId: string;
  code: string;
  indent: number;
}

/** Deterministic Blockly AST → real readable Python compiler with 1:1 blockId sync */
export function compileToPython(blocks: Block[]): PythonLine[] {
  if (blocks.length === 0) return [{ blockId: '', code: '# 拖入积木或说出想法，这里会自动同步 Python 代码', indent: 0 }];
  const lines: PythonLine[] = [];
  function emit(list: Block[], indent: number) {
    for (const b of list) {
      if (b.kind === 'move') lines.push({ blockId: b.id, code: `rover.move(${b.distance})`, indent });
      else if (b.kind === 'jump') lines.push({ blockId: b.id, code: 'rover.jump_puddle()', indent });
      else if (b.kind === 'turn') lines.push({ blockId: b.id, code: b.direction === 'left' ? 'rover.turn_left()' : 'rover.turn_right()', indent });
      else if (b.kind === 'light') lines.push({ blockId: b.id, code: 'rover.light_lamp()', indent });
      else if (b.kind === 'collect') lines.push({ blockId: b.id, code: 'rover.collect()', indent });
      else if (b.kind === 'repeat') {
        lines.push({ blockId: b.id, code: `for round in range(${b.count}):`, indent });
        if (b.body.length) emit(b.body, indent + 1);
        else lines.push({ blockId: b.id, code: 'pass', indent: indent + 1 });
      } else if (b.kind === 'if') {
        lines.push({ blockId: b.id, code: `if ${sensorPython[b.condition]}:`, indent });
        if (b.yes.length) emit(b.yes, indent + 1);
        else lines.push({ blockId: b.id, code: 'pass', indent: indent + 1 });
        if (b.no !== null) {
          lines.push({ blockId: b.id, code: 'else:', indent });
          if (b.no.length) emit(b.no, indent + 1);
          else lines.push({ blockId: b.id, code: 'pass', indent: indent + 1 });
        }
      }
    }
  }
  emit(blocks, 0);
  return lines;
}

export interface RepairFeedback2D {
  title: string;
  message: string;
  cells: string[];
}

export function getFeedback2D(run: Run2D, goal: GridGoal): RepairFeedback2D | null {
  if (meetsGoal2D(run, goal)) return null;
  const posKey = coordKey(run.final.x, run.final.y);
  if (run.issue) {
    return {
      title: run.issue.includes('果冻池') ? '布丁掉进果冻池啦' : run.issue.includes('彩虹闸门') ? '彩虹闸门还没解锁' : '布丁被挡住了',
      message: run.issue,
      cells: [posKey],
    };
  }
  const notes: string[] = [];
  const cells = new Set<string>();
  if (goal.pos && posKey !== goal.pos) {
    const [gx, gy] = goal.pos.split(',').map(Number);
    notes.push(`布丁停在 (${run.final.x + 1}, ${run.final.y + 1})，还需要到达 (${gx + 1}, ${gy + 1})`);
    cells.add(posKey);
    cells.add(goal.pos);
  }
  if (goal.lit) {
    const missing = goal.lit.filter(k => !run.final.lit.includes(k));
    const extra = run.final.lit.filter(k => !goal.lit!.includes(k));
    if (missing.length) {
      notes.push(`还有 ${missing.length} 盏星光灯没点亮`);
      missing.forEach(k => cells.add(k));
    }
    if (extra.length) {
      notes.push(`多点亮了 ${extra.length} 处不需要亮的星光灯`);
      extra.forEach(k => cells.add(k));
    }
  }
  if (goal.collected) {
    const missing = goal.collected.filter(k => !run.final.collected.includes(k));
    if (missing.length) {
      notes.push(`还有 ${missing.length} 件糖果星/彩虹钥匙没收集到`);
      missing.forEach(k => cells.add(k));
    }
  }
  return {
    title: '离修复就差一点点！',
    message: notes.join('；') + '。',
    cells: [...cells],
  };
}

export function formatBlocksForPrompt(blocks: Block[], indent = 0): string {
  const pad = '  '.repeat(indent);
  return blocks.map(b => {
    if (b.kind === 'move') return `${pad}[${b.id}] 前进 ${b.distance} 格`;
    if (b.kind === 'jump') return `${pad}[${b.id}] 跳过果冻池(跨2格)`;
    if (b.kind === 'turn') return `${pad}[${b.id}] ${b.direction === 'left' ? '向左转' : '向右转'}`;
    if (b.kind === 'light') return `${pad}[${b.id}] 点亮星光灯`;
    if (b.kind === 'collect') return `${pad}[${b.id}] 收集物品`;
    if (b.kind === 'repeat') {
      const inner = b.body.length ? '\n' + formatBlocksForPrompt(b.body, indent + 1) : `\n${pad}  (空)`;
      return `${pad}[${b.id}] 重复 ${b.count} 次 {${inner}\n${pad}}`;
    }
    const yes = b.yes.length ? '\n' + formatBlocksForPrompt(b.yes, indent + 1) : `\n${pad}  (空)`;
    if (b.no === null) return `${pad}[${b.id}] 如果「${sensorLabels[b.condition]}」 {${yes}\n${pad}}`;
    const no = b.no.length ? '\n' + formatBlocksForPrompt(b.no, indent + 1) : `\n${pad}  (空)`;
    return `${pad}[${b.id}] 如果「${sensorLabels[b.condition]}」 {${yes}\n${pad}} 否则 {${no}\n${pad}}`;
  }).join('\n');
}

export function narrateProgram(blocks: Block[]): Array<{ blockId: string; text: string }> {
  if (blocks.length === 0) return [{ blockId: '', text: '工作台现在空空的，快对星宝队长说出你的想法，或者拖几块积木进来吧！' }];
  const lines: Array<{ blockId: string; text: string }> = [];
  function walk(list: Block[], prefix: string) {
    for (const b of list) {
      if (b.kind === 'move') lines.push({ blockId: b.id, text: `${prefix}布丁向前走 ${b.distance} 格。` });
      else if (b.kind === 'jump') lines.push({ blockId: b.id, text: `${prefix}布丁纵身一跳，跨过前方 1 格果冻池。` });
      else if (b.kind === 'turn') lines.push({ blockId: b.id, text: `${prefix}布丁原地${b.direction === 'left' ? '向左转弯' : '向右转弯'}。` });
      else if (b.kind === 'light') lines.push({ blockId: b.id, text: `${prefix}布丁点亮脚下的星光灯。` });
      else if (b.kind === 'collect') lines.push({ blockId: b.id, text: `${prefix}布丁弯腰收集脚下的糖果星或彩虹钥匙。` });
      else if (b.kind === 'repeat') {
        lines.push({ blockId: b.id, text: `${prefix}接下来的动作要连续重复 ${b.count} 遍：` });
        walk(b.body, prefix + '  ↳ ');
      } else if (b.kind === 'if') {
        lines.push({ blockId: b.id, text: `${prefix}布丁停下来看一眼：如果「${sensorLabels[b.condition]}」，就执行：` });
        walk(b.yes, prefix + '  ✓ ');
        if (b.no !== null) {
          lines.push({ blockId: b.id, text: `${prefix}  如果不满足，那就改为执行：` });
          walk(b.no, prefix + '  ✗ ');
        }
      }
    }
  }
  walk(blocks, '');
  return lines;
}

export function collectBlockIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  for (const b of blocks) {
    ids.push(b.id);
    if (b.kind === 'repeat') ids.push(...collectBlockIds(b.body));
    if (b.kind === 'if') {
      ids.push(...collectBlockIds(b.yes));
      if (b.no) ids.push(...collectBlockIds(b.no));
    }
  }
  return ids;
}

export type Solve2DResult =
  | { solvable: true; blocks: Block[]; rawActions: number; compressedBlocks: number; summary: string }
  | { solvable: false; reason: string };

type AtomicOp = 'M' | 'J' | 'L' | 'R' | 'LT' | 'CL';

/** Compresses a flat atomic action sequence into clean Blockly blocks (merging consecutive moves & folding loops). */
function compressOpsToBlocks(ops: AtomicOp[]): Block[] {
  let seq = 0;
  const id = () => `ai-sol-${++seq}`;

  function toAtom(op: AtomicOp): Block {
    if (op === 'M') return { id: id(), kind: 'move', distance: 1 };
    if (op === 'J') return { id: id(), kind: 'jump' };
    if (op === 'L') return { id: id(), kind: 'turn', direction: 'left' };
    if (op === 'R') return { id: id(), kind: 'turn', direction: 'right' };
    if (op === 'LT') return { id: id(), kind: 'light' };
    return { id: id(), kind: 'collect' };
  }

  // First merge consecutive M into move(distance) when NOT part of a larger repeating pattern
  const blocks: Block[] = [];
  let i = 0;
  while (i < ops.length) {
    // Try to detect repeating pattern of length 2..5
    let bestLen = 0;
    let bestCount = 0;
    for (let len = 2; len <= 5; len += 1) {
      if (i + len * 2 > ops.length) continue;
      let count = 1;
      while (i + (count + 1) * len <= ops.length && count < 8) {
        let match = true;
        for (let k = 0; k < len; k += 1) {
          if (ops[i + k] !== ops[i + count * len + k]) { match = false; break; }
        }
        if (!match) break;
        count += 1;
      }
      if (count >= 2 && count * len > bestCount * bestLen) {
        bestLen = len;
        bestCount = count;
      }
    }
    if (bestCount >= 2) {
      const bodySlice = ops.slice(i, i + bestLen);
      blocks.push({ id: id(), kind: 'repeat', count: bestCount, body: mergeMoves(bodySlice.map(toAtom)) });
      i += bestCount * bestLen;
      continue;
    }
    // Otherwise merge consecutive M up to 6
    if (ops[i] === 'M') {
      let dist = 1;
      while (i + dist < ops.length && ops[i + dist] === 'M' && dist < 6) dist += 1;
      blocks.push({ id: id(), kind: 'move', distance: dist });
      i += dist;
      continue;
    }
    blocks.push(toAtom(ops[i]));
    i += 1;
  }
  return blocks;
}

function mergeMoves(list: Block[]): Block[] {
  const out: Block[] = [];
  for (const b of list) {
    const prev = out.at(-1);
    if (b.kind === 'move' && prev?.kind === 'move' && prev.distance + b.distance <= 6) {
      prev.distance += b.distance;
    } else {
      out.push(b);
    }
  }
  return out;
}

/**
 * Deterministic 2D State-Space BFS Solver for "考考星宝队长" (Kids' Map Studio)!
 * Finds a guaranteed shortest valid path across rocks, puddles, keys/gates, portals, lamps, and stars.
 */
export function solve2DScene(scene: GridScene, goal: GridGoal): Solve2DResult {
  const tileMap = new Map<string, GridTile>();
  const portals = new Map<string, GridTile[]>();
  for (const t of scene.tiles) {
    tileMap.set(coordKey(t.x, t.y), t);
    if (t.portal) {
      const arr = portals.get(t.portal) ?? [];
      arr.push(t);
      portals.set(t.portal, arr);
    }
  }
  const lamps = goal.lit ?? [];
  const collectibles = goal.collected ?? [];
  const extraKeys = scene.tiles.filter(t => t.key && !collectibles.includes(coordKey(t.x, t.y))).map(t => coordKey(t.x, t.y));
  const allCollect = [...collectibles, ...extraKeys];
  if (lamps.length > 8 || allCollect.length > 8) {
    return { solvable: false, reason: '这次目标太多了。试着把星光灯和糖果星分别减到 8 个以内。' };
  }
  const hasGate = scene.tiles.some(t => t.gate);
  const hasAnyKey = scene.tiles.some(t => t.key);

  const lampIdx = new Map(lamps.map((k, i) => [k, i]));
  const colIdx = new Map(allCollect.map((k, i) => [k, i]));
  const goalLitMask = (1 << lamps.length) - 1;
  const goalColMask = (1 << collectibles.length) - 1;
  const inBounds = (x: number, y: number) => x >= 0 && x < scene.cols && y >= 0 && y < scene.rows;

  interface Node {
    x: number;
    y: number;
    dir: Dir;
    hasKey: number;
    litMask: number;
    colMask: number;
    parent: number;
    op: AtomicOp | null;
  }

  const startNode: Node = {
    x: scene.start.x,
    y: scene.start.y,
    dir: scene.start.dir,
    hasKey: 0,
    litMask: 0,
    colMask: 0,
    parent: -1,
    op: null,
  };
  const stateKey = (n: Node) => `${n.x},${n.y},${n.dir},${n.hasKey},${n.litMask},${n.colMask}`;
  const queue: Node[] = [startNode];
  const seen = new Set<string>([stateKey(startNode)]);
  const MAX_VISITED = 28_000;

  function teleportIfPortal(x: number, y: number): { x: number; y: number } {
    const t = tileMap.get(coordKey(x, y));
    if (!t?.portal) return { x, y };
    const pair = portals.get(t.portal) ?? [];
    const other = pair.find(p => p.x !== x || p.y !== y);
    return other ? { x: other.x, y: other.y } : { x, y };
  }

  let head = 0;
  while (head < queue.length && seen.size < MAX_VISITED) {
    const cur = queue[head];
    const curKey = coordKey(cur.x, cur.y);
    const goalPosOk = goal.pos === undefined || curKey === goal.pos;
    if (goalPosOk && cur.litMask === goalLitMask && (cur.colMask & goalColMask) === goalColMask) {
      const ops: AtomicOp[] = [];
      let p = head;
      while (p > 0) {
        const op = queue[p].op;
        if (op) ops.push(op);
        p = queue[p].parent;
      }
      ops.reverse();
      const blocks = compressOpsToBlocks(ops);
      const verify = runProgram2D(blocks, scene);
      if (meetsGoal2D(verify, goal)) {
        return {
          solvable: true,
          blocks,
          rawActions: ops.length,
          compressedBlocks: countBlocks2D(blocks),
          summary: `找到一条能通关的路线，共 ${ops.length} 个动作。看看布丁怎么跑！`,
        };
      }
    }

    const pushNext = (next: Node) => {
      const k = stateKey(next);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    };

    const { dx, dy } = dirVectors[cur.dir];
    // 1. Move forward
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    if (inBounds(nx, ny)) {
      const nt = tileMap.get(coordKey(nx, ny));
      if (!nt?.rock && !nt?.puddle && !(nt?.gate && !cur.hasKey)) {
        const tp = teleportIfPortal(nx, ny);
        pushNext({ ...cur, x: tp.x, y: tp.y, parent: head, op: 'M' });
      }
    }
    // Same jump constraints as runProgram2D, including jumps over a portal.
    const lx = cur.x + dx * 2;
    const ly = cur.y + dy * 2;
    if (inBounds(lx, ly)) {
      const mid = tileMap.get(coordKey(nx, ny));
      const land = tileMap.get(coordKey(lx, ly));
      if (!mid?.rock && !(mid?.gate && !cur.hasKey) && !land?.rock && !land?.puddle && !(land?.gate && !cur.hasKey)) {
        const tp = teleportIfPortal(lx, ly);
        pushNext({ ...cur, x: tp.x, y: tp.y, parent: head, op: 'J' });
      }
    }
    // 3. Turn left / right
    pushNext({ ...cur, dir: leftOrder[cur.dir], parent: head, op: 'L' });
    pushNext({ ...cur, dir: rightOrder[cur.dir], parent: head, op: 'R' });
    // 4. Light if this tile is a required lamp and not yet lit
    const lIdx = lampIdx.get(curKey);
    if (lIdx !== undefined && !(cur.litMask & (1 << lIdx))) {
      pushNext({ ...cur, litMask: cur.litMask | (1 << lIdx), parent: head, op: 'LT' });
    }
    // 5. Collect if star or key here
    const cIdx = colIdx.get(curKey);
    if (cIdx !== undefined && !(cur.colMask & (1 << cIdx))) {
      const isKey = Boolean(tileMap.get(curKey)?.key);
      pushNext({ ...cur, colMask: cur.colMask | (1 << cIdx), hasKey: cur.hasKey || (isKey ? 1 : 0), parent: head, op: 'CL' });
    }

    head += 1;
  }

  if (head < queue.length) {
    return { solvable: false, reason: '这次没搜完。少放几盏星光灯或几颗糖果星，再试一次。' };
  }
  if (hasGate && !hasAnyKey) {
    return { solvable: false, reason: '你的地图放了上锁的彩虹闸门，但忘了放一把「彩虹钥匙」给布丁开门哦！' };
  }
  return { solvable: false, reason: '还没找到能通关的路线。看看起点和目标之间有没有一条通路。' };
}
