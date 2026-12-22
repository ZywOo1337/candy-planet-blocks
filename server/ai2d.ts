import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  generateLocal2DCase, sanitizeBlocks2D, verify2DCase,
  type StoryThemeFocus,
} from '../src/verifier2d.ts';

export interface ModelConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

const MAX_BODY = 32_000;

const nl2BlocksPrompt = [
  '你是少儿编程游戏《积木小队 · 糖果星球》里的「星宝队长」AI 共创导师。',
  '孩子会用自然语言说出让机器人布丁行动的想法。请把孩子的中文想法转换成合法的 2D 积木 JSON 数组。',
  '可用积木 kind：',
  '- {"id":"b1","kind":"move","distance":1..6}（向前走N格）',
  '- {"id":"b2","kind":"jump"}（跳过前方1格果冻池，向前跨2格）',
  '- {"id":"b3","kind":"turn","direction":"left"|"right"}（原地左转或右转90度）',
  '- {"id":"b4","kind":"light"}（点亮脚下星光灯）',
  '- {"id":"b5","kind":"collect"}（收集脚下糖果星或彩虹钥匙）',
  '- {"id":"b6","kind":"repeat","count":1..8,"body":[...]}',
  '- {"id":"b7","kind":"if","condition":"front-blocked"|"front-puddle"|"on-blue"|"on-orange"|"on-lamp"|"on-star"|"has-key","yes":[...],"no":[...]|null}',
  '重要教学规则：',
  '- 如果 mode === "scaffold"（队长共创模式）：先准确理解孩子想法，但在生成的积木里「故意藏入 1 处温和、容易观察发现的教学小坑」（例如循环次数少1次、少一个转向、或某两块顺序颠倒），并在 message 里俏皮地提醒孩子运行抓虫，不要直接说出具体答案！',
  '- 如果 mode === "direct"（直接搭建模式）：如实还原孩子的想法，不故意改错。',
  '只返回 JSON 对象：{"blocks":[...],"message":"给孩子的一句亲切回复(55字内)","plantedBug":"如果藏了小坑，用15字内概括类型，否则null"}。',
].join('\n');

const debugChatPrompt = [
  '你是《积木小队 · 糖果星球》的「星宝队长」，用苏格拉底启发式方法陪小学生排查 2D 积木 Bug。',
  '绝对不要直接写出答案或完整修复代码！每次回复控制在 2 句、70 字以内，语气温暖有趣。',
  '依据提供的 2D 积木树、运行记录和问题原因，指出最值得观察的某块积木或某一步，并提一个小问题。',
  '只返回 JSON 对象：{"reply":"回复内容","blockId":"相关积木ID或null","step":相关步数(从1开始)或null,"suggestions":["2条简短追问(14字内)"]}',
].join('\n');

const storyCasePrompt = [
  '你是《积木小队 · 糖果星球》的 AI 故事导演与 2D 关卡设计师。请根据主题续写一段童趣故事并设计一个可玩的 2D 网格关卡。',
  '规则：网格 cols=6, rows=5，坐标 x∈[0..5], y∈[0..4]，朝向 dir∈"N"|"E"|"S"|"W"。',
  '格子属性可选：rock:true(陨石), puddle:true(果冻池), color:"blue"|"orange"(蓝莓/蜜桃能量板), lamp:true(星光灯), star:true(糖果星), key:true(彩虹钥匙，拾取自动解锁全部 gate), gate:true(彩虹闸门), portal:"A"(成对星际泡泡), goal:true。',
  'goal 格式：{"pos":"x,y"(可选),"lit":["x,y"...](可选),"collected":["x,y"...](可选)}，至少有一项。',
  '必须确保：starter 初始积木运行后不能满足 goal；solution 积木运行后精确满足 goal！',
  '只返回 JSON：{"title":"8字内","landmark":"6字内","chapter":"loop"|"sensor"|"mastery","story":"开场故事(60字内)","epilogue":"修复尾声(50字内)","goalText":"修复目标(50字内)","hintIdea":"孩子可参考的一句中文思路","sceneName":"8字内","scene":{"cols":6,"rows":5,"start":{"x":0,"y":2,"dir":"E"},"tiles":[...]},"goal":{...},"starter":[...],"solution":[...]}。',
].join('\n');

