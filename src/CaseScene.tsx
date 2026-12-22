import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Award, Bug, Check, CircleAlert, Code2, Footprints, Lightbulb, Map, Plus, Puzzle, RotateCcw, Star, Trash2, Undo2,
} from 'lucide-react';
import type { Blockly2DHandle, QuickBlockKind } from './Blockly2D.tsx';
import { BlockEditorBoundary } from './BlockEditorBoundary.tsx';
import { CaseReflectionCard } from './CaseReflectionCard.tsx';
import { caseReflections } from './caseReflections.ts';
import { CoCreatePanel } from './CoCreatePanel.tsx';
import { GridStage } from './GridStage.tsx';
import {
  compileToPython, countBlocks2D, getFeedback2D, meetsGoal2D, runProgram2D,
  type Block, type Run2D,
} from './engine2d.ts';
import type { IslandCase } from './cases.ts';
import { sound } from './sound.ts';
import { chooseGuessMode, type Guess } from './prediction2d.ts';

const Blockly2D = lazy(() => import('./Blockly2D.tsx').then(m => ({ default: m.Blockly2D })));

interface CaseSceneProps {
  islandCase: IslandCase;
  nextCase?: IslandCase;
  alreadyExplained: boolean;
  onBackMap: () => void;
  onOpenNext: (id: string) => void;
  onSolved: (info: { attempts: number; stars: number; usedCoCreate: boolean; usedNarrate: boolean; caughtBug: boolean }) => void;
  onExplained: () => void;
  onTrackCoCreate: () => void;
}

const speedMs = { slow: 560, normal: 300, fast: 130 };
const quickBlocks: ReadonlyArray<{ kind: QuickBlockKind; label: string }> = [
  { kind: 'move', label: '前进' }, { kind: 'light', label: '点灯' }, { kind: 'turn', label: '转弯' },
  { kind: 'collect', label: '收糖果星' }, { kind: 'repeat', label: '重复' },
  { kind: 'if', label: '如果' }, { kind: 'ifElse', label: '如果／否则' }, { kind: 'jump', label: '跳过果冻池' },
];
type Pane = 'stage' | 'workbench';

