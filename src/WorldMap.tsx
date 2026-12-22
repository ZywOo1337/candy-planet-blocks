import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, Check, Compass, Star, Wand2, X } from 'lucide-react';
import type { IslandCase } from './cases.ts';
import type { AdventureProgress } from './progress.ts';
import { requestStoryCase, type AiStatus } from './aiClient.ts';
import type { StoryThemeFocus } from './verifier2d.ts';
import { RoverSprite } from './sprites.tsx';
import { sound } from './sound.ts';
import { decodeStudioShareCase } from './studioShare.ts';
import { readWorkspaceDraft } from './workspaceDraft.ts';

interface WorldMapProps {
  cases: IslandCase[];
  progress: AdventureProgress;
  aiStatus: AiStatus;
  onSelectCase: (id: string) => void;
  onAddCustomCase: (c: IslandCase) => void;
  onOpenStudio: () => void;
}

const themeOptions: ReadonlyArray<{ id: StoryThemeFocus; title: string }> = [
  { id: 'loop-corner', title: '拐角亮灯' },
  { id: 'sensor-lamp', title: '能量板巡逻' },
  { id: 'key-gate', title: '彩虹钥匙' },
  { id: 'portal-adventure', title: '星际泡泡' },
];

function PlanetMapArt() {
  return (
    <svg className="planet-map-art" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="planet-body" cx="38%" cy="30%" r="74%">
          <stop offset="0%" stopColor="#f7f3ff" />
          <stop offset="30%" stopColor="#e6dfff" />
          <stop offset="58%" stopColor="#cfc3ef" />
          <stop offset="80%" stopColor="#a898d5" />
          <stop offset="100%" stopColor="#7668aa" />
        </radialGradient>
        <linearGradient id="planet-swirl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b7ddd4" stopOpacity=".55" />
          <stop offset="100%" stopColor="#7d8fd8" stopOpacity=".12" />
        </linearGradient>
        <radialGradient id="moon-glow" cx="40%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#fdfbff" />
          <stop offset="100%" stopColor="#d9ccf7" />
        </radialGradient>
        <linearGradient id="ring-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f0eaff" />
          <stop offset="50%" stopColor="#c9bce9" />
          <stop offset="100%" stopColor="#a8dcd2" />
        </linearGradient>
      </defs>

      <g opacity=".55">
        {[
          [12, 12, 1.1], [26, 22, .8], [42, 8, 1.3], [58, 16, .7], [74, 7, 1], [90, 13, .8],
          [108, 8, 1.2], [124, 16, .7], [140, 9, 1], [150, 24, .8], [8, 44, .9], [18, 56, .7],
          [34, 40, .8], [126, 40, .9], [142, 52, .7], [152, 66, .9], [12, 82, .8], [46, 86, .7],
          [68, 78, .8], [96, 84, .7], [118, 76, .9], [136, 84, .8],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={i % 4 === 0 ? '#e6dcff' : '#ffffff'} opacity={i % 2 ? .5 : .8} />
        ))}
      </g>

      <ellipse cx="80" cy="47" rx="60" ry="23" fill="none" stroke="url(#ring-line)" strokeWidth="2.1" strokeDasharray="5 4" opacity=".55" transform="rotate(-10 80 47)" />
      <circle cx="80" cy="47" r="39" fill="url(#planet-body)" />
      <circle cx="80" cy="47" r="39" fill="none" stroke="#fffdf9" strokeWidth="1.6" opacity=".85" />

      <path d="M47 34 C58 24 78 22 94 30 C104 35 108 44 102 51 C94 60 72 62 58 55 C49 51 43 40 47 34 Z" fill="url(#planet-swirl)" opacity=".75" />
      <path d="M58 63 C70 57 90 58 101 65 C93 73 76 76 64 72 C59 70 56 67 58 63 Z" fill="#e9e1f8" opacity=".6" />
      <path d="M90 24 C99 21 108 26 109 33 C100 31 93 31 87 27 Z" fill="#fffdf9" opacity=".32" />

      <g fill="#ffffff" opacity=".32">
        <ellipse cx="62" cy="40" rx="12" ry="4" />
        <ellipse cx="97" cy="56" rx="14" ry="4.6" />
        <ellipse cx="75" cy="68" rx="8" ry="3" />
      </g>

      <g>
        <circle cx="44" cy="58" r="3.6" fill="#c9b8ea" opacity=".55" />
        <circle cx="44" cy="58" r="1.5" fill="#fffdf9" opacity=".6" />
        <circle cx="112" cy="38" r="4.6" fill="#a8dcd2" opacity=".45" />
        <circle cx="112" cy="38" r="1.9" fill="#fffdf9" opacity=".6" />
        <circle cx="86" cy="73" r="2.8" fill="#e6dcff" opacity=".7" />
        <path d="M31 30 l1.3 3.2 3.4 .3 -2.6 2.3 .8 3.3 -2.9 -1.8 -2.9 1.8 .8 -3.3 -2.6 -2.3 3.4 -.3 Z" fill="#f3edff" opacity=".7" />
      </g>

      <g>
        <circle cx="137" cy="17" r="8.5" fill="url(#moon-glow)" stroke="#fffdf9" strokeWidth="1.2" />
        <circle cx="134" cy="14" r="1.5" fill="#c3b3e6" opacity=".5" />
        <circle cx="140" cy="20" r="1.1" fill="#c3b3e6" opacity=".45" />
      </g>

      <path d="M8 74 C24 68 34 74 46 70" fill="none" stroke="#fffdf9" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 4" opacity=".5" />
      <path d="M116 28 C128 22 142 26 152 20" fill="none" stroke="#fffdf9" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 4" opacity=".5" />
    </svg>
  );
}

