import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft, Check, CircleAlert, Copy, Eraser, Flag, MapPin, Play, RotateCcw, Share2, ShieldCheck,
} from 'lucide-react';
import {
  compileToPython, coordKey, meetsGoal2D, narrateProgram, runProgram2D, solve2DScene,
  type Block, type GridScene, type GridTile, type Run2D, type Solve2DResult,
} from './engine2d.ts';
import type { IslandCase } from './cases.ts';
import {
  GateSprite, KeySprite, LampSprite, PortalSprite, PuddleSprite, RockSprite, RoverSprite, StarSprite,
} from './sprites.tsx';
import { sound } from './sound.ts';
import { readStudioDraft, studioTitleMaxLength, writeStudioDraft } from './studioDraft.ts';
import { buildGoalFromStudioScene, encodeStudioShareCode } from './studioShare.ts';

type Brush = 'start' | 'rock' | 'puddle' | 'lamp' | 'star' | 'key' | 'gate' | 'portal' | 'portalB' | 'blue' | 'orange' | 'erase';

const tools: Array<{ id: Brush; label: string }> = [
  { id: 'start', label: '布丁起点' },
  { id: 'lamp', label: '星光灯' },
  { id: 'star', label: '糖果星' },
  { id: 'rock', label: '大陨石' },
  { id: 'puddle', label: '果冻池' },
  { id: 'key', label: '彩虹钥匙' },
  { id: 'gate', label: '彩虹闸门' },
  { id: 'portal', label: '星际泡泡 A' },
  { id: 'portalB', label: '星际泡泡 B' },
  { id: 'blue', label: '蓝莓板' },
  { id: 'orange', label: '蜜桃板' },
  { id: 'erase', label: '橡皮擦' },
];

const gridSizes = [
  { cols: 5, rows: 4, label: '5×4' },
  { cols: 6, rows: 5, label: '6×5' },
  { cols: 7, rows: 6, label: '7×6' },
] as const;

const defaultTitle = '我的糖果星球机关屋';
const defaultTemplate: GridScene = {
  cols: 6,
  rows: 5,
  start: { x: 0, y: 3, dir: 'E' },
  tiles: [
    { x: 1, y: 3, puddle: true },
    { x: 2, y: 3, key: true },
    { x: 3, y: 3, gate: true },
    { x: 4, y: 3, lamp: true },
    { x: 4, y: 1, star: true, goal: true },
    { x: 2, y: 2, rock: true },
    { x: 3, y: 2, rock: true },
  ],
};

const portalTemplate: GridScene = {
  cols: 6,
  rows: 5,
  start: { x: 0, y: 4, dir: 'E' },
  tiles: [
    { x: 1, y: 4, lamp: true },
    { x: 2, y: 4, portal: 'A' },
    { x: 0, y: 2, rock: true }, { x: 1, y: 2, rock: true }, { x: 2, y: 2, rock: true },
    { x: 3, y: 2, rock: true }, { x: 4, y: 2, rock: true }, { x: 5, y: 2, rock: true },
    { x: 1, y: 1, portal: 'A' },
    { x: 3, y: 1, lamp: true },
    { x: 4, y: 1, star: true, goal: true },
  ],
};

const blankTemplate: GridScene = {
  cols: 6,
  rows: 5,
  start: { x: 0, y: 2, dir: 'E' },
  tiles: [],
};

interface MapStudioProps {
  onReturn: () => void;
  onPublish: (islandCase: IslandCase) => void;
}

