import { useState } from 'react';
import { ArrowLeft, Award, BookOpen, Check, Printer, Sparkles, Star, Wand2 } from 'lucide-react';
import type { IslandCase } from './cases.ts';
import type { AdventureProgress } from './progress.ts';
import { requestJournalReport, type AiStatus, type JournalReport } from './aiClient.ts';
import { RoverSprite } from './sprites.tsx';

interface JournalProps {
  cases: IslandCase[];
  progress: AdventureProgress;
  aiStatus: AiStatus;
  onReturn: () => void;
  onSelectCase: (id: string) => void;
}

const topics = [
  { chapter: 'sequence', label: '启航与顺序' },
  { chapter: 'loop', label: '循环与转向' },
  { chapter: 'sensor', label: '判断与机关' },
  { chapter: 'mastery', label: '双图与双阵' },
] as const;

function getRankTitle(solved: number, stars: number) {
  if (solved >= 10 && stars >= 26) return '糖果星球王牌驾驶员';
  if (solved >= 7) return '机关修复大师';
  if (solved >= 3) return '星光见习工程师';
  return '糖果星球实习工程师';
}

function RadarChart({ axes }: { axes: ReadonlyArray<{ label: string; score: number }> }) {
  const cx = 135;
  const cy = 122;
  const maxR = 76;
  const n = axes.length;
  const pointAt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const rings = [0.33, 0.66, 1];
  const dataPoints = axes.map((a, i) => pointAt(i, Math.max(0.18, Math.min(1, a.score / 100))));
  const polygon = dataPoints.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg className="radar-svg" viewBox="0 0 270 244" role="img" aria-label="五维计算思维雷达图">
      {rings.map(r => (
        <polygon
          key={r}
          points={axes.map((_, i) => {
            const p = pointAt(i, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ')}
          fill={r === 1 ? '#fffaf0' : 'none'}
          stroke="#e2d4b7"
          strokeWidth={r === 1 ? 1.6 : 1}
          strokeDasharray={r < 1 ? '3 3' : undefined}
        />
      ))}
      {axes.map((_, i) => {
        const outer = pointAt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#e5d8be" strokeWidth="1" />;
      })}
      <polygon points={polygon} fill="#e57a2e38" stroke="#d9671f" strokeWidth="2.4" />
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4.2" fill="#fffdf8" stroke="#c85613" strokeWidth="2.2" />
      ))}
      {axes.map((a, i) => {
        const labelPos = pointAt(i, 1.26);
        return (
          <text
            key={a.label}
            x={labelPos.x}
            y={labelPos.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="radar-label"
          >
            {a.label} {a.score}
          </text>
        );
      })}
    </svg>
  );
}

export function DetectiveJournal({ cases, progress, aiStatus, onReturn, onSelectCase }: JournalProps) {
  const allCases = [...cases, ...progress.customCases];
  const solvedMain = cases.filter(c => Boolean(progress.done[c.id])).length;
  const solvedTotal = allCases.filter(c => Boolean(progress.done[c.id])).length;
  const totalStars = cases.reduce((sum, c) => sum + (progress.done[c.id]?.stars ?? 0), 0);
  const explainedCount = cases.filter(c => progress.done[c.id]?.explained).length;
  const rank = getRankTitle(solvedMain, totalStars);

  const practice = topics.map(({ chapter, label }) => {
    const section = cases.filter(item => item.chapter === chapter);
    const done = section.filter(item => progress.done[item.id]).length;
    return { label, done, total: section.length };
  });

  const seqDone = practice[0].total ? practice[0].done / practice[0].total : 0;
  const loopDone = practice[1].total ? practice[1].done / practice[1].total : 0;
  const sensorDone = practice[2].total ? practice[2].done / practice[2].total : 0;
  const masteryDone = practice[3].total ? practice[3].done / practice[3].total : 0;
  const starRatio = cases.length ? totalStars / (cases.length * 3) : 0;

  const radarAxes = [
    { label: '顺序追踪', score: Math.min(100, Math.round(25 + seqDone * 45 + (solvedMain / Math.max(1, cases.length)) * 20 + explainedCount * 2)) },
    { label: '循环规律', score: Math.min(100, Math.round(22 + loopDone * 48 + starRatio * 30)) },
    { label: '条件判断', score: Math.min(100, Math.round(20 + sensorDone * 52 + (progress.done['twin-clocktower'] ? 28 : 0))) },
    { label: '空间方位', score: Math.min(100, Math.round(22 + masteryDone * 45 + (progress.done['coral-corner'] ? 15 : 0) + Math.min(18, progress.studioCreated * 9))) },
    { label: '调试共创', score: Math.min(100, Math.round(24 + Math.min(36, progress.coCreateCount * 12) + Math.min(24, progress.bugsCaught * 12) + Math.min(16, explainedCount * 3))) },
  ];

  const [report, setReport] = useState<JournalReport | null>(null);
  const [loading, setLoading] = useState(false);

  async function generateReport() {
    setLoading(true);
    try {
      const res = await requestJournalReport({
        solvedCount: solvedMain,
        totalCount: cases.length,
        coCreateCount: progress.coCreateCount,
        bugsCaught: progress.bugsCaught,
        mastery: practice.map(({ label, done, total }) => ({ label, score: total ? Math.round(done / total * 100) : 0 })),
      });
      setReport(res);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="journal-page">
      <div className="journal-top no-print">
        <button type="button" className="btn quiet" onClick={onReturn}><ArrowLeft size={16} />回地图</button>
        <div className="journal-top-actions">
          <button type="button" className="btn quiet" onClick={() => window.print()}>
            <Printer size={15} />打印奖状
          </button>
          <button type="button" className="btn primary" onClick={generateReport} disabled={loading}>
            <Sparkles size={16} />{loading ? '请稍等…' : '下一步练什么'}
          </button>
        </div>
      </div>

      {/* Honor Detective Certificate Banner */}
      <section className="certificate-banner" aria-label="小工程师奖状">
        <div className="cert-crest" aria-hidden="true">
          <RoverSprite mood="happy" />
        </div>
        <div className="cert-body">
          <h1><BookOpen size={24} />{rank}</h1>
          <p>
            已点亮 <b>{solvedMain}/{cases.length}</b> 站 · 摘得 <b>{totalStars}</b> 颗星 · 建造 <b>{progress.studioCreated}</b> 张
          </p>
        </div>
        <div className="cert-seal" aria-hidden="true">
          <Award size={28} />
        </div>
      </section>

      <section className="journal-stats">
        <div className="stat-card"><strong>{solvedMain}<small>/{cases.length}</small></strong><span>点亮地标</span></div>
        <div className="stat-card"><strong>{totalStars}<small>/{cases.length * 3}</small></strong><span>糖果星</span></div>
        <div className="stat-card"><strong>{solvedTotal}</strong><span>通关总数</span></div>
        <div className="stat-card"><strong>{progress.studioCreated}</strong><span>我造的星球关卡</span></div>
      </section>

      <section className="journal-card">
        <h2>能力雷达</h2>
        <div className="radar-layout">
          <RadarChart axes={radarAxes} />
          <div className="mastery-grid">
            {practice.map(({ label, done, total }) => (
              <div key={label} className="mastery-row">
                <div className="mastery-meta"><b>{label}</b><span>{done}/{total} 关</span></div>
                <progress value={done} max={total || 1} aria-label={label} />
              </div>
            ))}
          </div>
        </div>

        {report && (
          <div className="report-sheet">
            <span className={'ai-pill ' + (report.source === 'model' ? 'online' : 'offline')}>
              <Sparkles size={12} />{report.source === 'model' ? (aiStatus.model ? `${aiStatus.model} 生成的练习建议` : '星宝队长生成的练习建议') : '星宝队长的练习建议'}
            </span>
            <p className="report-praise">{report.kidPraise}</p>
            <div className="report-cols">
              <div><strong>已掌握的亮点</strong><p>{report.strength}</p></div>
              <div><strong>下一站探索</strong><p>{report.nextFocus}</p></div>
              <div><strong>给老师/家长的建议</strong><p>{report.parentTip}</p></div>
            </div>
          </div>
        )}
      </section>

      <section className="journal-card">
        <h2>我的印章</h2>
        <div className="stamp-grid">
          {allCases.map(c => {
            const done = progress.done[c.id];
            return (
              <button
                type="button"
                key={c.id}
                className={'stamp-card ' + (done ? 'earned' : 'locked')}
                onClick={() => onSelectCase(c.id)}
              >
                <span className="stamp-icon">{c.custom ? <Wand2 size={20} /> : <Award size={20} />}</span>
                <b>{c.badge}</b>
                <small>{c.landmark} · {c.title}</small>
                {done && (
                  <span className="stamp-done">
                    <Check size={12} />
                    <Star size={11} />{done.stars}星 · 试跑 {done.attempts} 次{done.explained ? ' · 已答复盘题' : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