const reportPrompt = [
  '根据《积木小队 · 糖果星球》的关卡完成与积木共创记录给出下一步练习建议。mastery 中的数字是各主题关卡完成比例。只陈述可由记录核对的事实，不推断学生能力、学习效果或性格。可以给一个家长陪玩的具体问题。',
  '只返回 JSON：{"kidPraise":"给孩子的一句话(45字内)","strength":"已完成的练习(40字内)","nextFocus":"下一项练习(45字内)","parentTip":"给老师或家长的陪玩提示(65字内)"}。',
].join('\n');

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/gi, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('Invalid JSON');
  }
}

async function callChatJson(
  config: ModelConfig,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  maxTokens = 650,
  timeoutMs = 16_000,
): Promise<unknown | null> {
  const endpoint = new URL(config.baseUrl);
  if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) return null;
  const path = endpoint.pathname.replace(/\/+$/, '');
  endpoint.pathname = path.endsWith('/chat/completions') ? path : path + '/chat/completions';
  const res = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ model: config.model, messages, max_tokens: maxTokens, temperature: 0.45 }),
  });
  if (!res.ok) return null;
  const payload = await res.json() as { choices?: Array<{ message?: { content?: unknown } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.length > 10_000) return null;
  return extractJsonObject(content);
}

function sendJson(res: ServerResponse, body: object, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function sameOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  return origin === undefined || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
}

async function readBody(req: IncomingMessage): Promise<{ ok: true; data: unknown } | { ok: false; status: number }> {
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY) return { ok: false, status: 413 };
  }
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400 };
  }
}

const validThemes = new Set<StoryThemeFocus>(['loop-corner', 'sensor-lamp', 'key-gate', 'portal-adventure']);

