import { coordKey, meetsGoal2D, runProgram2D, solve2DScene, type Block, type GridGoal, type GridScene, type GridTile } from './engine2d.ts';
import type { IslandCase } from './cases.ts';
import { studioTitleMaxLength } from './studioDraft.ts';

const PREFIX = 'BD2-';
const tileFlags = ['rock', 'puddle', 'lamp', 'star', 'key', 'gate', 'goal'] as const;

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export function buildGoalFromStudioScene(scene: GridScene): GridGoal {
  const lit = scene.tiles.filter(t => t.lamp).map(t => coordKey(t.x, t.y));
  const collected = scene.tiles.filter(t => t.star || t.key).map(t => coordKey(t.x, t.y));
  const goal: GridGoal = {};
  if (lit.length) goal.lit = lit;
  if (collected.length) goal.collected = collected;
  if (!lit.length && !collected.length) goal.pos = coordKey(scene.cols - 1, 0);
  return goal;
}

export function encodeStudioShareCode(title: string, scene: GridScene): string {
  const compactTiles = scene.tiles.map(t => {
    const flags = [
      t.rock ? 'r' : '',
      t.puddle ? 'p' : '',
      t.lamp ? 'l' : '',
      t.star ? 's' : '',
      t.key ? 'k' : '',
      t.gate ? 'g' : '',
      t.goal ? 'f' : '',
      t.color === 'blue' ? 'b' : t.color === 'orange' ? 'o' : '',
      t.portal === 'A' ? 'A' : t.portal === 'B' ? 'B' : '',
    ].join('');
    return [t.x, t.y, flags] as const;
  });
  const payload = {
    t: (title.trim() || '我的糖果星球机关屋').slice(0, studioTitleMaxLength),
    c: scene.cols,
    r: scene.rows,
    s: [scene.start.x, scene.start.y, scene.start.dir],
    m: compactTiles,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return PREFIX + toBase64Url(bytes);
}

export function decodeStudioShareCase(rawInput: string): { ok: true; islandCase: IslandCase } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) return { ok: false, error: '请先粘贴星球口令或分享链接。' };

  let token = trimmed;
  const match = trimmed.match(/BD2-[A-Za-z0-9_-]+/);
  if (match) token = match[0];
  if (!token.startsWith(PREFIX)) return { ok: false, error: '口令格式不正确（应包含 BD2- 开头代码）。' };

  try {
    const json = new TextDecoder().decode(fromBase64Url(token.slice(PREFIX.length)));
    const data = JSON.parse(json) as {
      t?: unknown;
      c?: unknown;
      r?: unknown;
      s?: unknown;
      m?: unknown;
    };
    const cols = Number(data.c);
    const rows = Number(data.r);
    if (!Number.isInteger(cols) || cols < 4 || cols > 7 || !Number.isInteger(rows) || rows < 4 || rows > 6) {
      return { ok: false, error: '口令中的地图尺寸不合法。' };
    }
    if (!Array.isArray(data.s) || data.s.length !== 3) return { ok: false, error: '口令缺少起点信息。' };
    const [sx, sy, sdir] = data.s as [unknown, unknown, unknown];
    if (!Number.isInteger(sx) || (sx as number) < 0 || (sx as number) >= cols || !Number.isInteger(sy) || (sy as number) < 0 || (sy as number) >= rows) {
      return { ok: false, error: '口令起点超出地图范围。' };
    }
    if (sdir !== 'N' && sdir !== 'E' && sdir !== 'S' && sdir !== 'W') {
      return { ok: false, error: '口令起点朝向不合法。' };
    }
    if (!Array.isArray(data.m) || data.m.length > cols * rows) {
      return { ok: false, error: '口令机关数据损坏。' };
    }

    const seen = new Set<string>();
    const tiles: GridTile[] = [];
    for (const entry of data.m) {
      if (!Array.isArray(entry) || entry.length < 3) return { ok: false, error: '口令格子格式损坏。' };
      const [x, y, flags] = entry as [unknown, unknown, unknown];
      if (!Number.isInteger(x) || (x as number) < 0 || (x as number) >= cols || !Number.isInteger(y) || (y as number) < 0 || (y as number) >= rows || typeof flags !== 'string') {
        return { ok: false, error: '口令格子坐标无效。' };
      }
      const key = coordKey(x as number, y as number);
      if (seen.has(key)) return { ok: false, error: '口令存在重复格子。' };
      seen.add(key);

      const tile: GridTile = { x: x as number, y: y as number };
      if (flags.includes('r')) tile.rock = true;
      if (flags.includes('p')) tile.puddle = true;
      if (flags.includes('l')) tile.lamp = true;
      if (flags.includes('s')) tile.star = true;
      if (flags.includes('k')) tile.key = true;
      if (flags.includes('g')) tile.gate = true;
      if (flags.includes('f')) tile.goal = true;
      if (flags.includes('b')) tile.color = 'blue';
      else if (flags.includes('o')) tile.color = 'orange';
      if (flags.includes('A')) tile.portal = 'A';
      else if (flags.includes('B')) tile.portal = 'B';

      if (tile.x === sx && tile.y === sy && (tile.rock || tile.puddle || tile.gate)) {
        return { ok: false, error: '口令起点与路障重叠。' };
      }
      const hasAny = tileFlags.some(f => tile[f]) || tile.color || tile.portal;
      if (hasAny) tiles.push(tile);
    }

    const scene: GridScene = { cols, rows, start: { x: sx as number, y: sy as number, dir: sdir }, tiles };
    const goal = buildGoalFromStudioScene(scene);
    if (meetsGoal2D(runProgram2D([], scene), goal)) {
      return { ok: false, error: '这道题一出发就已经达成目标啦。' };
    }
    const solved = solve2DScene(scene, goal);
    if (!solved.solvable || !solved.blocks.length) {
      return { ok: false, error: solved.solvable ? '这道题缺少有效步数。' : `这道口令地图暂时无解：${solved.reason}` };
    }

    const lampCount = goal.lit?.length ?? 0;
    const itemCount = goal.collected?.length ?? 0;
    const goalParts: string[] = [];
    if (lampCount) goalParts.push(`点亮全部 ${lampCount} 盏星光灯`);
    if (itemCount) goalParts.push(`收集全部 ${itemCount} 颗糖果星/彩虹钥匙`);
    const goalText = goalParts.length ? goalParts.join('，并') + '！' : '到达右上角目标旗帜！';
    const safeTitle = typeof data.t === 'string' && data.t.trim() ? data.t.trim().slice(0, studioTitleMaxLength) : '好友分享机关屋';

    return {
      ok: true,
      islandCase: {
        id: `shared-${Date.now()}`,
        chapter: 'mastery',
        chapterLabel: '好友口令挑战',
        title: safeTitle,
        landmark: '好友关卡',
        badge: '口令修复章',
        unlock: 'full',
        parBlocks: Math.max(3, solved.compressedBlocks),
        pin: { x: 18, y: 32 },
        goalText,
        hintIdea: '先观察地形与机关位置，善用循环和条件判断完成挑战',
        intro: [{ speaker: 'rover', name: '布丁', text: `收到星球口令挑战「${safeTitle}」！从零开始搭积木，挑战 ${Math.max(3, solved.compressedBlocks)} 块以内拿满三星！` }],
        epilogue: [{ speaker: 'owl', name: '星宝队长', text: '漂亮！成功修复好友设计的糖果星球机关！' }],
        sceneName: safeTitle,
        scene,
        goal,
        starter: [],
        solution: solved.blocks,
        custom: true,
        verificationNotes: [
          `口令地图已通过 2D 引擎自动求解验算（${solved.rawActions} 步动作）。`,
          `三星目标：不超过 ${Math.max(3, solved.compressedBlocks)} 块积木。`,
        ],
      },
    };
  } catch {
    return { ok: false, error: '口令解析失败，请确认复制完整。' };
  }
}