export function WorldMap({ cases, progress, aiStatus, onSelectCase, onAddCustomCase, onOpenStudio }: WorldMapProps) {
  const firstUnsolved = cases.find(c => !progress.done[c.id]);
  const [selectedId, setSelectedId] = useState(firstUnsolved?.id ?? cases[0]?.id);
  const [focus, setFocus] = useState<StoryThemeFocus>('loop-corner');
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<Awaited<ReturnType<typeof requestStoryCase>>>(null);
  const [generateError, setGenerateError] = useState(false);
  const [shareInput, setShareInput] = useState('');
  const [shareError, setShareError] = useState<string | null>(null);
  const director = useRef<HTMLDialogElement>(null);
  const shareDialog = useRef<HTMLDialogElement>(null);

  const selectedIndex = Math.max(0, cases.findIndex(c => c.id === selectedId));
  const selected = cases[selectedIndex];
  if (!selected) return null;

  const record = progress.done[selected.id];
  const solvedCount = cases.filter(c => Boolean(progress.done[c.id])).length;
  const totalStars = cases.reduce((sum, c) => sum + (progress.done[c.id]?.stars ?? 0), 0);
  const hasDraft = Boolean(readWorkspaceDraft(`isle2d:${selected.id}`, JSON.stringify(selected.starter)));
  const action = record ? '再玩一次' : hasDraft ? '接着搭' : '出发！';

  function openCase(id: string) {
    sound.tap();
    onSelectCase(id);
  }

  function selectCase(id: string) {
    sound.tap();
    setSelectedId(id);
  }

  async function handleGenerateStory() {
    setGenerateError(false);
    setGenerated(null);
    setGenerating(true);
    try {
      const result = await requestStoryCase(focus);
      if (!result) {
        setGenerateError(true);
        return;
      }
      sound.magic();
      setGenerated(result);
      onAddCustomCase(result.islandCase);
    } catch {
      setGenerateError(true);
    } finally {
      setGenerating(false);
    }
  }

  function handleImportShare(e: FormEvent) {
    e.preventDefault();
    const res = decodeStudioShareCase(shareInput);
    if (!res.ok) {
      setShareError(res.error);
      sound.bump();
      return;
    }
    sound.magic();
    setShareError(null);
    setShareInput('');
    onAddCustomCase(res.islandCase);
    shareDialog.current?.close();
    onSelectCase(res.islandCase.id);
  }

  return (
    <div className="world-map-shell world-home">
      <div className="world-adventure">
        <section className="world-start" aria-labelledby="world-title">
          <h1 id="world-title">{firstUnsolved ? <>糖果星球<span className="title-accent">大冒险</span></> : '糖果星球全亮啦！'}</h1>
          <p className="world-subtitle">12 个关卡，陪布丁把星光灯一盏盏点亮。</p>

          <article className="world-dossier-card" aria-live="polite" aria-atomic="true">
            <div className="dossier-top">
              <span className="dossier-chapter">{selected.landmark}</span>
              <span className="dossier-stars" aria-label={record ? `已获 ${record.stars} 颗星` : '尚未通关'}>
                {[1, 2, 3].map(n => (
                  <Star key={n} size={16} className={record && n <= record.stars ? 'lit' : 'dim'} />
                ))}
              </span>
            </div>

            <div className="dossier-main">
              <div className="dossier-copy">
                <div className="world-current-heading">
                  <span className="world-station-number">{selectedIndex + 1}</span>
                  <span>{selected.title}</span>
                </div>
                <p className="dossier-goal">{selected.goalText}</p>
              </div>
            </div>

            <button type="button" className="btn primary world-start-button" onClick={() => openCase(selected.id)}>
              <Compass size={21} aria-hidden="true" />{action}<ArrowRight size={19} aria-hidden="true" />
            </button>
          </article>

          <div className="world-quick-links" role="group" aria-label="更多玩法">
            <button type="button" className="quick-link" onClick={() => { sound.tap(); onOpenStudio(); }}>建造舱</button>
            <button type="button" className="quick-link" onClick={() => { sound.tap(); director.current?.showModal(); }}>变新关卡</button>
            <button type="button" className="quick-link" onClick={() => { sound.tap(); setShareError(null); shareDialog.current?.showModal(); }}>星球口令</button>
          </div>
        </section>

        <figure className="world-atlas" aria-label="糖果星球探险地图">
          <div className="world-map-picture">
            <PlanetMapArt />
            <div className="map-clouds" aria-hidden="true"><i /><i /><i /></div>
            <div className="lighthouse-beam" aria-hidden="true" />

            <svg className="world-map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={cases.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.pin.x} ${c.pin.y}`).join(' ')} />
            </svg>

            <div
              className="map-rover-token world-map-rover"
              style={{ left: `${selected.pin.x}%`, top: `${Math.max(10, selected.pin.y - 9)}%` }}
              aria-hidden="true"
            >
              <RoverSprite mood={record ? 'happy' : 'idle'} />
            </div>

            {cases.map((item, index) => {
              const cleared = progress.done[item.id];
              const isNext = firstUnsolved?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`world-map-stop${cleared ? ' is-solved' : ''}${isNext ? ' is-next' : ''}`}
                  style={{ left: `${item.pin.x}%`, top: `${item.pin.y}%` }}
                  onClick={() => selectCase(item.id)}
                  onDoubleClick={() => openCase(item.id)}
                  aria-label={`第 ${index + 1} 关，${item.landmark}${cleared ? `，已通关，${cleared.stars} 星` : ''}`}
                  aria-pressed={item.id === selected.id}
                >
                  <span className="world-map-stop-number" aria-hidden="true">{index + 1}</span>
                  <span className="world-map-stop-title">{item.landmark}</span>
                  {cleared && <span className="world-map-stop-check" aria-hidden="true"><Check size={11} strokeWidth={3} /></span>}
                </button>
              );
            })}
          </div>
          <figcaption className="world-map-caption">
            <span>已点亮 {solvedCount} / {cases.length}</span>
            <span><Star size={15} aria-hidden="true" />{totalStars} / {cases.length * 3}</span>
          </figcaption>

          {progress.customCases.length > 0 && (
            <div className="world-custom-strip" aria-label="我的关卡">
              <div className="custom-strip-pills">
                {progress.customCases.map(c => (
                  <button
                    type="button"
                    className={'custom-case-chip' + (progress.done[c.id] ? ' solved' : '')}
                    key={c.id}
                    onClick={() => openCase(c.id)}
                  >
                    {progress.done[c.id] && <Check size={12} aria-hidden="true" />}
                    <span>{c.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </figure>
      </div>

      <dialog
        ref={director}
        className="story-modal world-story-dialog"
        aria-labelledby="director-title"
        onClick={e => { if (e.target === e.currentTarget) director.current?.close(); }}
      >
        <div className="modal-head">
          <h2 id="director-title">变个新星球关卡</h2>
          <button type="button" className="icon-btn" onClick={() => director.current?.close()} aria-label="关闭"><X size={19} /></button>
        </div>
        <p className="modal-desc">{aiStatus.configured ? '选一种机关，请星宝队长出新题：' : '选一种机关，变出新关卡：'}</p>
        <div className="theme-grid" role="group" aria-label="关卡主题">
          {themeOptions.map(option => (
            <button
              type="button"
              key={option.id}
              className={`theme-card${focus === option.id ? ' selected' : ''}`}
              aria-pressed={focus === option.id}
              disabled={generating}
              onClick={() => setFocus(option.id)}
            >
              <b>{option.title}</b>
            </button>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn primary" onClick={handleGenerateStory} disabled={generating}>
            <Wand2 size={16} aria-hidden="true" />{generating ? '正在变新题…' : '变出新关卡'}
          </button>
        </div>
        {generateError && <p className="world-story-error" role="alert">没变出来，再试一次吧。</p>}
        {generated && (
          <div className="verify-box" aria-live="polite">
            <div className="verify-box-head">
              <div>
                <h3>{generated.islandCase.title}</h3>
                <p>{generated.islandCase.goalText}</p>
              </div>
              <button type="button" className="btn primary" onClick={() => {
                director.current?.close();
                openCase(generated.islandCase.id);
              }}>
                去玩<ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog
        ref={shareDialog}
        className="story-modal world-story-dialog"
        aria-labelledby="share-dialog-title"
        onClick={e => { if (e.target === e.currentTarget) shareDialog.current?.close(); }}
      >
        <div className="modal-head">
          <h2 id="share-dialog-title">输入星球口令</h2>
          <button type="button" className="icon-btn" onClick={() => shareDialog.current?.close()} aria-label="关闭"><X size={19} /></button>
        </div>
        <form className="cfg-form" onSubmit={handleImportShare}>
          <label>
            <span>粘贴同学分享的口令</span>
            <input
              type="text"
              value={shareInput}
              onChange={e => { setShareInput(e.target.value); setShareError(null); }}
              placeholder="BD2-..."
              autoFocus
            />
          </label>
          {shareError && <div className="cfg-notice err" role="alert"><span>{shareError}</span></div>}
          <div className="modal-actions">
            <button type="button" className="btn quiet" onClick={() => shareDialog.current?.close()}>取消</button>
            <button type="submit" className="btn primary" disabled={!shareInput.trim()}>
              开始闯关<ArrowRight size={15} />
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
