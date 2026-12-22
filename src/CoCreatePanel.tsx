import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Bug, Compass, Mic, MicOff, Puzzle, Send } from 'lucide-react';
import { narrateProgram, type Block, type GridGoal, type GridScene, type Run2D } from './engine2d.ts';
import type { IslandCase } from './cases.ts';
import {
  requestCoCreate, requestDebugChat,
  type DebugTurn,
} from './aiClient.ts';
import type { CoCreateMode, CoCreateResult } from './nl2blocks.ts';
import { sound } from './sound.ts';

type Tab = 'cocreate' | 'narrate' | 'debug';

interface CoCreatePanelProps {
  islandCase: IslandCase;
  scene: GridScene;
  goal: GridGoal;
  program: Block[];
  run: Run2D | null;
  attempts: number;
  feedback: string | null;
  canApply: boolean;
  onApplyBlocks: (blocks: Block[], plantedBug: boolean) => void;
  onFocusClue: (blockId: string | null, step: number | null) => void;
  onNarrateUsed: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function CoCreatePanel({
  islandCase, scene, goal, program, run, attempts, feedback, canApply,
  onApplyBlocks, onFocusClue, onNarrateUsed,
}: CoCreatePanelProps) {
  const [tab, setTab] = useState<Tab>('cocreate');
  const [mode, setMode] = useState<CoCreateMode>('scaffold');
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [proposal, setProposal] = useState<{ result: CoCreateResult; program: Block[]; scene: GridScene } | null>(null);
  const [debugTurns, setDebugTurns] = useState<DebugTurn[]>([]);
  const [debugInput, setDebugInput] = useState('');
  const [debugChips, setDebugChips] = useState<string[]>(['布丁为什么走错了？', '顺序是不是反了？', '给我一个小线索']);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const latestContext = useRef({ program, run, scene });
  latestContext.current = { program, run, scene };
  const proposalChanged = proposal !== null && (proposal.program !== program || proposal.scene !== scene);
  const preview = proposal && !proposalChanged ? narrateProgram(proposal.result.blocks) : [];

  useEffect(() => {
    setDebugTurns([]);
    setDebugChips(['布丁为什么走错了？', '顺序是不是反了？', '给我一个小线索']);
  }, [program, run, scene]);

  useEffect(() => () => {
    recogRef.current?.stop();
  }, []);

  const SpeechCtor = typeof window !== 'undefined'
    ? ((window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition)
    : undefined;

  function toggleVoice() {
    if (!SpeechCtor) return;
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechCtor();
    rec.lang = 'zh-CN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = event => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) setIdea(prev => (prev ? `${prev}，${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recogRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  }

  async function submitIdea(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setProposal(null);
    try {
      const res = await requestCoCreate({
        idea: trimmed,
        mode,
        caseTitle: islandCase.title,
        goalText: islandCase.goalText,
        scene,
        goal,
      });
      setProposal({ result: res, program, scene });
    } finally {
      setBusy(false);
    }
  }

  function handleIdeaSubmit(e: FormEvent) {
    e.preventDefault();
    submitIdea(idea);
  }

  function acceptProposal() {
    if (!proposal || proposalChanged || !canApply || !proposal.result.blocks.length) return;
    const { blocks, plantedBug } = proposal.result;
    sound.magic();
    setProposal(null);
    onApplyBlocks(blocks, Boolean(plantedBug));
  }

  async function askDebug(question: string) {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    setDebugInput('');
    const next: DebugTurn[] = [...debugTurns, { role: 'user', content: trimmed }];
    setDebugTurns(next);
    setBusy(true);
    try {
      const reply = await requestDebugChat({
        islandCase,
        program,
        run,
        feedback,
        messages: next,
      });
      if (latestContext.current.program !== program || latestContext.current.run !== run || latestContext.current.scene !== scene) return;
      setDebugTurns(prev => [
        ...prev,
        { role: 'assistant', content: reply.reply, blockId: reply.blockId, step: reply.step, source: reply.source },
      ]);
      if (reply.suggestions.length > 0) setDebugChips(reply.suggestions);
    } finally {
      setBusy(false);
    }
  }

  const storyLines = narrateProgram(program);

  return (
    <section className="cocreate-card" aria-label="自然语言与积木双向共创台">
      <div className="cocreate-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'cocreate'} onClick={() => setTab('cocreate')}>
          <Puzzle size={14} />说想法
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'narrate'}
          onClick={() => { setTab('narrate'); onNarrateUsed(); }}
        >
          <BookOpen size={14} />读积木
        </button>
        <button type="button" role="tab" aria-selected={tab === 'debug'} onClick={() => setTab('debug')}>
          <Compass size={14} />问星宝队长
        </button>
      </div>

      {tab === 'cocreate' && (
        <div className="cocreate-pane">
          <div className="mode-row">
            <button
              type="button"
              className={'mode-chip ' + (mode === 'scaffold' ? 'active' : '')}
              onClick={() => setMode('scaffold')}
              aria-pressed={mode === 'scaffold'}
            >
              <Bug size={13} />搭好后找虫
            </button>
            <button
              type="button"
              className={'mode-chip ' + (mode === 'direct' ? 'active' : '')}
              onClick={() => setMode('direct')}
              aria-pressed={mode === 'direct'}
            >
              直接搭
            </button>
          </div>

          <form className="idea-form" onSubmit={handleIdeaSubmit}>
            <input
              type="text"
              value={idea}
              onChange={e => setIdea(e.target.value)}
              placeholder="用自己的话说出走法思路，让星宝队长陪你共创…"
              maxLength={140}
              disabled={busy}
              aria-label="输入自然语言编程思路"
            />
            {SpeechCtor && (
              <button
                type="button"
                className={'icon-btn mic-btn ' + (listening ? 'recording' : '')}
                onClick={toggleVoice}
                title={listening ? '点击停止语音' : '语音说出想法'}
                aria-label={listening ? '停止语音输入' : '语音输入想法'}
              >
                {listening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
            <button type="submit" className="btn primary btn-sm" disabled={busy || !idea.trim()}>
              {busy ? '在搭积木…' : '变积木'}
            </button>
          </form>

          {attempts >= 2 && islandCase.observation && (
            <p className="narrate-tip">💡 星球观察提示：{islandCase.observation}</p>
          )}

          {proposal && (
            <div className="cocreate-reply">
              {proposalChanged ? <p role="status">积木或地图变了。想继续的话，再搭一次。</p> : <>
                <p role="status">{proposal.result.message}</p>
                {preview.length > 0 && <>
                  <ul className="proposal-preview" aria-label="新积木预览">
                    {preview.slice(0, 3).map((line, index) => <li key={index}>{line.text}</li>)}
                  </ul>
                  <div className="proposal-actions">
                    <button type="button" className="btn primary btn-sm" disabled={!canApply} onClick={acceptProposal}>换成这套积木</button>
                    <button type="button" className="btn quiet btn-sm" onClick={() => setProposal(null)}>保留原积木</button>
                  </div>
                </>}
              </>}
            </div>
          )}
        </div>
      )}

      {tab === 'narrate' && (
        <div className="cocreate-pane narrate-pane">
          <p className="narrate-tip">点一句话，看看是哪块积木。</p>
          <div className="narrate-list">
            {storyLines.map((line, i) => (
              <button
                type="button"
                key={i}
                className="narrate-line"
                disabled={!line.blockId}
                onClick={() => line.blockId && onFocusClue(line.blockId, null)}
              >
                <span className="narrate-idx">{i + 1}</span>
                <span>{line.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'debug' && (
        <div className="cocreate-pane debug-pane">
          <div className="debug-messages" aria-live="polite">
            {debugTurns.length === 0 ? (
              <p className="debug-welcome">{run ? '布丁走岔了？说说你卡在哪。' : '先试跑一次，再拿着运行线索来问。'}</p>
            ) : (
              debugTurns.map((t, i) => (
                <div key={i} className={'chat-bubble ' + t.role}>
                  <p>{t.content}</p>
                  {t.role === 'assistant' && (t.blockId || t.step) && (
                    <button
                      type="button"
                      className="clue-btn"
                      onClick={() => onFocusClue(t.blockId ?? null, t.step ?? null)}
                    >
                      <Compass size={13} />{t.step ? `定位第 ${t.step} 步并高亮积木` : '高亮相关积木'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
          <div className="debug-chips">
            {debugChips.map(c => (
              <button type="button" key={c} className="example-chip" onClick={() => askDebug(c)} disabled={busy}>{c}</button>
            ))}
          </div>
          <form className="idea-form" onSubmit={e => { e.preventDefault(); askDebug(debugInput); }}>
            <input
              type="text"
              value={debugInput}
              onChange={e => setDebugInput(e.target.value)}
              placeholder="问问星宝队长：为什么彩虹闸门打不开？"
              maxLength={90}
              disabled={busy}
            />
            <button type="submit" className="btn primary btn-sm" disabled={busy || !debugInput.trim()} aria-label="发送">
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
