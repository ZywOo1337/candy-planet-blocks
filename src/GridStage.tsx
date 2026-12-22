import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, Crosshair, Eye, Flag, KeyRound, Lightbulb, MapPin, Pause, Play, RotateCcw, SkipForward, Star, X,
} from 'lucide-react';
import {
  coordKey,
  type Dir, type Frame, type FrameEvent, type GridGoal, type GridScene, type RoverState,
} from './engine2d.ts';
import type { StoryLine } from './cases.ts';
import {
  AvatarPortrait, GateSprite, KeySprite, LampSprite, PortalSprite, PuddleSprite, RockSprite, RoverSprite, StarSprite,
} from './sprites.tsx';
import { sound } from './sound.ts';
import { compareGuess, type Guess, type GuessMode } from './prediction2d.ts';

type RoverMood = 'idle' | 'working' | 'happy' | 'oops' | 'portal';

const dirRotation: Record<Dir, number> = { E: 0, S: 90, W: 180, N: -90 };

const eventChipMeta: Record<FrameEvent, { badge: string; short: string; tone: string }> = {
  move: { badge: '→', short: '前进', tone: 'move' },
  jump: { badge: '↷', short: '跳过果冻池', tone: 'move' },
  turn: { badge: '↻', short: '转向', tone: 'turn' },
  light: { badge: '✦', short: '亮星光灯', tone: 'action' },
  collect: { badge: '★', short: '收糖果星', tone: 'action' },
  key: { badge: '🔑', short: '拿彩虹钥匙', tone: 'action' },
  portal: { badge: '◎', short: '星际泡泡', tone: 'portal' },
  repeat: { badge: '⟳', short: '循环', tone: 'cond' },
  if: { badge: '?', short: '判断', tone: 'cond' },
  bump: { badge: '!', short: '受阻', tone: 'err' },
  puddle: { badge: '!', short: '掉进果冻池', tone: 'err' },
  gate: { badge: '🔒', short: '闸门锁住', tone: 'err' },
};

interface TrailSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  portal: boolean;
}

function buildTrail(start: { x: number; y: number }, slice: Frame[]): TrailSegment[] {
  const segs: TrailSegment[] = [];
  let px = start.x;
  let py = start.y;
  for (const f of slice) {
    if (f.state.x !== px || f.state.y !== py) {
      segs.push({ x1: px, y1: py, x2: f.state.x, y2: f.state.y, portal: f.event === 'portal' });
      px = f.state.x;
      py = f.state.y;
    }
  }
  return segs;
}

interface GridStageProps {
  themeId: string;
  sceneName: string;
  scene: GridScene;
  goal: GridGoal;
  state: RoverState;
  frames: Frame[];
  cursor: number;
  playing: boolean;
  speed: 'slow' | 'normal' | 'fast';
  solved: boolean;
  earnedStars: number;
  nextLabel: string;
  onNextCase: () => void;
  focusCells: string[];
  storyLine: StoryLine | null;
  storyHasMore: boolean;
  onNextStory: () => void;
  onDismissStory: () => void;
  maps: string[];
  mapIndex: number;
  onMap: (index: number) => void;
  onRun: (guess?: Guess) => void;
  onPause: () => void;
  onStep: () => void;
  onBackStep: () => void;
  onJumpStep: (step: number) => void;
  onFinish: () => void;
  onResetRun: () => void;
  onSpeed: (s: 'slow' | 'normal' | 'fast') => void;
  canRun: boolean;
  guessMode: GuessMode;
  runGuess: Guess | null;
}

