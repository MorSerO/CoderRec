import React from 'react';
import type { ContestProblemItem, ContestSheet } from '@coderrec/core';
import { Trophy, Plus, Save, Trash2, ArrowUpRight, CheckSquare, Square } from 'lucide-react';
import { MarkdownViewer } from './MarkdownViewer';

interface ContestWorkspaceProps {
  contest: ContestSheet;
  onUpdated: (sheet: ContestSheet) => void;
  onDeleted: (contestId: string) => void;
  onOpenOrCreateProblem: (item: ContestProblemItem, contestTitle: string) => void;
}

export const ContestWorkspace: React.FC<ContestWorkspaceProps> = ({
  contest,
  onUpdated,
  onDeleted,
  onOpenOrCreateProblem,
}) => {
  const [title, setTitle] = React.useState(contest.title);
  const [date, setDate] = React.useState(contest.date);
  const [type, setType] = React.useState<ContestSheet['type']>(contest.type);
  const [problems, setProblems] = React.useState<ContestProblemItem[]>(contest.problems);
  const [reflection, setReflection] = React.useState(contest.reflection);
  const [editingReflection, setEditingReflection] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    setTitle(contest.title);
    setDate(contest.date);
    setType(contest.type);
    setProblems(contest.problems);
    setReflection(contest.reflection);
    setDirty(false);
  }, [contest.id, contest.updatedAt]);

  const handleSave = async () => {
    const saved = await window.coderrec.upsertContest({
      id: contest.id,
      title,
      date,
      type,
      durationMinutes: contest.durationMinutes,
      problems,
      reflection,
    });
    setDirty(false);
    onUpdated(saved);
  };

  const inContestCount = problems.filter((p) => p.solvedInContest).length;
  const totalSolvedCount = problems.filter((p) => p.solvedInContest || p.upsolved).length;
  const pct = problems.length > 0 ? Math.round((totalSolvedCount / problems.length) * 100) : 0;

  const handleAddRow = () => {
    const nextLetter = String.fromCharCode(65 + problems.length);
    setProblems((prev) => [
      ...prev,
      {
        index: nextLetter,
        title: `新题目 ${nextLetter}`,
        solvedInContest: false,
        upsolved: false,
        note: '',
      },
    ]);
    setDirty(true);
  };

  return (
    <main className="flex-1 h-full overflow-y-auto p-6" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Card */}
        <div
          className="p-5 rounded-2xl border space-y-4"
          style={{
            backgroundColor: 'var(--bg-list)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-500 shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                className="text-[20px] font-semibold tracking-tight bg-transparent focus:outline-none flex-1 min-w-0"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSave}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium ${
                  dirty ? 'bg-[#0071e3] text-white' : 'border text-[var(--text-secondary)]'
                }`}
                style={!dirty ? { borderColor: 'var(--border-hairline)' } : undefined}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{dirty ? '保存训练单' : '已保存'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`确定删除赛事训练单「${contest.title}」吗？`)) {
                    await window.coderrec.deleteContest(contest.id);
                    onDeleted(contest.id);
                  }
                }}
                className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                title="删除训练单"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-[12.5px]">
            <div className="flex items-center gap-3">
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as ContestSheet['type']);
                  setDirty(true);
                }}
                className="px-2.5 py-1 rounded-md border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="Practice">专题练习题单</option>
                <option value="Contest">限时模拟 / 比赛</option>
                <option value="LeetCode">LeetCode</option>
                <option value="Codeforces">Codeforces</option>
                <option value="AtCoder">AtCoder</option>
                <option value="Custom">自定义训练计划</option>
              </select>

              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDirty(true);
                }}
                className="px-2.5 py-1 rounded-md border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <div className="flex items-center gap-4 text-[12.5px]">
              <span>
                赛时通过：<strong className="text-emerald-600 dark:text-emerald-400">{inContestCount}</strong>
              </span>
              <span>
                含补题总计：<strong className="text-[#0071e3] dark:text-[#409cff]">{totalSolvedCount} / {problems.length}</strong> ({pct}%)
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#0071e3] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Contest Problem Checklist Table */}
        <div
          className="rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-list)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="px-4 py-3 flex items-center justify-between border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="text-[14px] font-semibold">题目与补题追踪清单</h3>
            <button
              type="button"
              onClick={handleAddRow}
              className="flex items-center gap-1 text-[12px] text-[#0071e3] dark:text-[#409cff] font-medium hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>添加题号</span>
            </button>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {problems.map((item, idx) => (
              <div
                key={`${item.index}-${idx}`}
                className="px-4 py-2.5 flex items-center gap-3 text-[13px] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
              >
                <input
                  type="text"
                  value={item.index}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProblems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, index: val } : p))
                    );
                    setDirty(true);
                  }}
                  className="w-10 text-center font-mono font-bold rounded bg-black/5 dark:bg-white/10 py-1"
                />

                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProblems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, title: val } : p))
                    );
                    setDirty(true);
                  }}
                  className="flex-1 min-w-[140px] bg-transparent font-medium focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => {
                    setProblems((prev) =>
                      prev.map((p, i) =>
                        i === idx ? { ...p, solvedInContest: !p.solvedInContest } : p
                      )
                    );
                    setDirty(true);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[12px] ${
                    item.solvedInContest
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium'
                      : 'text-[var(--text-tertiary)] hover:bg-black/5'
                  }`}
                >
                  {item.solvedInContest ? (
                    <CheckSquare className="w-3.5 h-3.5" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>赛时过题</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProblems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, upsolved: !p.upsolved } : p))
                    );
                    setDirty(true);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[12px] ${
                    item.upsolved
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-[var(--text-tertiary)] hover:bg-black/5'
                  }`}
                >
                  {item.upsolved ? (
                    <CheckSquare className="w-3.5 h-3.5" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>赛后已补</span>
                </button>

                <input
                  type="text"
                  value={item.note || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProblems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, note: val } : p))
                    );
                    setDirty(true);
                  }}
                  placeholder="考点 / 错因备注..."
                  className="w-44 text-[12px] text-[var(--text-secondary)] bg-transparent border-b border-transparent focus:border-[#0071e3] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => onOpenOrCreateProblem(item, title)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium bg-[#0071e3]/10 text-[#0071e3] dark:text-[#409cff] hover:bg-[#0071e3]/20 shrink-0"
                >
                  <span>{item.problemId ? '打开归档' : '创建补题'}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Contest Reflection */}
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{
            backgroundColor: 'var(--bg-list)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">赛后复盘总结与策略改进</h3>
            <button
              type="button"
              onClick={() => setEditingReflection((v) => !v)}
              className="text-[12px] text-[#0071e3] dark:text-[#409cff] hover:underline"
            >
              {editingReflection ? '完成预览' : '编辑复盘'}
            </button>
          </div>
          {editingReflection ? (
            <textarea
              rows={7}
              value={reflection}
              onChange={(e) => {
                setReflection(e.target.value);
                setDirty(true);
              }}
              className="w-full p-3 rounded-xl border font-mono text-[13px] bg-transparent focus:outline-none focus:border-[#0071e3]"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          ) : (
            <MarkdownViewer content={reflection} />
          )}
        </div>
      </div>
    </main>
  );
};
