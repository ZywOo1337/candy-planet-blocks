import {
  collectBlockIds, formatBlocksForPrompt,
  type Block, type GridGoal, type GridScene, type Run2D,
} from './engine2d.ts';
import type { IslandCase } from './cases.ts';
import { localCoCreate, type CoCreateMode, type CoCreateResult } from './nl2blocks.ts';
import { generateLocal2DCase, type StoryThemeFocus } from './verifier2d.ts';

export interface AiStatus {
  configured: boolean;
  model: string;
  baseUrl?: string;
}

export interface DebugTurn {
  role: 'user' | 'assistant';
  content: string;
  blockId?: string | null;
  step?: number | null;
  source?: 'local' | 'model';
}

export interface DebugReply {
  source: 'local' | 'model';
  reply: string;
  blockId: string | null;
  step: number | null;
  suggestions: string[];
}

export interface JournalReport {
  source: 'local' | 'model';
  kidPraise: string;
  strength: string;
  nextFocus: string;
  parentTip: string;
}

export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const res = await fetch(new URL('api/ai/status', document.baseURI));
    if (!res.ok) return { configured: false, model: '' };
    const data = await res.json() as Partial<AiStatus>;
    return {
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' ? data.model : '',
      baseUrl: typeof data.baseUrl === 'string' ? data.baseUrl : '',
    };
  } catch {
    return { configured: false, model: '' };
  }
}

export async function saveAiConfig(cfg: { baseUrl: string; model: string; apiKey: string }): Promise<{ ok: boolean; status?: AiStatus; error?: string }> {
  try {
    const res = await fetch(new URL('api/ai/config', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg),
    });
    const data = await res.json() as { ok?: boolean; configured?: boolean; model?: string; baseUrl?: string; error?: string };
    if (!res.ok || !data.ok) return { ok: false, error: data.error ?? '保存失败' };
    return { ok: true, status: { configured: Boolean(data.configured), model: data.model ?? '', baseUrl: data.baseUrl ?? '' } };
  } catch {
    return { ok: false, error: '当前为静态预览模式，需运行 pnpm dev 开启本地 AI 服务。' };
  }
}

