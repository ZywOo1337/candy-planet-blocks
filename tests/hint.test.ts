import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import test, { type TestContext } from 'node:test';
import { createAi2DMiddleware, extractJsonObject } from '../server/ai2d.ts';

async function listen(t: TestContext, handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return 'http://127.0.0.1:' + address.port;
}

const post = (url: string, body: unknown) => fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

test('extractJsonObject strips reasoning tags and markdown code fences', () => {
  const raw = '<think>推理过程</think>\n```json\n{"reply":"看看转弯方向？","blockId":"w-rep","step":2}\n```';
  const obj = extractJsonObject(raw) as { reply: string; blockId: string; step: number };
  assert.equal(obj.reply, '看看转弯方向？');
  assert.equal(obj.blockId, 'w-rep');
  assert.equal(obj.step, 2);
});

test('AI 2D middleware supports status, nl2blocks co-create, debug-chat, neuro-symbolic story-case retry, and report', async t => {
  let storyCalls = 0;
  const provider = await listen(t, async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as { messages: Array<{ content: string }> };
    const sys = body.messages[0]?.content ?? '';
    res.setHeader('Content-Type', 'application/json');

    if (sys.includes('双向共创') || sys.includes('共创导师')) {
      res.end(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              blocks: [{ id: 'b1', kind: 'repeat', count: 2, body: [{ id: 'b2', kind: 'move', distance: 1 }, { id: 'b3', kind: 'light' }] }],
              message: '我按你的思路搭好了，悄悄藏了 1 个小坑等你抓！',
              plantedBug: '循环次数少 1 次',
            }),
          },
        }],
      }));
      return;
    }

    if (sys.includes('排查 2D 积木')) {
      res.end(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              reply: '数一数循环积木一共跑了几轮？',
              blockId: 'w-rep',
              step: 3,
              suggestions: ['再给一条线索'],
            }),
          },
        }],
      }));
      return;
    }

    if (sys.includes('AI 故事导演')) {
      storyCalls += 1;
      const payload = storyCalls === 1
        ? {
            title: '不合格草稿', goalText: '到达 (2,1)',
            scene: { cols: 5, rows: 5, start: { x: 0, y: 0, dir: 'E' }, tiles: [] },
            goal: { pos: '1,0' },
            starter: [{ id: 'a', kind: 'move', distance: 1 }],
            solution: [{ id: 'a', kind: 'move', distance: 1 }],
          }
        : {
            title: '月光石桥', landmark: '月光桥', chapter: 'loop',
            story: '月光桥的灯熄灭啦！', epilogue: '月光桥亮起来了！',
            goalText: '点亮 (2,1) 和 (3,1) 的灯！', hintIdea: '重复 2 次前进 1 格点灯',
            sceneName: '月光桥',
            scene: { cols: 5, rows: 4, start: { x: 0, y: 0, dir: 'E' }, tiles: [{ x: 1, y: 0, lamp: true }, { x: 2, y: 0, lamp: true }] },
            goal: { lit: ['1,0', '2,0'] },
            starter: [{ id: 'r', kind: 'repeat', count: 1, body: [{ id: 'm', kind: 'move', distance: 1 }, { id: 'l', kind: 'light' }] }],
            solution: [{ id: 'r', kind: 'repeat', count: 2, body: [{ id: 'm', kind: 'move', distance: 1 }, { id: 'l', kind: 'light' }] }],
          };
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }));
      return;
    }

    res.end(JSON.stringify({
      choices: [{
        message: {
          content: JSON.stringify({ kidPraise: '太棒啦！', strength: '空间感强', nextFocus: '传送阵', parentTip: '鼓励口述' }),
        },
      }],
    }));
  });

  const api = await listen(t, createAi2DMiddleware({
    baseUrl: provider + '/v1', apiKey: 'demo-key', model: 'demo-2d-llm',
  }));

  const status = await (await fetch(api + '/status')).json() as { configured: boolean; model: string; baseUrl: string };
  assert.equal(status.configured, true);
  assert.equal(status.model, 'demo-2d-llm');

  const testPing = await (await post(api + '/test', {})).json() as { ok: boolean; model: string };
  assert.equal(testPing.ok, true);
  assert.equal(testPing.model, 'demo-2d-llm');

  const cfgRes = await (await post(api + '/config', { baseUrl: provider + '/v1', model: 'switched-llm', apiKey: '' })).json() as { ok: boolean; model: string };
  assert.equal(cfgRes.ok, true);
  assert.equal(cfgRes.model, 'switched-llm');

  const nl = await (await post(api + '/nl2blocks', { idea: '重复3次走1格点灯', mode: 'scaffold' })).json() as { source: string; blocks: unknown[]; plantedBug: string };
  assert.equal(nl.source, 'model');
  assert.equal(nl.blocks.length, 1);
  assert.equal(nl.plantedBug, '循环次数少 1 次');

  const dbg = await (await post(api + '/debug-chat', {
    caseTitle: '测试', goalText: '点灯', programText: '', blockIds: ['w-rep'],
    messages: [{ role: 'user', content: '哪里错了？' }],
  })).json() as { source: string; blockId: string; step: number };
  assert.equal(dbg.source, 'model');
  assert.equal(dbg.blockId, 'w-rep');
  assert.equal(dbg.step, 3);

  const story = await (await post(api + '/story-case', { focus: 'loop-corner' })).json() as { source: string; attempts: number; islandCase: { title: string } };
  assert.equal(story.source, 'model');
  assert.equal(story.attempts, 2);
  assert.equal(story.islandCase.title, '月光石桥');

  const rep = await (await post(api + '/report', { solvedCount: 3 })).json() as { source: string; kidPraise: string };
  assert.equal(rep.source, 'model');
  assert.equal(rep.kidPraise, '太棒啦！');
});

test('offline middleware degrades gracefully without API key', async t => {
  const api = await listen(t, createAi2DMiddleware({ baseUrl: '', apiKey: '', model: '' }));
  const status = await (await fetch(api + '/status')).json() as { configured: boolean; model: string };
  assert.equal(status.configured, false);
  assert.equal(status.model, '');
  const story = await (await post(api + '/story-case', { focus: 'key-gate' })).json() as { source: string; islandCase: { title: string } };
  assert.equal(story.source, 'local');
  assert.ok(story.islandCase.title.length > 0);
});
