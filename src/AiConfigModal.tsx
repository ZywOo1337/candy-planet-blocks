import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, PlugZap, RotateCcw, Sparkles, X } from 'lucide-react';
import { saveAiConfig, testAiConnection, type AiStatus } from './aiClient.ts';

interface Props {
  status: AiStatus;
  onClose: () => void;
  onUpdated: (status: AiStatus) => void;
}

const presets = [
  { name: '豆包 · 火山方舟', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-seed-1-6-flash-250828' },
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { name: '阿里云百炼 (Qwen)', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { name: '月之暗面 (Kimi)', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { name: 'OpenAI 兼容', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
];

export function AiConfigModal({ status, onClose, onUpdated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [baseUrl, setBaseUrl] = useState(status.baseUrl || presets[0].baseUrl);
  const [model, setModel] = useState(status.model || presets[0].model);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await saveAiConfig({ baseUrl, model, apiKey });
      if (!res.ok || !res.status) {
        setNotice({ ok: false, text: res.error ?? '配置保存失败' });
      } else {
        onUpdated(res.status);
        setApiKey('');
        setNotice({
          ok: true,
          text: res.status.configured
            ? `已保存当前会话配置（${res.status.model}），可点「测试连通性」验证！`
            : '已保存地址与模型；填写 API Key 后即可启用在线大模型。',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResetOffline() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await saveAiConfig({ baseUrl: '', model: '', apiKey: '' });
      if (res.ok && res.status) {
        onUpdated(res.status);
        setApiKey('');
        setNotice({ ok: true, text: '已清空会话密钥，切回本地离线智能引擎。' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await testAiConnection();
      if (res.ok) {
        setNotice({ ok: true, text: `连通成功！模型 ${res.model} 响应耗时 ${res.ms} ms` });
      } else {
        setNotice({ ok: false, text: res.error ?? '连接测试失败' });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="story-modal ai-cfg-dialog"
      aria-labelledby="ai-cfg-title"
      onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) dialogRef.current?.close(); }}
    >
      <div className="ai-cfg-body">
        <div className="modal-head">
          <div>
            <span className={'ai-pill ' + (status.configured ? 'online' : 'offline')}>
              <i />{status.configured ? `当前在线 · ${status.model}` : '当前离线智能模式'}
            </span>
            <h2 id="ai-cfg-title">连接我的大模型 API（免重启即时生效）</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => dialogRef.current?.close()} aria-label="关闭"><X size={18} /></button>
        </div>

        <p className="modal-desc">
          支持豆包（火山方舟）及各类兼容 Chat Completions 的接口。API Key 仅保存在本机开发服务端内存中，不会写入前端；长期使用也可填入根目录 <code>.env.local</code>。
        </p>

        <div className="preset-row" role="group" aria-label="常用模型服务预设">
          {presets.map(p => (
            <button
              type="button"
              key={p.name}
              className="example-chip"
              aria-pressed={baseUrl === p.baseUrl && model === p.model}
              onClick={() => { setBaseUrl(p.baseUrl); setModel(p.model); setNotice(null); }}
            >
              {p.name}
            </button>
          ))}
        </div>

        <form className="cfg-form" onSubmit={handleSave}>
          <label>
            <span>API 接口地址（Chat Completions 基路径）</span>
            <input type="url" value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://ark.cn-beijing.volces.com/api/v3" required />
          </label>
          <label>
            <span>模型名称 / 推理接入点 ID</span>
            <input type="text" value={model} onChange={e => setModel(e.target.value)} placeholder="doubao-seed-1-6-flash-250828" required />
          </label>
          <label>
            <span>API Key（{status.configured ? '留空则沿用已保存密钥' : '填写火山方舟或服务商密钥'}）</span>
            <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="填写 API Key..." autoComplete="off" />
          </label>

          {notice && (
            <div className={'cfg-notice ' + (notice.ok ? 'ok' : 'err')} role="status">
              {notice.ok ? <Check size={15} /> : <Sparkles size={15} />}
              <span>{notice.text}</span>
            </div>
          )}

          <div className="cfg-actions">
            {status.configured && (
              <button type="button" className="btn quiet" onClick={handleResetOffline} disabled={busy}>
                <RotateCcw size={14} />切回离线
              </button>
            )}
            <button type="button" className="btn quiet" onClick={handleTest} disabled={busy}>
              <PlugZap size={15} />测试连通性
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? '处理中…' : '保存并启用'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