export function createAi2DMiddleware(initialConfig: ModelConfig) {
  const config: ModelConfig = { ...initialConfig };
  let minute = 0;
  let count = 0;
  const isConfigured = () => Boolean(config.apiKey && config.baseUrl && config.model);

  function allow() {
    const m = Math.floor(Date.now() / 60_000);
    if (m !== minute) { minute = m; count = 0; }
    if (count >= 40) return false;
    count += 1;
    return true;
  }

  return async function handleAi(req: IncomingMessage, res: ServerResponse) {
    const route = (req.url ?? '/').split('?')[0];
    if (route === '/status' && req.method === 'GET') {
      const configured = isConfigured();
      return sendJson(res, { configured, model: configured ? config.model : '', baseUrl: configured ? config.baseUrl : '' });
    }
    if (req.method !== 'POST') return sendJson(res, { source: 'local' }, 405);
    if (!sameOrigin(req) || !req.headers['content-type']?.startsWith('application/json')) {
      return sendJson(res, { source: 'local' }, 400);
    }

    try {
      const parsed = await readBody(req);
      if (!parsed.ok) return sendJson(res, { source: 'local' }, parsed.status);
      const data = parsed.data;
      if (!isObj(data)) return sendJson(res, { source: 'local' }, 400);

      // Runtime session config (localhost-only, never leaks key back to client)
      if (route === '/config') {
        const baseUrl = typeof data.baseUrl === 'string' ? data.baseUrl.trim() : '';
        const model = typeof data.model === 'string' ? data.model.trim() : '';
        const apiKey = typeof data.apiKey === 'string' ? data.apiKey.trim() : '';
        if (baseUrl) {
          try {
            const u = new URL(baseUrl);
            if (!['https:', 'http:'].includes(u.protocol)) return sendJson(res, { ok: false, error: '仅支持 http/https 接口地址' }, 400);
          } catch {
            return sendJson(res, { ok: false, error: 'API 地址格式不正确' }, 400);
          }
        }
        config.baseUrl = baseUrl;
        config.model = model;
        if (apiKey || !baseUrl) config.apiKey = apiKey;
        const configured = isConfigured();
        return sendJson(res, { ok: true, configured, model: configured ? config.model : '', baseUrl: configured ? config.baseUrl : '' });
      }

      if (route === '/test') {
        if (!isConfigured()) return sendJson(res, { ok: false, error: '请先填写 API 地址、模型名称和 API Key。' });
        const t0 = Date.now();
        try {
          const out = await callChatJson(
            config,
            [{ role: 'system', content: '只返回 JSON：{"ok":true}' }, { role: 'user', content: 'ping' }],
            60,
            10_000,
          );
          const ms = Date.now() - t0;
          if (out) return sendJson(res, { ok: true, ms, model: config.model });
          return sendJson(res, { ok: false, error: '模型响应失败或返回非 JSON，请检查 Key、模型名与接口地址。' });
        } catch {
          return sendJson(res, { ok: false, error: '连接超时或网络不可达，请检查接口地址。' });
        }
      }

      if (route === '/nl2blocks') {
        if (!isConfigured() || !allow()) return sendJson(res, { source: 'local' });
        const idea = typeof data.idea === 'string' ? data.idea.trim().slice(0, 220) : '';
        if (!idea) return sendJson(res, { source: 'local' }, 400);
        const mode = data.mode === 'direct' ? 'direct' : 'scaffold';
        const out = await callChatJson(
          config,
          [
            { role: 'system', content: nl2BlocksPrompt },
            {
              role: 'user',
              content: JSON.stringify({
                mode,
                caseTitle: typeof data.caseTitle === 'string' ? data.caseTitle.slice(0, 40) : '',
                goalText: typeof data.goalText === 'string' ? data.goalText.slice(0, 140) : '',
                idea,
              }),
            },
          ],
          700,
          16_000,
        );
        if (!isObj(out)) return sendJson(res, { source: 'local' });
        const blocks = sanitizeBlocks2D(out.blocks, `ai-nl-${Date.now() % 10000}`);
        if (!blocks || blocks.length === 0) return sendJson(res, { source: 'local' });
        const message = typeof out.message === 'string' && out.message.trim()
          ? out.message.trim().replace(/[<>]/g, '').slice(0, 120)
          : mode === 'scaffold'
            ? '星宝队长按你的思路搭好积木啦，里面藏了 1 处小破绽，快点运行抓虫！'
            : '已经按你的想法搭好积木啦，运行看看效果吧！';
        const plantedBug = typeof out.plantedBug === 'string' && out.plantedBug.trim()
          ? out.plantedBug.trim().slice(0, 40) : null;
        return sendJson(res, { source: 'model', blocks, message, plantedBug, verified: true });
      }

      if (route === '/debug-chat') {
        if (!isConfigured() || !allow()) return sendJson(res, { source: 'local' });
        const blockIds = Array.isArray(data.blockIds)
          ? data.blockIds.filter((x): x is string => typeof x === 'string').slice(0, 40) : [];
        const history = Array.isArray(data.messages)
          ? data.messages.slice(-6)
            .filter(m => isObj(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map(m => ({ role: m.role as 'user' | 'assistant', content: (m.content as string).slice(0, 220) }))
          : [];
        const out = await callChatJson(
          config,
          [
            { role: 'system', content: debugChatPrompt },
            {
              role: 'user',
              content: JSON.stringify({
                caseTitle: data.caseTitle,
                goalText: data.goalText,
                programText: typeof data.programText === 'string' ? data.programText.slice(0, 1000) : '',
                issue: data.issue ?? null,
                feedback: data.feedback ?? null,
                frames: Array.isArray(data.frames) ? data.frames.slice(0, 16) : [],
              }),
            },
            ...history,
          ],
          420,
          14_000,
        );
        if (!isObj(out) || typeof out.reply !== 'string' || !out.reply.trim()) return sendJson(res, { source: 'local' });
        const blockId = typeof out.blockId === 'string' && blockIds.includes(out.blockId) ? out.blockId : null;
        const step = typeof out.step === 'number' && Number.isInteger(out.step) && out.step >= 1 && out.step <= 160 ? out.step : null;
        const suggestions = Array.isArray(out.suggestions)
          ? out.suggestions.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map(s => s.trim().slice(0, 18)).slice(0, 2)
          : [];
        return sendJson(res, {
          source: 'model',
          reply: out.reply.trim().replace(/[<>]/g, '').slice(0, 160),
          blockId,
          step,
          suggestions,
        });
      }

      if (route === '/story-case') {
        const focus: StoryThemeFocus = typeof data.focus === 'string' && validThemes.has(data.focus as StoryThemeFocus)
          ? (data.focus as StoryThemeFocus) : 'loop-corner';
        const seed = typeof data.seed === 'number' && Number.isFinite(data.seed) ? Math.floor(data.seed) : Date.now();
        if (isConfigured() && allow()) {
          const themeDesc: Record<StoryThemeFocus, string> = {
            'loop-corner': '循环与 2D 拐角转向点灯（用 2 段循环和左转/右转绕过陨石点亮星光灯）',
            'sensor-lamp': '条件判断能量板（循环前进并用 如果脚下是蓝莓/蜜桃能量板 选择性点灯）',
            'key-gate': '果冻池跨越与彩虹钥匙闸门（先跳过果冻池拾取彩虹钥匙解锁闸门再收集糖果星）',
            'portal-adventure': '星际泡泡综合冒险（穿越成对星际泡泡 A 到另一片区域完成循环点灯与收星）',
          };
          const msgs: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system', content: storyCasePrompt },
            { role: 'user', content: `请按主题「${themeDesc[focus]}」创作一个糖果星球新关卡 JSON，确保 solution 严格满足 goal，starter 有清晰小故障。` },
          ];
          for (let attempt = 1; attempt <= 2; attempt += 1) {
            const raw = await callChatJson(config, msgs, 1100, 20_000).catch(() => null);
            const verified = verify2DCase(raw, `llm-${Date.now()}`);
            if (verified.valid) {
              return sendJson(res, { source: 'model', islandCase: verified.islandCase, checks: verified.checks, attempts: attempt });
            }
            msgs.push({ role: 'assistant', content: JSON.stringify(raw ?? {}) });
            msgs.push({ role: 'user', content: `2D 确定性引擎验算失败：${verified.reason}。请修正并重新输出完整合法 JSON。` });
          }
        }
        const local = generateLocal2DCase(focus, seed);
        if (local.valid) {
          return sendJson(res, { source: 'local', islandCase: local.islandCase, checks: local.checks, attempts: 1 });
        }
        return sendJson(res, { source: 'local', error: local.reason }, 500);
      }

      if (route === '/report') {
        if (!isConfigured() || !allow()) return sendJson(res, { source: 'local' });
        const out = await callChatJson(
          config,
          [{ role: 'system', content: reportPrompt }, { role: 'user', content: JSON.stringify(data).slice(0, 3000) }],
          400,
          14_000,
        );
        if (!isObj(out) || typeof out.kidPraise !== 'string') return sendJson(res, { source: 'local' });
        return sendJson(res, {
          source: 'model',
          kidPraise: out.kidPraise.trim().slice(0, 90),
          strength: typeof out.strength === 'string' ? out.strength.trim().slice(0, 90) : '',
          nextFocus: typeof out.nextFocus === 'string' ? out.nextFocus.trim().slice(0, 90) : '',
          parentTip: typeof out.parentTip === 'string' ? out.parentTip.trim().slice(0, 140) : '',
        });
      }

      return sendJson(res, { source: 'local' }, 404);
    } catch {
      if (!res.destroyed) return sendJson(res, { source: 'local' });
    }
  };
}
