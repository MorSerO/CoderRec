import React from 'react';
import type { TrainingStats } from '@coderrec/core';
import {
  CheckCircle2,
  Flame,
  Clock,
  BookMarked,
  AlertTriangle,
  ArrowRight,
  Star,
} from 'lucide-react';

interface TrainingDashboardProps {
  stats: TrainingStats;
  onOpenProblem: (problemId: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectTag: (tag: string) => void;
}

export const TrainingDashboard: React.FC<TrainingDashboardProps> = ({
  stats,
  onOpenProblem,
  onSelectCategory,
  onSelectTag,
}) => {
  // Build past 84 days (12 weeks) heatmap cells
  const heatmapDays = React.useMemo(() => {
    const list: Array<{ date: string; count: number }> = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      list.push({ date: key, count: stats.activityHeatmap[key] || 0 });
    }
    return list;
  }, [stats.activityHeatmap]);

  return (
    <main className="flex-1 h-full overflow-y-auto p-6" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">XCPC & 蓝桥杯 备战统计看板</h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            综合追踪题库熟练度、间隔重复复习队列、专题覆盖度与赛时高频踩坑标签
          </p>
        </div>

        {/* Top Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div
            className="p-4 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)] mb-1">
              <span>已通过 (AC)</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-[26px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.statusCounts.AC || 0}
            </div>
            <div className="text-[11.5px] text-[var(--text-tertiary)]">
              总收录 {stats.totalProblems} 题
            </div>
          </div>

          <div
            className="p-4 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)] mb-1">
              <span>待补题进度</span>
              <Flame className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-[26px] font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {(stats.statusCounts.Upsolving || 0) + (stats.statusCounts.Todo || 0)}
            </div>
            <div className="text-[11.5px] text-[var(--text-tertiary)]">
              补题中 {stats.statusCounts.Upsolving || 0} · 待做 {stats.statusCounts.Todo || 0}
            </div>
          </div>

          <div
            className="p-4 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)] mb-1">
              <span>今日待复习</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-[26px] font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {stats.dueReviewProblems.length}
            </div>
            <div className="text-[11.5px] text-[var(--text-tertiary)]">间隔重复记忆队列</div>
          </div>

          <div
            className="p-4 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)] mb-1">
              <span>核心算法板子</span>
              <BookMarked className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-[26px] font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {stats.totalTemplates}
            </div>
            <div className="text-[11.5px] text-[var(--text-tertiary)]">
              关联赛事单 {stats.totalContests} 场
            </div>
          </div>
        </div>

        {/* Activity Heatmap */}
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">近期刷题与复盘活跃度 (近 12 周)</h3>
            <span className="text-[11.5px] text-[var(--text-tertiary)]">
              支持通过桌面端或 AI Agent (MCP) 同步打卡
            </span>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto py-1">
            {heatmapDays.map((cell) => {
              const bg =
                cell.count === 0
                  ? 'bg-black/[0.05] dark:bg-white/[0.06]'
                  : cell.count === 1
                  ? 'bg-emerald-400/45'
                  : cell.count <= 3
                  ? 'bg-emerald-500/75'
                  : 'bg-emerald-500';
              return (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.count} 题`}
                  className={`w-3.5 h-3.5 rounded-[3px] ${bg}`}
                />
              );
            })}
          </div>
        </div>

        {/* Two Columns: Due Reviews + Pitfalls & Weak Topics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Today's Review Queue */}
          <div
            className="p-5 rounded-2xl border space-y-3"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="text-[14px] font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>今日待复习题目 ({stats.dueReviewProblems.length})</span>
            </h3>
            {stats.dueReviewProblems.length === 0 ? (
              <p className="text-[12.5px] text-[var(--text-tertiary)] py-4">
                今日复习任务已全部清空，保持节奏！
              </p>
            ) : (
              <div className="space-y-2">
                {stats.dueReviewProblems.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProblem(p.id)}
                    className="w-full p-2.5 rounded-xl border flex items-center justify-between text-left hover:border-[#0071e3]/50 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate">
                        <span className="font-mono text-[#0071e3] dark:text-[#409cff] mr-1.5">
                          {p.id}
                        </span>
                        {p.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-tertiary)]">{p.category}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contest Pitfalls & Weak Tags */}
          <div
            className="p-5 rounded-2xl border space-y-4"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <h3 className="text-[14px] font-semibold flex items-center gap-2 mb-2.5">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span>赛时高频易错点警示 (#易错/*)</span>
              </h3>
              {stats.pitfallTags.length === 0 ? (
                <p className="text-[12.5px] text-[var(--text-tertiary)]">
                  在题解中添加如 <code>#易错/不开longlong</code> 标签，此处将自动统计常见失误。
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {stats.pitfallTags.map((pt) => (
                    <button
                      key={pt.tag}
                      type="button"
                      onClick={() => onSelectTag(pt.tag)}
                      className="px-2.5 py-1 rounded-full text-[12px] bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 font-medium"
                    >
                      #{pt.tag} ({pt.count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <h4 className="text-[13px] font-semibold mb-2">待强化薄弱标签 (熟练度 ≤ 3.2)</h4>
              {stats.weakTags.length === 0 ? (
                <p className="text-[12px] text-[var(--text-tertiary)]">各标签整体熟练度良好。</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {stats.weakTags.map((wt) => (
                    <button
                      key={wt.tag}
                      type="button"
                      onClick={() => onSelectTag(wt.tag)}
                      className="px-2.5 py-1 rounded-full text-[12px] bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:opacity-80"
                    >
                      #{wt.tag} · ★{wt.avgMastery}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Category Coverage Table */}
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
        >
          <h3 className="text-[14px] font-semibold">算法大类掌握度分布</h3>
          <div className="space-y-2.5">
            {stats.categoryStats.map((cat) => {
              const acRatio = cat.total > 0 ? Math.round((cat.ac / cat.total) * 100) : 0;
              return (
                <div
                  key={cat.category}
                  onClick={() => onSelectCategory(cat.category)}
                  className="p-2.5 rounded-xl hover:bg-black/[0.03] dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-[13px] mb-1.5">
                    <span className="font-medium">{cat.category}</span>
                    <span className="flex items-center gap-3 text-[12px] text-[var(--text-secondary)] tabular-nums">
                      <span>
                        已AC {cat.ac}/{cat.total} ({acRatio}%)
                      </span>
                      <span className="flex items-center gap-0.5 text-amber-500">
                        <Star className="w-3 h-3 fill-current" />
                        {cat.avgMastery}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${acRatio}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
};