export function CaseScene({
  islandCase, nextCase, alreadyExplained, onBackMap, onOpenNext, onSolved, onExplained, onTrackCoCreate,
}: CaseSceneProps) {
  const editorRef = useRef<Blockly2DHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const workbenchRef = useRef<HTMLDivElement>(null);
  const programKey = useRef(JSON.stringify([islandCase.starter, 0]));
  const [program, setProgram] = useState<Block[]>(islandCase.starter);
  const [disconnected, setDisconnected] = useState(0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [showPython, setShowPython] = useState(false);
  const [mapIndex, setMapIndex] = useState(0);
  const [runs, setRuns] = useState<Run2D[] | null>(null);
  const [passes, setPasses] = useState<boolean[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [solved, setSolved] = useState(false);
  const [earnedStars, setEarnedStars] = useState(3);
  const [attempts, setAttempts] = useState(0);
  const [usedCoCreate, setUsedCoCreate] = useState(false);
  const [usedNarrate, setUsedNarrate] = useState(false);
  const [hasPlantedBug, setHasPlantedBug] = useState(false);
  const [clueBlockId, setClueBlockId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>('stage');
  const [addTarget, setAddTarget] = useState<{ after: string | null } | null>(null);
  const [addProblem, setAddProblem] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [editorFailed, setEditorFailed] = useState(false);
  const [prediction, setPrediction] = useState<{ map: number; guess: Guess } | null>(null);

  const [storyMode, setStoryMode] = useState<'intro' | 'epilogue' | 'none'>('intro');
  const [storyIdx, setStoryIdx] = useState(0);

  const activeScene = mapIndex === 1 && islandCase.alternate ? islandCase.alternate.scene : islandCase.scene;
  const activeGoal = mapIndex === 1 && islandCase.alternate ? islandCase.alternate.goal : islandCase.goal;
  const activeSceneName = mapIndex === 1 && islandCase.alternate ? islandCase.alternate.name : islandCase.sceneName;

  const activeRun = runs ? runs[mapIndex] ?? runs[0] : null;
  const frames = activeRun?.frames ?? [];
  const atEnd = frames.length > 0 && cursor >= frames.length;
  const currentFrame = frames[Math.min(cursor, frames.length) - 1];
  const roverState = currentFrame?.state ?? activeRun?.initial ?? runProgram2D([], activeScene).initial;
  const feedback = activeRun && atEnd ? getFeedback2D(activeRun, activeGoal) : null;
  const highlightedBlock = clueBlockId ?? (cursor > 0 ? currentFrame?.blockId ?? null : null);

  const blockCount = countBlocks2D(program);
  const pyLines = showPython ? compileToPython(program) : [];

  const storyList = storyMode === 'intro' ? islandCase.intro : storyMode === 'epilogue' ? islandCase.epilogue : [];
  const currentStoryLine = storyList[storyIdx] ?? null;
  const reflection = caseReflections[islandCase.id];
  const canJump = islandCase.unlock === 'jump' || islandCase.unlock === 'full';
  const canCondition = islandCase.unlock === 'sensor' || islandCase.unlock === 'full';
  const availableQuickBlocks = quickBlocks.filter(({ kind }) =>
    (kind !== 'jump' || canJump) && ((kind !== 'if' && kind !== 'ifElse') || canCondition));

  useEffect(() => {
    if (!playing || !activeRun) return;
    if (cursor >= frames.length) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setCursor(c => c + 1), speedMs[speed]);
    return () => window.clearTimeout(id);
  }, [playing, cursor, frames.length, activeRun, speed]);

  useEffect(() => {
    if (!playing || !currentFrame) return;
    if (currentFrame.event === 'bump' || currentFrame.event === 'puddle' || currentFrame.event === 'gate') sound.bump();
    else if (currentFrame.event === 'portal') sound.portal();
    else if (currentFrame.event === 'key') sound.key();
    else if (currentFrame.event === 'collect') sound.star();
    else if (currentFrame.event === 'light') sound.light();
    else if (currentFrame.event === 'jump') sound.jump();
    else if (currentFrame.event === 'turn') sound.turn();
    else if (currentFrame.event === 'move') sound.move();
  }, [playing, cursor, currentFrame]);

  useEffect(() => {
    if (!atEnd || !runs || solved) return;
    if (passes.length > 0 && passes.every(Boolean)) {
      const stars = blockCount <= islandCase.parBlocks ? 3 : blockCount <= islandCase.parBlocks + 3 ? 2 : 1;
      setEarnedStars(stars);
      setSolved(true);
      setStoryMode('epilogue');
      setStoryIdx(0);
      sound.win();
      onSolved({ attempts, stars, usedCoCreate, usedNarrate, caughtBug: hasPlantedBug });
      setHasPlantedBug(false);
    }
  }, [atEnd, runs, passes, solved, attempts, blockCount, islandCase.parBlocks, usedCoCreate, usedNarrate, hasPlantedBug, onSolved]);

  function openPane(next: Pane) {
    if (next === pane) return;
    setPane(next);
    if (!window.matchMedia('(max-width: 960px)').matches) return;
    const panel = next === 'stage' ? stageRef.current : workbenchRef.current;
    requestAnimationFrame(() => {
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start' });
    });
  }

  function clearRun() {
    setRuns(null);
    setPasses([]);
    setPrediction(null);
    setPlaying(false);
    setCursor(0);
    setClueBlockId(null);
  }

  function startRun(autoplay = true, guess?: Guess) {
    if (!program.length || disconnected > 0) return;
    setStoryMode('none');
    setClueBlockId(null);
    const list: Run2D[] = [runProgram2D(program, islandCase.scene)];
    const passList: boolean[] = [meetsGoal2D(list[0], islandCase.goal)];
    if (islandCase.alternate) {
      list.push(runProgram2D(program, islandCase.alternate.scene));
      passList.push(meetsGoal2D(list[1], islandCase.alternate.goal));
    }
    const failIdx = passList.findIndex(p => !p);
    const targetMap = guess || failIdx < 0 ? mapIndex : failIdx;
    setMapIndex(targetMap);
    setPrediction(guess ? { map: targetMap, guess } : null);
    setRuns(list);
    setPasses(passList);
    setAttempts(n => n + 1);
    setCursor(autoplay ? 0 : 1);
    setPlaying(autoplay);
    if (!passList.every(Boolean)) setSolved(false);
  }

  function handleRunClick(guess?: Guess) {
    if (!guess && activeRun && cursor < frames.length) {
      setPlaying(true);
      openPane('stage');
      return;
    }
    startRun(true, guess);
    openPane('stage');
  }

  function handleStepClick() {
    if (!activeRun || cursor >= frames.length) {
      startRun(false);
      return;
    }
    setPlaying(false);
    setClueBlockId(null);
    setCursor(c => Math.min(frames.length, c + 1));
  }

  function handleMapChange(nextIdx: number) {
    if (nextIdx === mapIndex) return;
    setMapIndex(nextIdx);
    setPlaying(false);
    setClueBlockId(null);
    if (runs && runs[nextIdx]) {
      setCursor(runs[nextIdx].frames.length);
    } else {
      setCursor(0);
    }
  }

  function handleProgramChange(next: Block[], orphans: number) {
    setEditorReady(true);
    const nextKey = JSON.stringify([next, orphans]);
    if (nextKey === programKey.current) return;
    programKey.current = nextKey;
    setProgram(next);
    setDisconnected(orphans);
    clearRun();
    setSolved(false);
    if (storyMode === 'epilogue') setStoryMode('none');
  }

  function handleApplyBlocks(blocks: Block[], plantedBug: boolean) {
    if (!editorRef.current || blocks.length === 0) return;
    editorRef.current.loadProgram(blocks);
    setUsedCoCreate(true);
    setHasPlantedBug(plantedBug);
    clearRun();
    setSolved(false);
    onTrackCoCreate();
  }

  function addQuickBlock(kind: QuickBlockKind) {
    if (!addTarget) return;
    const added = editorRef.current?.addBlock(kind, addTarget.after);
    setAddProblem(!added);
    if (added) setAddTarget(null);
  }

  function handleFocusClue(blockId: string | null, step: number | null) {
    if (step !== null && activeRun) {
      setPlaying(false);
      setCursor(Math.max(1, Math.min(activeRun.frames.length, step)));
    }
    setClueBlockId(blockId);
    if (blockId) editorRef.current?.focusBlock(blockId);
  }

  useEffect(() => {
    if (!activeRun || frames.length === 0) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.matches('input, textarea, select, [contenteditable="true"]') || target.closest('.blockly-shell, dialog'))) {
        return;
      }
      e.preventDefault();
      setPlaying(false);
      setClueBlockId(null);
      if (e.key === 'ArrowLeft') {
        setCursor(c => Math.max(0, c - 1));
      } else {
        setCursor(c => Math.min(frames.length, c + 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRun, frames.length]);

  return (
    <div className="case-scene-shell">
      <div className="case-topbar">
        <button type="button" className="btn quiet btn-sm" onClick={onBackMap}>
          <ArrowLeft size={16} />回地图
        </button>
        <div className="case-heading">
          <span className="chap-pill">{islandCase.landmark}</span>
          <h1>{islandCase.title}</h1>
          <p>{islandCase.goalText}</p>
        </div>
      </div>

      <div className="case-panes" role="group" aria-label="切换舞台和积木">
        <button type="button" aria-controls="island-stage" aria-pressed={pane === 'stage'} onClick={() => openPane('stage')}><Map size={17} />地图</button>
        <button type="button" aria-controls="island-blocks" aria-pressed={pane === 'workbench'} onClick={() => openPane('workbench')}><Puzzle size={17} />积木</button>
      </div>
      <div className="case-split" data-pane={pane}>
        <div className="stage-col" id="island-stage" tabIndex={-1} ref={stageRef}>
          <GridStage
            themeId={islandCase.id}
            sceneName={activeSceneName}
            scene={activeScene}
            goal={activeGoal}
            state={roverState}
            frames={frames}
            cursor={cursor}
            playing={playing}
            speed={speed}
            solved={solved}
            earnedStars={earnedStars}
            nextLabel={nextCase ? '下一关' : '回地图'}
            onNextCase={() => nextCase ? onOpenNext(nextCase.id) : onBackMap()}
            focusCells={feedback?.cells ?? []}
            storyLine={currentStoryLine}
            storyHasMore={storyIdx < storyList.length - 1}
            onNextStory={() => setStoryIdx(i => i + 1)}
            onDismissStory={() => setStoryMode('none')}
            maps={islandCase.alternate ? [islandCase.sceneName, islandCase.alternate.name] : []}
            mapIndex={mapIndex}
            onMap={handleMapChange}
            onRun={handleRunClick}
            onPause={() => setPlaying(false)}
            onStep={handleStepClick}
            onBackStep={() => { setPlaying(false); setClueBlockId(null); setCursor(c => Math.max(0, c - 1)); }}
            onJumpStep={step => {
              setPlaying(false);
              setClueBlockId(null);
              setCursor(Math.max(1, Math.min(frames.length, step)));
              const blkId = frames[step - 1]?.blockId;
              if (blkId) editorRef.current?.focusBlock(blkId);
            }}
            onFinish={() => { setPlaying(false); setCursor(frames.length); }}
            onResetRun={() => { clearRun(); setSolved(false); setStoryMode('none'); }}
            onSpeed={setSpeed}
            canRun={editorReady && program.length > 0 && disconnected === 0}
            guessMode={chooseGuessMode(activeGoal)}
            runGuess={prediction?.map === mapIndex ? prediction.guess : null}
          />
          {editorFailed && <div className="feedback-banner warning case-editor-warning">
            <CircleAlert size={17} /><p>积木盒暂时打不开。</p>
            <button type="button" className="btn quiet" onClick={() => window.location.reload()}>刷新游戏</button>
          </div>}

          {hasPlantedBug && !solved && (
            <div className="bug-hunt-strip">
              <Bug size={16} />
              <span>星宝队长留了个小破绽。跑一跑，看看在哪里。</span>
            </div>
          )}

          {!solved && atEnd && (feedback || passes.length === 2) && (
            <div className={'feedback-banner ' + (feedback ? 'warning' : 'map-ok')}>
              {feedback ? <CircleAlert size={18} /> : <Check size={18} />}
              <div className="repair-feedback-copy" role="status">
                <strong>{feedback?.title ?? '这张地图通过了'}</strong>
                {feedback && <p>{feedback.message}</p>}
              </div>
              {passes.length === 2 && (
                <div className="dual-checks" role="group" aria-label="两张图的试跑结果">
                  {passes.map((ok, i) => (
                    <button type="button" key={i} className={ok ? 'ok' : 'miss'} aria-pressed={i === mapIndex}
                      onClick={() => handleMapChange(i)}>
                      {ok ? <Check size={13} /> : <CircleAlert size={13} />}图 {i === 0 ? 'A' : 'B'} {ok ? '通过' : '待修'}
                    </button>
                  ))}
                </div>
              )}
              {feedback && <div className="repair-next">
                {islandCase.observation && <details>
                  <summary><Lightbulb size={15} />看线索</summary>
                  <p>{islandCase.observation}</p>
                </details>}
                <button type="button" className="btn quiet case-to-blocks" onClick={() => openPane('workbench')}>去改积木<ArrowRight size={15} /></button>
              </div>}
            </div>
          )}

          {solved && (
            <div className="feedback-banner victory" role="status">
              <Award size={24} />
              <div className="victory-text">
                <div className="victory-head-row">
                  <strong>拿到「{islandCase.badge}」</strong>
                  <span className="star-rating" aria-label={`获得 ${earnedStars} 颗星`}>
                    {[1, 2, 3].map(n => <Star key={n} size={16} className={n <= earnedStars ? 'lit' : 'dim'} />)}
                  </span>
                </div>
                {earnedStars < 3 && <p>用 {islandCase.parBlocks} 块以内积木可以拿满 3 星哦！</p>}
              </div>
              <div className="victory-actions">
                {nextCase ? (
                  <button type="button" className="btn primary btn-sm" onClick={() => onOpenNext(nextCase.id)}>
                    下一关<ArrowRight size={15} />
                  </button>
                ) : (
                  <button type="button" className="btn primary btn-sm" onClick={onBackMap}>
                    回地图<ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          )}
          {solved && reflection && <CaseReflectionCard reflection={reflection} alreadyAnswered={alreadyExplained} onAnswered={onExplained} />}
        </div>

        <div className="workbench-col" id="island-blocks" tabIndex={-1} ref={workbenchRef}>
          <details className="detective-kit mentor-dock">
            <summary>
              <span className="mentor-badge">⭐ 找星宝队长帮忙</span>
            </summary>
            <CoCreatePanel
              islandCase={islandCase}
              scene={activeScene}
              goal={activeGoal}
              program={program}
              run={activeRun}
              attempts={attempts}
              feedback={feedback?.message ?? null}
              canApply={editorReady}
              onApplyBlocks={handleApplyBlocks}
              onFocusClue={handleFocusClue}
              onNarrateUsed={() => setUsedNarrate(true)}
            />
          </details>

          <section className="blockly-shell" aria-label="Blockly 积木与 Python 对照工作台">
            <div className="blockly-toolbar">
              <div className="toolbar-title-wrap">
                <h2 className="toolbar-title">积木盒</h2>
                <span className={'toolbar-par' + (blockCount > islandCase.parBlocks ? ' over' : '')} title={`不超过 ${islandCase.parBlocks} 块积木可拿 3 星`}>
                  {blockCount} / {islandCase.parBlocks} 块 ★
                </span>
              </div>
              <div className="toolbar-btns">
                <button type="button" className="btn quiet btn-sm add-piece-toggle" disabled={!editorReady} aria-expanded={!!addTarget}
                  onMouseDown={event => event.preventDefault()} onClick={() => {
                    setAddProblem(false);
                    setAddTarget(addTarget ? null : { after: selectedBlockId });
                  }}><Plus size={15} />加积木</button>
                <button
                  type="button"
                  className={'py-toggle-btn ' + (showPython ? 'active' : '')}
                  onClick={() => { sound.tap(); setShowPython(v => !v); }}
                  aria-pressed={showPython}
                >
                  <Code2 size={14} />Python
                </button>
                <button type="button" className="icon-btn" onClick={() => { setAddTarget(null); editorRef.current?.undo(); }} title="撤销" aria-label="撤销"><Undo2 size={15} /></button>
                <button type="button" className="icon-btn" onMouseDown={e => e.preventDefault()} onClick={() => { setAddTarget(null); editorRef.current?.removeSelected(); }} disabled={!selectedBlockId} title="删除选中积木" aria-label="删除选中积木"><Trash2 size={15} /></button>
                <button type="button" className="icon-btn" onClick={() => { setAddTarget(null); editorRef.current?.reset(); clearRun(); setSolved(false); setHasPlantedBug(false); }}
                  title="清空积木重搭" aria-label="清空积木重搭"><RotateCcw size={15} /></button>
              </div>
            </div>
            {addTarget && <div className="quick-palette" aria-label="选择积木">
              <p>{addTarget.after ? '接到选中的积木上' : '接到程序末尾'}</p>
              <div>{availableQuickBlocks.map(({ kind, label }) => (
                <button key={kind} type="button" className={`quick-block quick-${kind}`} onClick={() => addQuickBlock(kind)}>
                  {kind === 'light' && <Lightbulb size={15} />}{kind === 'move' && <Footprints size={15} />}{label}
                </button>
              ))}</div>
            </div>}
            {addProblem && <p className="orphan-warn" role="status">这块积木暂时加不上。可以先移掉一块再试。</p>}
            {disconnected > 0 && (
              <div className="orphan-warn">
                <CircleAlert size={15} />
                把散开的积木接到「当冒险开始」下面。
              </div>
            )}
            <div className={'blockly-split-body ' + (showPython ? 'with-python' : '')}>
              <div className="blockly-canvas-wrap">
                <BlockEditorBoundary onFailure={() => {
                  setEditorFailed(true);
                  setEditorReady(false);
                  setAddTarget(null);
                  clearRun();
                }}>
                  <Suspense fallback={<div className="blockly-loading">正在打开积木盒…</div>}>
                    <Blockly2D
                      ref={editorRef}
                      initial={islandCase.starter}
                      unlock={islandCase.unlock}
                      draftKey={islandCase.id}
                      highlighted={highlightedBlock}
                      onChange={handleProgramChange}
                      onSelectionChange={setSelectedBlockId}
                    />
                  </Suspense>
                </BlockEditorBoundary>
              </div>
              {showPython && (
                <aside className="python-pane" aria-label="实时同步 Python 代码">
                  <div className="python-head"><span>Python 同步视图</span><span>{pyLines.length} 行</span></div>
                  <pre className="python-code">
                    {pyLines.map((line, i) => (
                      <button
                        type="button"
                        key={i}
                        className={'py-line' + (highlightedBlock && line.blockId === highlightedBlock ? ' active' : '')}
                        onClick={() => {
                          if (!line.blockId) return;
                          const next = clueBlockId === line.blockId ? null : line.blockId;
                          setClueBlockId(next);
                          if (next) editorRef.current?.focusBlock(next);
                        }}
                      >
                        <span className="py-num">{i + 1}</span>
                        <code>{'  '.repeat(line.indent) + line.code}</code>
                      </button>
                    ))}
                  </pre>
                </aside>
              )}
            </div>
          </section>
          <button type="button" className="btn primary case-to-stage" disabled={!editorReady || !program.length || disconnected > 0 || playing} onClick={() => handleRunClick()}>
            <Map size={16} />试跑积木<ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
