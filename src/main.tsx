import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Award, BookOpen, Compass, Hammer, Map as MapIcon, Monitor, Settings2, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { AiConfigModal } from './AiConfigModal.tsx';
import { CaseScene } from './CaseScene.tsx';
import { DetectiveJournal } from './DetectiveJournal.tsx';
import { MapStudio } from './MapStudio.tsx';
import { WorldMap } from './WorldMap.tsx';
import { fetchAiStatus, type AiStatus } from './aiClient.ts';
import { storyCases, type IslandCase } from './cases.ts';
import { readProgress, saveProgress, type AdventureProgress } from './progress.ts';
import { isSoundMuted, setSoundMuted } from './sound.ts';
import { decodeStudioShareCase } from './studioShare.ts';
import './style.css';
import './world-map.css';
import './galaxy-theme.css';

type Screen = { kind: 'map' } | { kind: 'case'; id: string } | { kind: 'studio' } | { kind: 'journal' };

const isEmbeddedPhone = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('phone') === '1';

function App() {
  const [progress, setProgress] = useState<AdventureProgress>(readProgress);
  const [screen, setScreen] = useState<Screen>({ kind: 'map' });
  const [muted, setMuted] = useState(isSoundMuted);
  const [aiStatus, setAiStatus] = useState<AiStatus>({ configured: false, model: '' });
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [phonePreview, setPhonePreview] = useState(false);

  useEffect(() => saveProgress(progress), [progress]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);
  useEffect(() => {
    fetchAiStatus().then(setAiStatus).catch(() => undefined);
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('share');
    if (shared) {
      const decoded = decodeStudioShareCase(shared);
      params.delete('share');
      const cleanQuery = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (cleanQuery ? `?${cleanQuery}` : '') + window.location.hash);
      if (decoded.ok) {
        setProgress(prev => ({
          ...prev,
          customCases: [decoded.islandCase, ...prev.customCases].slice(0, 8),
        }));
        setScreen({ kind: 'case', id: decoded.islandCase.id });
      }
    }
  }, []);

  const allCases = [...storyCases, ...progress.customCases];
  const solvedCount = storyCases.filter(c => Boolean(progress.done[c.id])).length;

  function openCase(id: string) {
    setScreen({ kind: 'case', id });
  }

  function addCustomCase(newCase: IslandCase, fromStudio = false) {
    setProgress(prev => ({
      ...prev,
      customCases: [newCase, ...prev.customCases].slice(0, 8),
      studioCreated: prev.studioCreated + (fromStudio ? 1 : 0),
    }));
  }

  function handleSolved(caseId: string, info: { attempts: number; stars: number; usedCoCreate: boolean; usedNarrate: boolean; caughtBug: boolean }) {
    setProgress(prev => {
      const existing = prev.done[caseId];
      return {
        ...prev,
        done: {
          ...prev.done,
          [caseId]: {
            attempts: info.attempts,
            stars: Math.max(existing?.stars ?? 0, info.stars),
            usedCoCreate: info.usedCoCreate || Boolean(existing?.usedCoCreate),
            usedNarrate: info.usedNarrate || Boolean(existing?.usedNarrate),
            explained: existing?.explained,
            solvedAt: Date.now(),
          },
        },
        bugsCaught: prev.bugsCaught + (info.caughtBug ? 1 : 0),
      };
    });
  }

  function recordReflection(id: string) {
    setProgress(current => {
      const record = current.done[id];
      if (!record || record.explained) return current;
      return { ...current, done: { ...current.done, [id]: { ...record, explained: true } } };
    });
  }

  function toggleSound() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  }

  const activeCase = screen.kind === 'case' ? allCases.find(c => c.id === screen.id) ?? storyCases[0] : null;
  const activeIdx = activeCase ? allCases.findIndex(c => c.id === activeCase.id) : -1;
  const nextCase = activeIdx >= 0 ? allCases[activeIdx + 1] : undefined;

  return (
    <div className="game-root">
      <header className="floating-hud">
        <button type="button" className="hud-brand" onClick={() => setScreen({ kind: 'map' })}>
          <span className="hud-logo"><Compass size={20} /></span>
          <span>糖果星球<span className="brand-extra"> · 积木小队</span></span>
        </button>

        <nav className="hud-nav" aria-label="主导航">
          <button type="button" className={screen.kind === 'map' ? 'active' : ''} aria-current={screen.kind === 'map' ? 'page' : undefined} onClick={() => setScreen({ kind: 'map' })}>
            <MapIcon size={16} />星球地图
          </button>
          <button type="button" className={screen.kind === 'studio' ? 'active' : ''} aria-current={screen.kind === 'studio' ? 'page' : undefined} onClick={() => setScreen({ kind: 'studio' })}>
            <Hammer size={16} />建造舱
          </button>
          <button type="button" className={screen.kind === 'journal' ? 'active' : ''} aria-current={screen.kind === 'journal' ? 'page' : undefined} onClick={() => setScreen({ kind: 'journal' })}>
            <BookOpen size={16} />星际手账
          </button>
        </nav>

        <div className="hud-right">
          {!isEmbeddedPhone && (
            <button
              type="button"
              className="icon-btn phone-toggle-btn"
              onClick={() => setPhonePreview(true)}
              aria-label="手机预览"
              title="手机页面预览"
            >
              <Smartphone size={17} />
            </button>
          )}
          <button
            type="button"
            className={'icon-btn ai-settings' + (aiStatus.configured ? ' online' : '')}
            onClick={() => setAiModalOpen(true)}
            aria-label={aiStatus.configured ? `模型设置（已连接 ${aiStatus.model}）` : '模型设置'}
            title={aiStatus.configured ? `已连接 ${aiStatus.model}（点击管理）` : '模型设置（当前离线模式）'}
          >
            <Settings2 size={17} />
          </button>
          <span className="hud-stamps" title="已获主线印章">
            <Award size={15} /><b>{solvedCount}/{storyCases.length}</b>
          </span>
          <button type="button" className="icon-btn" onClick={toggleSound} aria-label={muted ? '开启音效' : '关闭音效'} title={muted ? '开启音效' : '关闭音效'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      {screen.kind === 'map' && (
        <main className="main-full">
          <WorldMap
            cases={storyCases}
            progress={progress}
            aiStatus={aiStatus}
            onSelectCase={openCase}
            onAddCustomCase={c => addCustomCase(c, false)}
            onOpenStudio={() => setScreen({ kind: 'studio' })}
          />
        </main>
      )}

      {screen.kind === 'case' && activeCase && (
        <main className="main-full">
          <CaseScene
            key={activeCase.id}
            islandCase={activeCase}
            nextCase={nextCase}
            alreadyExplained={Boolean(progress.done[activeCase.id]?.explained)}
            onBackMap={() => setScreen({ kind: 'map' })}
            onOpenNext={openCase}
            onSolved={info => handleSolved(activeCase.id, info)}
            onExplained={() => recordReflection(activeCase.id)}
            onTrackCoCreate={() => setProgress(p => ({ ...p, coCreateCount: p.coCreateCount + 1 }))}
          />
        </main>
      )}

      {screen.kind === 'studio' && (
        <MapStudio
          onReturn={() => setScreen({ kind: 'map' })}
          onPublish={c => { addCustomCase(c, true); openCase(c.id); }}
        />
      )}

      {screen.kind === 'journal' && (
        <DetectiveJournal
          cases={storyCases}
          progress={progress}
          aiStatus={aiStatus}
          onReturn={() => setScreen({ kind: 'map' })}
          onSelectCase={openCase}
        />
      )}

      {aiModalOpen && (
        <AiConfigModal
          status={aiStatus}
          onClose={() => setAiModalOpen(false)}
          onUpdated={setAiStatus}
        />
      )}

      {phonePreview && !isEmbeddedPhone && (
        <div
          className="phone-sim-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="手机端页面实时预览"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setProgress(readProgress());
              setPhonePreview(false);
            }
          }}
        >
          <div className="phone-sim-toolbar">
            <span>📱 手机竖屏实时预览（390 × 844 · 可直接点击试玩）</span>
            <button
              type="button"
              className="btn quiet btn-sm"
              onClick={() => {
                setProgress(readProgress());
                setPhonePreview(false);
              }}
            >
              <Monitor size={15} />返回电脑全屏
            </button>
          </div>
          <div className="phone-bezel">
            <div className="phone-notch" aria-hidden="true" />
            <iframe
              src="?phone=1"
              title="积木小队手机端预览"
              className="phone-sim-iframe"
            />
            <div className="phone-home-bar" aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element.');
createRoot(root).render(<App />);