export function MapStudio({ onReturn, onPublish }: MapStudioProps) {
  const [restoredDraft] = useState(readStudioDraft);
  const [draft, setDraft] = useState(() => restoredDraft ?? { title: defaultTitle, scene: defaultTemplate });
  const [draftSaved, setDraftSaved] = useState<boolean | null>(restoredDraft ? true : null);
  const lastCommittedDraft = useRef(draft);
  const [templateUndo, setTemplateUndo] = useState<{ previous: GridScene; replacement: GridScene } | null>(null);
  const [brush, setBrush] = useState<Brush>('lamp');
  const [solveRes, setSolveRes] = useState<Solve2DResult | null>(null);
  const [demoRun, setDemoRun] = useState<Run2D | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [shareBox, setShareBox] = useState<{ code: string; copied: boolean } | null>(null);

  const isDraggingRef = useRef(false);
  const lastDragCellRef = useRef<string | null>(null);
  const skipClickRef = useRef(false);

  const { title, scene } = draft;
  const canUndoTemplate = Boolean(templateUndo && templateUndo.replacement === scene);
  const goal = buildGoalFromStudioScene(scene);
  const tileMap = new Map(scene.tiles.map(t => [coordKey(t.x, t.y), t]));
  const currentFrame = demoRun?.frames[Math.min(cursor, demoRun.frames.length) - 1];
  const rover = currentFrame?.state ?? demoRun?.initial ?? runProgram2D([], scene).initial;

  useLayoutEffect(() => {
    if (lastCommittedDraft.current === draft) return;
    lastCommittedDraft.current = draft;
    setDraftSaved(writeStudioDraft(draft));
  }, [draft]);

  useEffect(() => {
    const stopDrag = () => {
      isDraggingRef.current = false;
      lastDragCellRef.current = null;
    };
    window.addEventListener('mouseup', stopDrag);
    return () => window.removeEventListener('mouseup', stopDrag);
  }, []);

  useEffect(() => {
    if (!playing || !demoRun) return;
    if (cursor >= demoRun.frames.length) {
      setPlaying(false);
      sound.win();
      return;
    }
    const t = window.setTimeout(() => setCursor(c => c + 1), 260);
    return () => window.clearTimeout(t);
  }, [playing, cursor, demoRun]);

  useEffect(() => {
    if (!playing || !currentFrame) return;
    if (currentFrame.event === 'portal') sound.portal();
    else if (currentFrame.event === 'key') sound.key();
    else if (currentFrame.event === 'collect') sound.star();
    else if (currentFrame.event === 'light') sound.light();
    else if (currentFrame.event === 'jump') sound.jump();
    else if (currentFrame.event === 'turn') sound.turn();
    else if (currentFrame.event === 'move') sound.move();
  }, [playing, cursor, currentFrame]);

  function clearDemo() {
    setSolveRes(null);
    setDemoRun(null);
    setPlaying(false);
    setCursor(0);
    setShareBox(null);
  }

  function setScene(update: (previous: GridScene) => GridScene) {
    setDraft(previous => {
      const updatedScene = update(previous.scene);
      return updatedScene === previous.scene ? previous : { ...previous, scene: updatedScene };
    });
  }

  function replaceScene(replacement: GridScene) {
    clearDemo();
    if (scene === replacement) return;
    setTemplateUndo({ previous: scene, replacement });
    setScene(() => replacement);
  }

  function resizeScene(cols: number, rows: number) {
    if (scene.cols === cols && scene.rows === rows) return;
    sound.tap();
    clearDemo();
    setScene(prev => ({
      cols,
      rows,
      start: {
        x: Math.min(prev.start.x, cols - 1),
        y: Math.min(prev.start.y, rows - 1),
        dir: prev.start.dir,
      },
      tiles: prev.tiles.filter(t => t.x < cols && t.y < rows),
    }));
  }

  function undoTemplate() {
    if (!templateUndo || !canUndoTemplate) return;
    clearDemo();
    setScene(() => templateUndo.previous);
    setTemplateUndo(null);
  }

  function paintTile(x: number, y: number) {
    sound.tap();
    clearDemo();
    if (brush === 'start') {
      setScene(s => ({
        ...s,
        start: { x, y, dir: s.start.x === x && s.start.y === y ? (s.start.dir === 'E' ? 'S' : s.start.dir === 'S' ? 'W' : s.start.dir === 'W' ? 'N' : 'E') : 'E' },
        tiles: s.tiles.filter(t => !(t.x === x && t.y === y && (t.rock || t.puddle || t.gate))),
      }));
      return;
    }
    setScene(s => {
      let next = s.tiles.filter(t => !(t.x === x && t.y === y));
      const existing = s.tiles.find(t => t.x === x && t.y === y);
      if (brush === 'erase') return existing ? { ...s, tiles: next } : s;
      if (brush === 'blue' || brush === 'orange') {
        const merged: GridTile = { ...(existing ?? { x, y }), color: brush };
        delete merged.rock;
        delete merged.puddle;
        return { ...s, tiles: [...next, merged] };
      }
      if (brush === 'portal' || brush === 'portalB') {
        const portalLabel = brush === 'portalB' ? 'B' : 'A';
        const portals = next.filter(t => t.portal === portalLabel);
        if (portals.length >= 2) {
          const oldest = portals[0];
          next = next.filter(t => !(t.x === oldest.x && t.y === oldest.y));
        }
        return { ...s, tiles: [...next, { x, y, portal: portalLabel }] };
      }
      if (s.start.x === x && s.start.y === y && (brush === 'rock' || brush === 'puddle' || brush === 'gate')) {
        return s;
      }
      const tile: GridTile = { x, y };
      if (brush === 'rock') tile.rock = true;
      if (brush === 'puddle') tile.puddle = true;
      if (brush === 'lamp') tile.lamp = true;
      if (brush === 'star') { tile.star = true; tile.goal = true; }
      if (brush === 'key') tile.key = true;
      if (brush === 'gate') tile.gate = true;
      return { ...s, tiles: [...next, tile] };
    });
  }

  const canDragBrush = brush !== 'start' && brush !== 'portal' && brush !== 'portalB';

  function handleTileMouseDown(x: number, y: number) {
    if (!canDragBrush) return;
    isDraggingRef.current = true;
    lastDragCellRef.current = coordKey(x, y);
    skipClickRef.current = true;
    paintTile(x, y);
  }

  function handleTileMouseEnter(x: number, y: number) {
    if (!isDraggingRef.current || !canDragBrush) return;
    const key = coordKey(x, y);
    if (lastDragCellRef.current === key) return;
    lastDragCellRef.current = key;
    paintTile(x, y);
  }

  function handleChallengeAi() {
    if (meetsGoal2D(runProgram2D([], scene), goal)) {
      setSolveRes({ solvable: false, reason: '布丁一出场就到了。挪挪起点，或加一个要找的目标。' });
      return;
    }
    const res = solve2DScene(scene, goal);
    setSolveRes(res);
    if (res.solvable) {
      sound.magic();
      const run = runProgram2D(res.blocks, scene);
      setDemoRun(run);
      setCursor(0);
      setPlaying(true);
    } else {
      sound.bump();
      setDemoRun(null);
      setPlaying(false);
    }
  }

  async function handleShareCode() {
    if (meetsGoal2D(runProgram2D([], scene), goal)) {
      setSolveRes({ solvable: false, reason: '布丁一出场就到了。先摆好目标机关再分享口令吧！' });
      sound.bump();
      return;
    }
    const res = solveRes?.solvable ? solveRes : solve2DScene(scene, goal);
    if (!res.solvable) {
      setSolveRes(res);
      sound.bump();
      return;
    }
    setSolveRes(res);
    const code = encodeStudioShareCode(title, scene);
    const url = `${window.location.origin}${window.location.pathname}?share=${code}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      copied = false;
    }
    sound.magic();
    setShareBox({ code, copied });
  }

  function handlePublish() {
    const res = solveRes?.solvable ? solveRes : solve2DScene(scene, goal);
    if (!res.solvable) {
      setSolveRes(res);
      sound.bump();
      return;
    }
    if (!res.blocks.length) {
      setSolveRes({ solvable: false, reason: '布丁一出场就到了。挪挪起点，或加一个要找的目标。' });
      return;
    }
    const lampCount = goal.lit?.length ?? 0;
    const itemCount = goal.collected?.length ?? 0;
    const goalParts: string[] = [];
    if (lampCount) goalParts.push(`点亮全部 ${lampCount} 盏星光灯`);
    if (itemCount) goalParts.push(`收集全部 ${itemCount} 颗糖果星/彩虹钥匙`);
    const goalText = goalParts.length ? goalParts.join('，并') + '！' : '到达右上角目标位置！';

    const customCase: IslandCase = {
      id: `studio-${Date.now()}`,
      chapter: 'mastery',
      chapterLabel: '小小设计师原创',
      title: title.trim() || defaultTitle,
      landmark: '创意工坊',
      badge: '小小建筑师章',
      unlock: 'full',
      parBlocks: Math.max(3, res.compressedBlocks),
      pin: { x: 16, y: 29 },
      goalText,
      hintIdea: '先看看地形，用循环和转向绕开陨石，遇果冻池记得跳过哦',
      intro: [
        { speaker: 'rover', name: '布丁', text: '这是你造的星球地图！从零搭一套积木，看看能不能修复这道机关？' },
      ],
      epilogue: [
        { speaker: 'owl', name: '星宝队长', text: '修复啦！换一个机关的位置，刚才的走法还管用吗？' },
      ],
      sceneName: title.trim() || '原创机关地图',
      scene: structuredClone(scene),
      goal,
      starter: [],
      solution: res.blocks,
      custom: true,
      verificationNotes: [
        `参考程序已实跑通关，共 ${res.rawActions} 个动作。`,
        `参考程序使用 ${res.compressedBlocks} 块积木。`,
      ],
    };
    sound.win();
    onPublish(customCase);
  }

  const pyLines = solveRes?.solvable ? compileToPython(solveRes.blocks) : [];
  const storySteps = solveRes?.solvable ? narrateProgram(solveRes.blocks) : [];
  const singlePortals = (['A', 'B'] as const).filter(label => scene.tiles.filter(t => t.portal === label).length === 1);

  return (
    <main className="studio-page">
      <div className="case-topbar">
        <button type="button" className="btn quiet btn-sm" onClick={onReturn}><ArrowLeft size={16} />回地图</button>
        <div className="case-heading studio-heading">
          <h1>造关工坊</h1>
          <input
            type="text"
            className="studio-title-input"
            value={title}
            onChange={e => {
              const updatedTitle = e.currentTarget.value;
              setDraft(previous => ({ ...previous, title: updatedTitle }));
            }}
            maxLength={studioTitleMaxLength}
            aria-label="原创关卡标题"
          />
          {draftSaved === false && <span className="studio-hint" role="status"> 草稿没存上</span>}
        </div>
        <div className="studio-presets">
          <button type="button" className="btn quiet btn-sm" onClick={() => replaceScene(defaultTemplate)}>彩虹钥匙模板</button>
          <button type="button" className="btn quiet btn-sm" onClick={() => replaceScene(portalTemplate)}>传送模板</button>
          <button type="button" className="btn quiet btn-sm" onClick={() => replaceScene(blankTemplate)}>
            <Eraser size={14} />清空
          </button>
          {canUndoTemplate && <button type="button" className="btn quiet btn-sm" onClick={undoTemplate}>撤销</button>}
        </div>
      </div>

      <div className="studio-grid">
        {/* Left: Interactive 2D Map Painter */}
        <section className="diorama-card">
          <div className="diorama-head">
            <div className="diorama-title">
              <h2>摆机关</h2>
            </div>
            <div className="diorama-hud">
              <div className="speed-pills" role="group" aria-label="地图尺寸">
                {gridSizes.map(sz => (
                  <button
                    type="button"
                    key={sz.label}
                    aria-pressed={scene.cols === sz.cols && scene.rows === sz.rows}
                    onClick={() => resizeScene(sz.cols, sz.rows)}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
              <span className="hud-pill">{goal.lit?.length ?? 0} 灯 · {goal.collected?.length ?? 0} 糖果星</span>
            </div>
          </div>

          <div className="brush-bar" role="toolbar" aria-label="地图机关画笔">
            {tools.map(t => (
              <button
                type="button"
                key={t.id}
                className={'brush-btn ' + (brush === t.id ? 'active' : '')}
                aria-pressed={brush === t.id}
                onClick={() => setBrush(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {singlePortals.length > 0 && (
            <div className="tile-tip-bar" role="status">
              <span>提示：星际泡泡 {singlePortals.join('、')} 还差第 2 个出口，成对摆放才能传送哦。</span>
            </div>
          )}

          <div className="diorama-board-wrap">
            <div className="grid-2d" style={{ '--cols': scene.cols, '--rows': scene.rows } as CSSProperties}>
              {Array.from({ length: scene.rows }, (_, y) =>
                Array.from({ length: scene.cols }, (_, x) => {
                  const key = coordKey(x, y);
                  const tile = tileMap.get(key);
                  const isStart = scene.start.x === x && scene.start.y === y;
                  const isFinish = goal.pos === key;
                  const terrain = tile?.lamp ? '星光灯' : tile?.star ? '糖果星' : tile?.key ? '彩虹钥匙' : tile?.gate ? '彩虹闸门'
                    : tile?.rock ? '陨石' : tile?.puddle ? '果冻池' : tile?.portal ? `星际泡泡 ${tile.portal}`
                      : tile?.color === 'blue' ? '蓝莓板' : tile?.color === 'orange' ? '蜜桃板' : '';
                  const cellName = [`第 ${y + 1} 行，第 ${x + 1} 格`, isStart && '起点', isFinish && '终点', terrain].filter(Boolean).join('，');
                  const isLit = rover.lit.includes(key);
                  const isCol = rover.collected.includes(key);
                  const gateOpen = Boolean(tile?.gate && rover.hasKey);
                  const cls = [
                    'g-tile g-tile-btn',
                    (x + y) % 2 === 1 && 'alt',
                    tile?.color && `terrain-${tile.color}`,
                    tile?.rock && 'terrain-rock',
                    tile?.puddle && 'terrain-puddle',
                    tile?.gate && (gateOpen ? 'terrain-gate-open' : 'terrain-gate-locked'),
                    tile?.portal && 'terrain-portal',
                    isLit && 'tile-lit',
                  ].filter(Boolean).join(' ');

                  return (
                    <button
                      key={key}
                      type="button"
                      className={cls}
                      onMouseDown={() => handleTileMouseDown(x, y)}
                      onMouseEnter={() => handleTileMouseEnter(x, y)}
                      onClick={() => {
                        if (skipClickRef.current) {
                          skipClickRef.current = false;
                          return;
                        }
                        paintTile(x, y);
                      }}
                      aria-label={cellName}
                      title={`(${x + 1},${y + 1}) 点击放置${tools.find(t => t.id === brush)?.label}`}
                    >
                      {isFinish && <span className="tile-flag-pin" aria-hidden="true"><Flag size={11} /></span>}
                      {isStart && <span className="tile-start-tag">起点</span>}
                      <span className="tile-center">
                        {tile?.rock ? <RockSprite /> : tile?.puddle ? <PuddleSprite /> : tile?.gate ? <GateSprite open={gateOpen} /> : tile?.portal ? <PortalSprite label={tile.portal} /> : tile?.key && !isCol ? <KeySprite /> : tile?.star && !isCol ? <StarSprite /> : tile?.lamp || isLit ? <LampSprite lit={isLit} /> : null}
                      </span>
                    </button>
                  );
                }),
              )}

              <div
                className="rover-2d-layer mood-idle"
                style={{
                  left: `${((rover.x + 0.5) / scene.cols) * 100}%`,
                  top: `${((rover.y + 0.5) / scene.rows) * 100}%`,
                }}
              >
                <div className="rover-2d-body">
                  <span className="rover-dir-arrow" style={{ transform: `rotate(${rover.dir === 'E' ? 0 : rover.dir === 'S' ? 90 : rover.dir === 'W' ? 180 : -90}deg)` }}>
                    <span className="dir-tip" />
                  </span>
                  <RoverSprite mood={playing ? 'working' : 'idle'} />
                </div>
              </div>
            </div>
          </div>

          <div className="diorama-controls">
            <div className="control-left">
              <button type="button" className="btn primary" onClick={handleChallengeAi}>
                <Play size={16} />考考星宝队长
              </button>
              {demoRun && (
                <button type="button" className="btn quiet" onClick={() => { setCursor(0); setPlaying(true); }}>
                  <Play size={15} />再看走法
                </button>
              )}
              {demoRun && (
                <button type="button" className="icon-btn" onClick={clearDemo} title="重置回放" aria-label="重置回放"><RotateCcw size={15} /></button>
              )}
            </div>
            <div className="control-right">
              <button type="button" className="btn quiet" onClick={handleShareCode}>
                <Share2 size={15} />分享口令
              </button>
              <button type="button" className="btn primary" onClick={handlePublish}>
                <MapPin size={15} />去试玩
              </button>
            </div>
          </div>

          {shareBox && (
            <div className="studio-share-banner" role="status">
              <div className="studio-share-head">
                <Check size={16} />
                <strong>{shareBox.copied ? '已复制分享链接！' : '复制下面的口令发给同学：'}</strong>
                <button
                  type="button"
                  className="btn quiet btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareBox.code).catch(() => undefined);
                    setShareBox({ ...shareBox, copied: true });
                  }}
                >
                  <Copy size={13} />复制口令
                </button>
              </div>
              <code className="studio-share-code">{shareBox.code}</code>
            </div>
          )}

          {solveRes && !solveRes.solvable && (
            <div className="feedback-banner warning studio-feedback" role="status">
              <CircleAlert size={18} /><p>{solveRes.reason}</p>
            </div>
          )}
        </section>

        <section className="studio-inspector">
          <div className="journal-card">
            <h2>参考走法</h2>
            {(!solveRes || !solveRes.solvable) && <p className="studio-hint">先摆好机关，再点「考考星宝队长」。</p>}

            {solveRes && solveRes.solvable && (
              <div className="studio-solution">
                <div className="verify-box">
                  <span className="verify-tag"><ShieldCheck size={14} />星宝队长走通啦（共 {solveRes.compressedBlocks} 块积木）</span>
                </div>

                <div className="studio-steps-box" aria-label="走法步骤">
                  <div className="studio-steps-head">
                    <span>积木步骤</span>
                    <span>{storySteps.length} 步</span>
                  </div>
                  <div className="narrate-list">
                    {storySteps.map((step, idx) => (
                      <button
                        type="button"
                        key={idx}
                        className={'narrate-line' + (currentFrame?.blockId === step.blockId ? ' active' : '')}
                        onClick={() => {
                          if (!demoRun || !step.blockId) return;
                          const frameIdx = demoRun.frames.findIndex(f => f.blockId === step.blockId);
                          if (frameIdx >= 0) {
                            setPlaying(false);
                            setCursor(frameIdx + 1);
                          }
                        }}
                      >
                        <span className="narrate-idx">{idx + 1}</span>
                        <span>{step.text}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="python-card">
                  <div className="python-head"><span>参考走法的 Python 对照</span><span>{pyLines.length} 行</span></div>
                  <pre className="python-code">
                    {pyLines.map((line, idx) => (
                      <div key={idx} className={'py-line' + (currentFrame?.blockId === line.blockId ? ' active' : '')}>
                        <span className="py-num">{idx + 1}</span>
                        <code>{'  '.repeat(line.indent) + line.code}</code>
                      </div>
                    ))}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