export async function testAiConnection(): Promise<{ ok: boolean; ms?: number; model?: string; error?: string }> {
  try {
    const res = await fetch(new URL('api/ai/test', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    return await res.json() as { ok: boolean; ms?: number; model?: string; error?: string };
  } catch {
    return { ok: false, error: '无法连接到本地服务端 /api/ai/test。' };
  }
}

export async function requestCoCreate(params: {
  idea: string;
  mode: CoCreateMode;
  caseTitle: string;
  goalText: string;
  scene: GridScene;
  goal: GridGoal;
}): Promise<CoCreateResult> {
  const fallback = localCoCreate(params.idea, params.mode, params.scene, params.goal);
  try {
    const res = await fetch(new URL('api/ai/nl2blocks', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea: params.idea,
        mode: params.mode,
        caseTitle: params.caseTitle,
        goalText: params.goalText,
      }),
    });
    if (!res.ok) return fallback;
    const data = await res.json() as Partial<CoCreateResult>;
    if (data.source === 'model' && Array.isArray(data.blocks) && data.blocks.length > 0) {
      return {
        source: 'model',
        blocks: data.blocks,
        message: data.message ?? fallback.message,
        plantedBug: data.plantedBug ?? null,
        verified: true,
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function buildLocalDebugReply(run: Run2D | null, feedback: string | null, question: string): DebugReply {
  const frames = run?.frames ?? [];
  const last = frames.at(-1);
  const keyFrame = frames.find(f => f.event === 'if' || f.event === 'repeat' || f.event === 'turn') ?? frames[0];
  if (run?.issue) {
    if (run.issue.includes('彩虹闸门')) {
      return {
        source: 'local',
        reply: '彩虹闸门还在上锁哦！看看布丁在走近闸门之前，是不是漏掉了「收集糖果星 / 钥匙」捡彩虹钥匙？',
        blockId: last?.blockId ?? null,
        step: frames.length || null,
        suggestions: ['我该把收集放哪？', '再给我一条线索'],
      };
    }
    if (run.issue.includes('果冻池')) {
      return {
        source: 'local',
        reply: '布丁掉进果冻池滑倒啦！遇到果冻池时，把「前进」换成「跳过果冻池」试试？',
        blockId: last?.blockId ?? null,
        step: frames.length || null,
        suggestions: ['跳过果冻池能跨几格？', '怎么用如果判断果冻池？'],
      };
    }
    return {
      source: 'local',
      reply: `布丁在第 ${frames.length} 步被挡住了！点「慢速」或「走一步」看看它在哪一格转错了方向？`,
      blockId: last?.blockId ?? null,
      step: frames.length || null,
      suggestions: ['是不是转弯方向反了？', '循环次数对不对？'],
    };
  }
  if (question.includes('顺序') || question.includes('如果')) {
    const ifIdx = frames.findIndex(f => f.event === 'if');
    return {
      source: 'local',
      reply: ifIdx >= 0
        ? `第 ${ifIdx + 1} 步执行「如果」时，布丁正站在 (${frames[ifIdx].state.x + 1}, ${frames[ifIdx].state.y + 1})。它是应该先走再判断，还是先判断再走？`
        : '积木是从上往下依次执行的，点「走一步」对照 2D 网格能一眼看出顺序问题！',
      blockId: ifIdx >= 0 ? frames[ifIdx].blockId : keyFrame?.blockId ?? null,
      step: ifIdx >= 0 ? ifIdx + 1 : 1,
      suggestions: ['循环次数够不够？', '哪盏灯还没亮？'],
    };
  }
  return {
    source: 'local',
    reply: feedback
      ? `${feedback} 重点看看高亮的这块积木，数一数它执行了几次、布丁面朝哪边！`
      : '先点「让布丁出发」看布丁在 2D 地图上走一遍，星宝队长马上帮你锁定破绽！',
    blockId: keyFrame?.blockId ?? null,
    step: keyFrame ? frames.indexOf(keyFrame) + 1 : null,
    suggestions: ['顺序是不是反了？', '再给我一条小线索'],
  };
}

export async function requestDebugChat(params: {
  islandCase: IslandCase;
  program: Block[];
  run: Run2D | null;
  feedback: string | null;
  messages: DebugTurn[];
}): Promise<DebugReply> {
  const lastUser = [...params.messages].reverse().find(m => m.role === 'user')?.content ?? '';
  const local = buildLocalDebugReply(params.run, params.feedback, lastUser);
  try {
    const res = await fetch(new URL('api/ai/debug-chat', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caseTitle: params.islandCase.title,
        goalText: params.islandCase.goalText,
        programText: formatBlocksForPrompt(params.program),
        issue: params.run?.issue ?? null,
        feedback: params.feedback,
        frames: (params.run?.frames ?? []).slice(0, 16).map((f, i) => ({
          step: i + 1, blockId: f.blockId, desc: f.description,
        })),
        blockIds: collectBlockIds(params.program),
        messages: params.messages.map(m => ({ role: m.role, content: m.content })),
      }),
    });
    if (!res.ok) return local;
    const data = await res.json() as Partial<DebugReply>;
    if (data.source === 'model' && typeof data.reply === 'string' && data.reply.trim()) {
      return {
        source: 'model',
        reply: data.reply,
        blockId: data.blockId ?? null,
        step: data.step ?? null,
        suggestions: Array.isArray(data.suggestions) && data.suggestions.length ? data.suggestions : local.suggestions,
      };
    }
    return local;
  } catch {
    return local;
  }
}

export async function requestStoryCase(focus: StoryThemeFocus): Promise<{
  source: 'local' | 'model';
  islandCase: IslandCase;
  checks: string[];
  attempts: number;
} | null> {
  const seed = Date.now();
  try {
    const res = await fetch(new URL('api/ai/story-case', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ focus, seed }),
    });
    if (res.ok) {
      const data = await res.json() as {
        source?: 'local' | 'model';
        islandCase?: IslandCase;
        checks?: string[];
        attempts?: number;
      };
      if (data.islandCase && Array.isArray(data.checks)) {
        return {
          source: data.source === 'model' ? 'model' : 'local',
          islandCase: data.islandCase,
          checks: data.checks,
          attempts: data.attempts ?? 1,
        };
      }
    }
  } catch {
    // Fallback below.
  }
  const local = generateLocal2DCase(focus, seed);
  if (!local.valid) return null;
  return { source: 'local', islandCase: local.islandCase, checks: local.checks, attempts: 1 };
}

export async function requestJournalReport(payload: {
  solvedCount: number;
  totalCount: number;
  coCreateCount: number;
  bugsCaught: number;
  mastery: Array<{ label: string; score: number }>;
}): Promise<JournalReport> {
  const nextPractice = payload.mastery.find(item => item.score < 100);
  const local: JournalReport = {
    source: 'local',
    kidPraise: payload.solvedCount > 0 ? `你已经修复了 ${payload.solvedCount} 个星球关卡！` : '糖霜风车街的第一关在等你。',
    strength: `主线已完成 ${payload.solvedCount}/${payload.totalCount} 关，共创 ${payload.coCreateCount} 次。`,
    nextFocus: nextPractice ? `去试试「${nextPractice.label}」里还没做的关卡。` : '摆一张自己的星球地图，猜猜布丁会怎么跑。',
    parentTip: '试跑前请孩子猜结果。跑完以后，问问是哪块积木让结果变了。',
  };
  try {
    const res = await fetch(new URL('api/ai/report', document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return local;
    const data = await res.json() as Partial<JournalReport>;
    if (data.source === 'model' && data.kidPraise) {
      return {
        source: 'model',
        kidPraise: data.kidPraise,
        strength: data.strength || local.strength,
        nextFocus: data.nextFocus || local.nextFocus,
        parentTip: data.parentTip || local.parentTip,
      };
    }
    return local;
  } catch {
    return local;
  }
}
