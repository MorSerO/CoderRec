import React from 'react';
import type { AlgorithmTemplate, ProblemMeta, ProblemStatus } from '@coderrec/core';
import { Search, Plus, Star, BookMarked } from 'lucide-react';

interface ItemListPaneProps {
  mode: 'problems' | 'templates';
  heading: string;
  problems: ProblemMeta[];
  templates: AlgorithmTemplate[];
  selectedProblemId: string | null;
  selectedTemplateId: string | null;
  statusFilter: ProblemStatus | 'All';
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  onChangeStatusFilter: (s: ProblemStatus | 'All') => void;
  onSelectProblem: (id: string) => void;
  onSelectTemplate: (id: string) => void;
  onCreateNew: () => void;
}

const STATUS_DOT: Record<ProblemStatus, { color: string; label: string }> = {
  AC: { color: 'bg-emerald-500', label: '已AC' },
  Upsolving: { color: 'bg-blue-500', label: '补题中' },
  Review: { color: 'bg-amber-500', label: '待复习' },
  Todo: { color: 'bg-zinc-400', label: '待补题' },
};

export const ItemListPane: React.FC<ItemListPaneProps> = ({
  mode,
  heading,
  problems,
  templates,
  selectedProblemId,
  selectedTemplateId,
  statusFilter,
  searchQuery,
  onChangeSearch,
  onChangeStatusFilter,
  onSelectProblem,
  onSelectTemplate,
  onCreateNew,
}) => {
  return (
    <section
      className="w-72 shrink-0 h-full flex flex-col border-r overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-list)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Header & Local Search */}
      <div className="p-3 space-y-2.5 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold tracking-tight truncate">{heading}</h2>
          <button
            type="button"
            onClick={onCreateNew}
            title={mode === 'templates' ? '新建算法板子' : '新建题目'}
            className="p-1 rounded-md text-[#0071e3] dark:text-[#409cff] hover:bg-[#0071e3]/10 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={mode === 'templates' ? '筛选算法板子...' : '筛选题号、标题、标签...'}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg text-[12.5px] border focus:outline-none focus:border-[#0071e3]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {mode === 'problems' && (
          <div className="apple-segmented w-full grid grid-cols-4">
            {(
              [
                ['All', '全部'],
                ['Upsolving', '补题'],
                ['AC', '已AC'],
                ['Review', '复习'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChangeStatusFilter(val)}
                className={`apple-segmented-btn text-center !px-1 ${
                  statusFilter === val ? 'active' : ''
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Card List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {mode === 'problems' ? (
          problems.length === 0 ? (
            <div className="py-12 px-4 text-center text-[12.5px] text-[var(--text-tertiary)]">
              当前筛选下暂无题目
              <div className="mt-2">
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="text-[#0071e3] dark:text-[#409cff] font-medium hover:underline"
                >
                  + 立即创建第一道题
                </button>
              </div>
            </div>
          ) : (
            problems.map((prob) => {
              const selected = prob.id === selectedProblemId;
              const st = STATUS_DOT[prob.status] || STATUS_DOT.Todo;
              return (
                <div
                  key={prob.id}
                  onClick={() => onSelectProblem(prob.id)}
                  className={`p-2.5 rounded-xl cursor-pointer transition-all border ${
                    selected
                      ? 'bg-[#0071e3]/10 dark:bg-[#0a84ff]/18 border-[#0071e3]/35 shadow-xs'
                      : 'border-transparent hover:bg-black/[0.035] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${st.color}`}
                        title={st.label}
                      />
                      <span className="text-[11px] font-mono font-semibold text-[#0071e3] dark:text-[#409cff] truncate">
                        {prob.id}
                      </span>
                    </div>
                    {prob.difficulty && (
                      <span className="px-1.5 py-0.2 rounded text-[10.5px] bg-black/[0.05] dark:bg-white/[0.08] text-[var(--text-secondary)] shrink-0">
                        {prob.difficulty}
                      </span>
                    )}
                  </div>

                  <div className="text-[13.5px] font-medium leading-snug line-clamp-1 mb-1.5">
                    {prob.title}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)]">
                    <span className="truncate">{prob.category}</span>
                    <span className="flex items-center gap-0.5 shrink-0 text-amber-500">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      <span>{prob.mastery}</span>
                    </span>
                  </div>

                  {prob.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {prob.tags.slice(0, 2).map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.2 rounded text-[10px] bg-black/[0.04] dark:bg-white/[0.07] text-[var(--text-secondary)] truncate max-w-[120px]"
                        >
                          #{t}
                        </span>
                      ))}
                      {prob.tags.length > 2 && (
                        <span className="text-[10px] text-[var(--text-tertiary)]">
                          +{prob.tags.length - 2}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )
        ) : templates.length === 0 ? (
          <div className="py-12 px-4 text-center text-[12.5px] text-[var(--text-tertiary)]">
            暂无算法模板
          </div>
        ) : (
          templates.map((tpl) => {
            const selected = tpl.id === selectedTemplateId;
            return (
              <div
                key={tpl.id}
                onClick={() => onSelectTemplate(tpl.id)}
                className={`p-2.5 rounded-xl cursor-pointer transition-all border ${
                  selected
                    ? 'bg-[#0071e3]/10 dark:bg-[#0a84ff]/18 border-[#0071e3]/35 shadow-xs'
                    : 'border-transparent hover:bg-black/[0.035] dark:hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span className="flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    <BookMarked className="w-3 h-3" />
                    <span>{tpl.category}</span>
                  </span>
                  <span className="text-[10.5px] font-mono text-[var(--text-tertiary)]">
                    {tpl.language.toUpperCase()}
                  </span>
                </div>
                <div className="text-[13.5px] font-medium leading-snug mb-1">{tpl.title}</div>
                {tpl.complexity && (
                  <div className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                    {tpl.complexity}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