export function GridStage({
  themeId, sceneName, scene, goal, state, frames, cursor, playing, speed, solved, earnedStars, nextLabel, onNextCase, focusCells,
  storyLine, storyHasMore, onNextStory, onDismissStory,
  maps, mapIndex, onMap, onRun, onPause, onStep, onBackStep, onJumpStep, onFinish, onResetRun, onSpeed, canRun, guessMode, runGuess,
}: GridStageProps) {
  const [draft, setDraft] = useState<{ scene: GridScene; cells: string[]; empty: boolean } | null>(null);
  const [inspection, setInspection] = useState<{ scene: GridScene; text: string } | null>(null);
  const [dismissedWinForRun, setDismissedWinForRun] = useState<Frame[] | null>(null);
  const activeChipRef = useRef<HTMLButtonElement>(null);
  const showWinModal = solved && dismissedWinForRun !== frames;

  const activeDraft = draft?.scene === scene ? draft : null;
  const predictedCells = activeDraft?.cells ?? runGuess?.cells ?? [];
  const inspectedTip = inspection?.scene === scene ? inspection.text : null;
  const atEnd = frames.length > 0 && cursor >= frames.length;
  const comparison = atEnd && !activeDraft && runGuess ? compareGuess(runGuess, state, scene) : null;

  const tileMap = new Map(scene.tiles.map(t => [coordKey(t.x, t.y), t]));
  const playedFrames = frames.slice(0, cursor);
  const currentFrame = frames[Math.min(cursor, frames.length) - 1];
  const visited = new Set(playedFrames.map(f => coordKey(f.state.x, f.state.y)));
  if (cursor > 0) visited.add(coordKey(scene.start.x, scene.start.y));
  const trail = cursor > 0 ? buildTrail(scene.start, playedFrames) : [];

  useEffect(() => {
    activeChipRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [cursor]);

  const mood: RoverMood = solved ? 'happy'
    : state.blocked ? 'oops'
      : state.teleported ? 'portal'
        : playing ? 'working' : 'idle';
  const isJumping = playing && currentFrame?.event === 'jump';
  const bubble = solved ? '修复成功！'
    : state.teleported ? '咻——泡泡传送！'
      : state.blocked ? '哎呀受阻！' : undefined;

  const targetLampTotal = goal.lit?.length ?? 0;
  const litTargets = goal.lit?.filter(cell => state.lit.includes(cell)).length ?? 0;
  const targetCollectTotal = goal.collected?.length ?? 0;

  const isLights = guessMode === 'lights';
  const showGuess = !playing && frames.length === 0;

  function play() {
    if (!activeDraft) {
      setDraft(null);
      onRun();
      return;
    }
    if (!activeDraft.cells.length && !activeDraft.empty) return;
    onRun({ mode: guessMode, cells: activeDraft.cells });
    setDraft(null);
  }

  function handleTileClick(x: number, y: number) {
    const key = coordKey(x, y);
    if (activeDraft) {
      if (isLights && !tileMap.get(key)?.lamp) return;
      sound.tap();
      const cells = activeDraft.cells;
      setDraft({ scene, empty: false, cells: !isLights ? [key] : cells.includes(key) ? cells.filter(cell => cell !== key) : [...cells, key] });
      return;
    }
    const tile = tileMap.get(key);
    const notes: string[] = [];
    if (tile?.color === 'blue') notes.push('蓝莓能量板');
    if (tile?.color === 'orange') notes.push('蜜桃能量板');
    if (tile?.rock) notes.push('大陨石，要绕开');
    if (tile?.puddle) notes.push('果冻池，跳过去');
    if (tile?.lamp) notes.push('星光灯');
    if (tile?.key) notes.push('彩虹钥匙，能开闸门');
    if (tile?.gate) notes.push(state.hasKey ? '已打开的彩虹闸门' : '锁住的彩虹闸门');
    if (tile?.portal) notes.push(`星际泡泡 ${tile.portal}`);
    if (tile?.star) notes.push('糖果星');
    if (!notes.length) notes.push('糖果星地表');
    setInspection({ scene, text: notes.join(' · ') });
  }

  return (
    <section className="diorama-card" aria-label="2D 糖果星球救援舞台">
      <div className="diorama-head">
        <div className="diorama-title">
          <span className="theme-dot" data-theme={themeId} aria-hidden="true" />
          <h2>{sceneName}</h2>
        </div>
        <div className="diorama-hud">
          {targetLampTotal > 0 && (
            <span className="hud-pill lamp" aria-label={`已点亮 ${litTargets} 盏目标灯，共 ${targetLampTotal} 盏`}><Lightbulb size={15} />{litTargets}/{targetLampTotal}</span>
          )}
          {targetCollectTotal > 0 && (
            <span className="hud-pill star"><Star size={13} />{state.collected.length}/{targetCollectTotal}</span>
          )}
          {scene.tiles.some(t => t.key) && (
            <span className={'hud-pill key ' + (state.hasKey ? 'got' : '')}>
              <KeyRound size={13} />{state.hasKey ? '已拿彩虹钥匙' : '待找彩虹钥匙'}
            </span>
          )}
        </div>
      </div>

      {maps.length > 1 && (
        <div className="map-switch-bar" role="group" aria-label="双地图切换">
          {maps.map((m, i) => (
            <button type="button" key={m} aria-pressed={i === mapIndex} onClick={() => onMap(i)}>{m}</button>
          ))}
        </div>
      )}

      {activeDraft && <div className="case-guess-prompt">
        {isLights ? <Lightbulb size={20} /> : <MapPin size={20} />}
        <strong>{isLights ? '点出你猜会亮的星光灯。' : '点一下布丁会停的格子。'}</strong>
        {isLights && <button type="button" aria-pressed={activeDraft.empty}
          onClick={() => setDraft({ scene, cells: [], empty: !activeDraft.empty })}>一盏也不亮</button>}
        <button type="button" className="icon-btn" aria-label="取消猜测" onClick={() => setDraft(null)}><X size={16} /></button>
      </div>}

      <div className={'diorama-board-wrap' + (solved ? ' board-solved' : '')} data-theme={themeId}>
        {solved && (
          <div className="confetti-burst" aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
          </div>
        )}
        {showWinModal && (
          <div className="victory-cute-overlay" role="status" aria-live="polite">
            <div className="victory-cute-card">
              <div className="cute-win-title" aria-label="恭喜通关！">
                {['恭', '喜', '通', '关', '！'].map((ch, idx) => (
                  <span key={idx} className="cute-char" style={{ '--char-idx': idx } as CSSProperties}>{ch}</span>
                ))}
              </div>
              <div className="victory-big-stars" aria-label={`获得 ${earnedStars} 颗星`}>
                {[1, 2, 3].map(n => (
                  <span key={n} className={'big-star-wrap' + (n <= earnedStars ? ' lit' : ' dim')} style={{ '--star-idx': n } as CSSProperties}>
                    <Star size={32} />
                  </span>
                ))}
              </div>
              <div className="victory-cute-actions">
                <button type="button" className="btn quiet btn-sm" onClick={() => setDismissedWinForRun(frames)}>
                  <Eye size={15} />看棋盘
                </button>
                <button type="button" className="btn primary btn-sm" onClick={onNextCase}>
                  {nextLabel}<ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        )}
        <div
          className={'grid-2d' + (activeDraft ? ' predict-cursor' : '')}
          style={{ '--cols': scene.cols, '--rows': scene.rows } as CSSProperties}
        >
          {Array.from({ length: scene.rows }, (_, y) =>
            Array.from({ length: scene.cols }, (_, x) => {
              const key = coordKey(x, y);
              const tile = tileMap.get(key);
              const isStart = scene.start.x === x && scene.start.y === y;
              const isLit = state.lit.includes(key);
              const isCollected = state.collected.includes(key);
              const hasStar = Boolean(tile?.star && !isCollected);
              const hasKey = Boolean(tile?.key && !isCollected);
              const gateOpen = Boolean(tile?.gate && state.hasKey);
              const isVisited = visited.has(key);
              const isFocus = focusCells.includes(key);
              const isGoalPos = tile?.goal || goal.pos === key;
              const picked = predictedCells.includes(key);
              const mismatch = comparison?.wrong.includes(key);
              const missed = comparison?.missed.includes(key);
              const matched = Boolean(comparison && picked && !mismatch);
              const object = isStart ? '，起点' : tile?.lamp ? '，星光灯' : tile?.rock ? '，陨石'
                : tile?.puddle ? '，果冻池' : tile?.key ? '，彩虹钥匙' : tile?.gate ? '，彩虹闸门'
                  : tile?.star ? '，糖果星' : tile?.portal ? `，星际泡泡 ${tile.portal}` : isGoalPos ? '，目标' : '';

              const cls = [
                'g-tile g-tile-btn',
                (x + y) % 2 === 1 && 'alt',
                tile?.color && `terrain-${tile.color}`,
                tile?.rock && 'terrain-rock',
                tile?.puddle && 'terrain-puddle',
                tile?.gate && (gateOpen ? 'terrain-gate-open' : 'terrain-gate-locked'),
                tile?.portal && 'terrain-portal',
                isLit && 'tile-lit',
                isVisited && !tile?.rock && 'tile-visited',
                isFocus && 'tile-focus',
                picked && 'tile-predicted',
                (mismatch || missed) && 'tile-guess-diff',
              ].filter(Boolean).join(' ');

              return (
                <button
                  key={key}
                  type="button"
                  className={cls}
                  onClick={() => handleTileClick(x, y)}
                  disabled={Boolean(activeDraft && isLights && !tile?.lamp)}
                  aria-label={`第 ${y + 1} 行，第 ${x + 1} 格${object}${mismatch ? '，猜中的位置与实际不同' : missed ? '，实际结果的位置' : ''}`}
                  aria-pressed={activeDraft ? picked : undefined}
                >
                  {isGoalPos && <span className="tile-flag-pin" title="目标位置"><Flag size={10} /></span>}
                  {isStart && <span className="tile-start-tag">起点</span>}
                  {(picked || missed) && <span className={'pred-pin' + (mismatch ? ' missed' : missed ? ' actual' : '')} aria-hidden="true">
                    {mismatch ? <X size={11} /> : missed || matched ? <Check size={11} /> : isLights ? <Lightbulb size={11} /> : <MapPin size={11} />}
                  </span>}

                  <span className="tile-center">
                    {tile?.rock ? (
                      <RockSprite />
                    ) : tile?.puddle ? (
                      <PuddleSprite />
                    ) : tile?.gate ? (
                      <GateSprite open={gateOpen} />
                    ) : tile?.portal ? (
                      <PortalSprite label={tile.portal} />
                    ) : hasKey ? (
                      <KeySprite />
                    ) : hasStar ? (
                      <StarSprite />
                    ) : tile?.lamp || isLit ? (
                      <LampSprite lit={isLit} />
                    ) : null}
                  </span>

                  {hasStar && (tile?.lamp || isLit) && (
                    <span className={'tile-sub-lamp' + (isLit ? ' lit' : '')}><Lightbulb size={11} /></span>
                  )}
                </button>
              );
            }),
          )}

          {/* Live SVG Rover Route Breadcrumb Trail & Portal Arcs */}
          {trail.length > 0 && (
            <svg
              className="rover-trail-svg"
              viewBox={`0 0 ${scene.cols * 100} ${scene.rows * 100}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {trail.map((seg, i) => {
                const x1 = (seg.x1 + 0.5) * 100;
                const y1 = (seg.y1 + 0.5) * 100;
                const x2 = (seg.x2 + 0.5) * 100;
                const y2 = (seg.y2 + 0.5) * 100;
                if (seg.portal) {
                  const cx = (x1 + x2) / 2;
                  const cy = Math.min(y1, y2) - 42;
                  return (
                    <path
                      key={i}
                      d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                      className="trail-portal-arc"
                    />
                  );
                }
                return (
                  <g key={i}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} className="trail-step-line" />
                    <circle cx={x2} cy={y2} r={8} className="trail-step-dot" />
                  </g>
                );
              })}
              {state.blocked && (
                <circle
                  cx={(state.x + 0.5) * 100}
                  cy={(state.y + 0.5) * 100}
                  r={34}
                  className="trail-bump-ring"
                />
              )}
            </svg>
          )}

          {/* Expressive Directional Detective Rover */}
          <div
            className={'rover-2d-layer mood-' + mood + (isJumping ? ' is-jumping' : '')}
            style={{
              left: `${((state.x + 0.5) / scene.cols) * 100}%`,
              top: `${((state.y + 0.5) / scene.rows) * 100}%`,
            }}
            aria-hidden="true"
          >
            {bubble && <span className="rover-speech">{bubble}</span>}
            <div className="rover-2d-body">
              <span
                className="rover-dir-arrow"
                style={{ transform: `rotate(${dirRotation[state.dir]}deg)` }}
                title="布丁当前朝向"
              >
                <span className="dir-tip" />
              </span>
              <RoverSprite mood={mood} />
            </div>
          </div>
        </div>
      </div>

      {comparison && (
        <div className="predict-score-bar" role="status">
          {comparison.correct ? <Check size={16} /> : <Crosshair size={16} />}
          <span>{comparison.correct ? '猜对了！和你标的一样。'
            : isLights ? `你猜 ${predictedCells.length} 盏，实际亮了 ${comparison.actual.length} 盏。看看标记的位置。`
              : '布丁停在打勾的格子。再看一遍，它是怎么走到那里的？'}</span>
        </div>
      )}

      {inspectedTip && !storyLine && (
        <div className="tile-tip-bar">
          <span>🔎 {inspectedTip}</span>
          <button type="button" onClick={() => setInspection(null)}>收起</button>
        </div>
      )}

      {storyLine && (
        <div className="story-dialog-strip" role="region" aria-label="角色剧情对话">
          <AvatarPortrait speaker={storyLine.speaker} />
          <div className="story-dialog-text">
            <strong>{storyLine.name}</strong>
            <p>{storyLine.text}</p>
          </div>
          <div className="story-dialog-actions">
            {storyHasMore ? (
              <button type="button" className="btn-story" onClick={onNextStory}>
                继续<ChevronRight size={15} />
              </button>
            ) : (
              <button type="button" className="btn-story quiet" onClick={onDismissStory}>
                明白了！
              </button>
            )}
          </div>
        </div>
      )}

      <div className="diorama-controls">
        <div className="control-left">
          {playing ? (
            <button type="button" className="btn primary" onClick={onPause}><Pause size={16} />暂停</button>
          ) : (
            <button type="button" className="btn primary" onClick={play} disabled={!canRun || Boolean(activeDraft && !activeDraft.empty && !activeDraft.cells.length)}>
              <Play size={16} fill="currentColor" />{frames.length > 0 && cursor > 0 && cursor < frames.length && !activeDraft ? '继续跑' : atEnd && !activeDraft ? '再跑一遍' : '让布丁出发'}
            </button>
          )}
          {showGuess && !activeDraft && canRun && (
            <button type="button" className="btn quiet" onClick={() => { sound.tap(); setDraft({ scene, cells: [], empty: false }); }}>
              {isLights ? <Lightbulb size={16} /> : <MapPin size={16} />}{isLights ? '猜哪盏灯会亮' : '猜布丁会停哪'}
            </button>
          )}
          {!activeDraft && (
            <button type="button" className="btn quiet btn-sm" onClick={onStep} disabled={!canRun || atEnd} title="单步执行（键盘 →）">
              走一步<ChevronRight size={15} />
            </button>
          )}
          {frames.length > 3 && !atEnd && !activeDraft && (
            <button type="button" className="btn quiet btn-sm" onClick={onFinish}><SkipForward size={15} />看结果</button>
          )}
        </div>

        {frames.length > 0 && !activeDraft && (
          <div className="control-right">
            <button type="button" className="icon-btn" onClick={onBackStep} disabled={cursor === 0} aria-label="上一步" title="上一步（键盘 ←）"><ChevronLeft size={17} /></button>
            <button type="button" className="icon-btn" onClick={onResetRun} aria-label="回到起点" title="回到起点"><RotateCcw size={15} /></button>
            <div className="speed-pills" role="group" aria-label="运行速度">
              {(['slow', 'normal', 'fast'] as const).map(s => (
                <button type="button" key={s} aria-pressed={speed === s} onClick={() => onSpeed(s)}>
                  {s === 'slow' ? '慢' : s === 'normal' ? '正常' : '快'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Action Filmstrip Timeline */}
      {frames.length > 0 && !activeDraft && (
        <div className="trace-filmstrip-wrap" aria-label="动作胶片回放时间轴">
          <div className="trace-filmstrip" role="list">
            {frames.map((frame, i) => {
              const stepNum = i + 1;
              const isCurrent = cursor === stepNum;
              const meta = eventChipMeta[frame.event];
              return (
                <button
                  key={stepNum}
                  ref={isCurrent ? activeChipRef : undefined}
                  type="button"
                  role="listitem"
                  className={`trace-chip tone-${meta.tone}${isCurrent ? ' active' : ''}${stepNum < cursor ? ' passed' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onJumpStep(stepNum)}
                  title={frame.description}
                >
                  <span className="trace-chip-num">{stepNum}</span>
                  <span>{meta.badge} {meta.short}</span>
                </button>
              );
            })}
          </div>
          {currentFrame && (
            <p className="trace-caption-line">
              <b>第 {cursor}/{frames.length} 步</b>
              <span>{currentFrame.description}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
