import React from 'react';
import type { CategoryNode, ContestSheet, TagNode } from '@coderrec/core';
import {
  Layers,
  Clock,
  Flame,
  Network,
  BarChart3,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Plus,
  BookMarked,
  Trophy,
  Hash,
  Printer,
  Trash2,
  Globe,
  BookOpen,
} from 'lucide-react';

export type NavSection =
  | { kind: 'all' }
  | { kind: 'review' }
  | { kind: 'upsolving' }
  | { kind: 'category'; path: string }
  | { kind: 'tag'; tag: string }
  | { kind: 'oj'; oj: string }
  | { kind: 'templates'; category?: string }
  | { kind: 'contest'; contestId: string }
  | { kind: 'graph' }
  | { kind: 'dashboard' }
  | { kind: 'guide' };

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  totalProblems: number;
  dueReviewCount: number;
  upsolvingCount: number;
  categories: CategoryNode[];
  tags: TagNode[];
  contests: ContestSheet[];
  ojCounts: Record<string, number>;
  templateCount: number;
  onNewProblem: (defaultCategory?: string) => void;
  onNewTemplate: () => void;
  onNewContest: () => void;
  onCreateCategory: (parentPath?: string) => void;
  onDeleteCategory: (path: string) => void;
  onExportTemplateBook: () => void;
}

const CategoryTreeItem: React.FC<{
  node: CategoryNode;
  depth: number;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  onCreateSub: (parentPath: string) => void;
  onDelete: (path: string) => void;
}> = ({ node, depth, activeNav, onSelectNav, onCreateSub, onDelete }) => {
  const isSelected = activeNav.kind === 'category' && activeNav.path === node.path;
  const isAncestor =
    activeNav.kind === 'category' && activeNav.path.startsWith(`${node.path}/`);
  const [expanded, setExpanded] = React.useState(depth === 0 || isAncestor);

  React.useEffect(() => {
    if (isAncestor) setExpanded(true);
  }, [isAncestor]);

  const hasChildren = node.children.length > 0;

  return (
    <div>
      <div
        onClick={() => onSelectNav({ kind: 'category', path: node.path })}
        style={{ paddingLeft: `${8 + depth * 13}px` }}
        className={`group flex items-center justify-between pr-2 py-1 rounded-lg text-[12.5px] cursor-pointer transition-colors ${
          isSelected
            ? 'bg-[#0071e3] text-white font-medium shadow-xs'
            : 'text-[var(--text-primary)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className={`w-4 h-4 flex items-center justify-center rounded ${
              hasChildren ? 'opacity-70 hover:opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {expanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
          {expanded && hasChildren ? (
            <FolderOpen
              className={`w-3.5 h-3.5 shrink-0 ${
                isSelected ? 'text-white' : 'text-[#0071e3] dark:text-[#409cff]'
              }`}
            />
          ) : (
            <Folder
              className={`w-3.5 h-3.5 shrink-0 ${
                isSelected ? 'text-white' : 'text-[#0071e3]/80 dark:text-[#409cff]/80'
              }`}
            />
          )}
          <span className="truncate">{node.name}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="新建子分类"
            onClick={(e) => {
              e.stopPropagation();
              onCreateSub(node.path);
            }}
            className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition-opacity ${
              isSelected ? 'hover:bg-white/20' : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
          >
            <Plus className="w-3 h-3" />
          </button>
          {node.problemCount === 0 && (
            <button
              type="button"
              title="删除空分类"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.path);
              }}
              className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition-opacity ${
                isSelected ? 'hover:bg-white/20' : 'hover:bg-red-500/15 text-red-500'
              }`}
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
          )}
          <span
            className={`text-[11px] tabular-nums ${
              isSelected ? 'text-white/85' : 'text-[var(--text-tertiary)]'
            }`}
          >
            {node.problemCount}
          </span>
        </div>
      </div>

      {expanded && hasChildren && (
        <div className="mt-0.5 space-y-0.5">
          {node.children.map((child) => (
            <CategoryTreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              activeNav={activeNav}
              onSelectNav={onSelectNav}
              onCreateSub={onCreateSub}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  totalProblems,
  dueReviewCount,
  upsolvingCount,
  categories,
  tags,
  contests,
  ojCounts,
  templateCount,
  onNewProblem,
  onNewTemplate,
  onNewContest,
  onCreateCategory,
  onDeleteCategory,
  onExportTemplateBook,
}) => {
  const [tagsExpanded, setTagsExpanded] = React.useState(true);
  const [ojsExpanded, setOjsExpanded] = React.useState(false);

  const navBtnClass = (active: boolean) =>
    `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
      active
        ? 'bg-[#0071e3] text-white font-medium shadow-xs'
        : 'text-[var(--text-primary)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06]'
    }`;

  return (
    <aside
      className="w-60 shrink-0 h-full flex flex-col border-r overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Quick Action Bar */}
      <div className="p-2.5 flex items-center gap-1.5 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() =>
            onNewProblem(activeNav.kind === 'category' ? activeNav.path : undefined)
          }
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12.5px] font-medium shadow-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建题目</span>
        </button>
        <button
          type="button"
          onClick={onNewTemplate}
          title="新建算法板子"
          className="py-1.5 px-2.5 rounded-lg text-[12px] font-medium border hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          + 板子
        </button>
      </div>

      {/* Scrollable Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
        {/* 1. Smart Views */}
        <div className="space-y-0.5">
          <div className="px-2 pb-1 text-[11px] font-semibold tracking-wider uppercase text-[var(--text-tertiary)]">
            智能视图
          </div>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'all' })}
            className={navBtnClass(activeNav.kind === 'all')}
          >
            <span className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 opacity-85" />
              <span>全部题目</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-75">{totalProblems}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'review' })}
            className={navBtnClass(activeNav.kind === 'review')}
          >
            <span className="flex items-center gap-2">
              <Clock
                className={`w-3.5 h-3.5 ${
                  activeNav.kind === 'review' ? 'text-white' : 'text-amber-500'
                }`}
              />
              <span>今日待复习</span>
            </span>
            {dueReviewCount > 0 ? (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-semibold tabular-nums ${
                  activeNav.kind === 'review'
                    ? 'bg-white/25 text-white'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {dueReviewCount}
              </span>
            ) : (
              <span className="text-[11px] opacity-60">0</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'upsolving' })}
            className={navBtnClass(activeNav.kind === 'upsolving')}
          >
            <span className="flex items-center gap-2">
              <Flame
                className={`w-3.5 h-3.5 ${
                  activeNav.kind === 'upsolving' ? 'text-white' : 'text-blue-500'
                }`}
              />
              <span>待补题清单</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-75">{upsolvingCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'graph' })}
            className={navBtnClass(activeNav.kind === 'graph')}
          >
            <span className="flex items-center gap-2">
              <Network
                className={`w-3.5 h-3.5 ${
                  activeNav.kind === 'graph' ? 'text-white' : 'text-purple-500'
                }`}
              />
              <span>知识关联图谱</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'dashboard' })}
            className={navBtnClass(activeNav.kind === 'dashboard')}
          >
            <span className="flex items-center gap-2">
              <BarChart3
                className={`w-3.5 h-3.5 ${
                  activeNav.kind === 'dashboard' ? 'text-white' : 'text-emerald-500'
                }`}
              />
              <span>备战统计看板</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav({ kind: 'guide' })}
            className={navBtnClass(activeNav.kind === 'guide')}
          >
            <span className="flex items-center gap-2">
              <BookOpen
                className={`w-3.5 h-3.5 ${
                  activeNav.kind === 'guide' ? 'text-white' : 'text-[#0071e3] dark:text-[#409cff]'
                }`}
              />
              <span>操作说明与指南</span>
            </span>
          </button>
        </div>

        {/* 2. Templates & Contests */}
        <div className="space-y-1">
          <div className="px-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-[var(--text-tertiary)]">
            <span>模板库与题单</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectNav({ kind: 'templates' })}
              className={navBtnClass(activeNav.kind === 'templates')}
            >
              <span className="flex items-center gap-2">
                <BookMarked
                  className={`w-3.5 h-3.5 ${
                    activeNav.kind === 'templates' ? 'text-white' : 'text-indigo-500'
                  }`}
                />
                <span>算法模板库</span>
              </span>
              <span className="text-[11px] tabular-nums opacity-75">{templateCount}</span>
            </button>
            <button
              type="button"
              onClick={onExportTemplateBook}
              title="一键生成可打印算法模板手册 (HTML / PDF)"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="pt-1 space-y-0.5">
            <div className="px-2 flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
              <span>训练题单</span>
              <button
                type="button"
                onClick={onNewContest}
                title="新建专题题单或模拟记录"
                className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            {contests.map((c) => {
              const active = activeNav.kind === 'contest' && activeNav.contestId === c.id;
              const doneCount = c.problems.filter((p) => p.solvedInContest || p.upsolved).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectNav({ kind: 'contest', contestId: c.id })}
                  className={navBtnClass(active)}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Trophy
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-white' : 'text-amber-500'
                      }`}
                    />
                    <span className="truncate text-[12.5px]">{c.title}</span>
                  </span>
                  <span className="text-[10.5px] tabular-nums opacity-75 shrink-0">
                    {doneCount}/{c.problems.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Category Tree */}
        <div className="space-y-1">
          <div className="px-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-[var(--text-tertiary)]">
            <span>算法分类树</span>
            <button
              type="button"
              onClick={() => onCreateCategory()}
              title="新建一级算法分类"
              className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {categories.map((cat) => (
              <CategoryTreeItem
                key={cat.path}
                node={cat}
                depth={0}
                activeNav={activeNav}
                onSelectNav={onSelectNav}
                onCreateSub={(parent) => onCreateCategory(parent)}
                onDelete={onDeleteCategory}
              />
            ))}
          </div>
        </div>

        {/* 4. Hierarchical Tags */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setTagsExpanded((v) => !v)}
            className="w-full px-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-[var(--text-tertiary)]"
          >
            <span>多级标签 (#Tags)</span>
            {tagsExpanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>

          {tagsExpanded && (
            <div className="space-y-0.5">
              {tags.map((tagNode) => (
                <div key={tagNode.fullTag}>
                  <button
                    type="button"
                    onClick={() => onSelectNav({ kind: 'tag', tag: tagNode.fullTag })}
                    className={navBtnClass(
                      activeNav.kind === 'tag' && activeNav.tag === tagNode.fullTag
                    )}
                  >
                    <span className="flex items-center gap-1.5 min-w-0 text-[12.5px]">
                      <Hash className="w-3 h-3 opacity-70 shrink-0" />
                      <span className="truncate">{tagNode.name}</span>
                    </span>
                    <span className="text-[11px] tabular-nums opacity-70">{tagNode.count}</span>
                  </button>
                  {tagNode.children.length > 0 && (
                    <div className="pl-4 mt-0.5 space-y-0.5">
                      {tagNode.children.map((sub) => {
                        const subActive =
                          activeNav.kind === 'tag' && activeNav.tag === sub.fullTag;
                        return (
                          <button
                            key={sub.fullTag}
                            type="button"
                            onClick={() => onSelectNav({ kind: 'tag', tag: sub.fullTag })}
                            className={`w-full flex items-center justify-between px-2 py-1 rounded-md text-[12px] transition-colors ${
                              subActive
                                ? 'bg-[#0071e3] text-white font-medium'
                                : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="truncate">/{sub.name}</span>
                            <span className="text-[10.5px] tabular-nums opacity-70">
                              {sub.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. OJ Filter */}
        <div className="space-y-1 pb-4">
          <button
            type="button"
            onClick={() => setOjsExpanded((v) => !v)}
            className="w-full px-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-[var(--text-tertiary)]"
          >
            <span>OJ 来源平台</span>
            {ojsExpanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>

          {ojsExpanded && (
            <div className="space-y-0.5">
              {Object.entries(ojCounts).map(([oj, cnt]) => (
                <button
                  key={oj}
                  type="button"
                  onClick={() => onSelectNav({ kind: 'oj', oj })}
                  className={navBtnClass(activeNav.kind === 'oj' && activeNav.oj === oj)}
                >
                  <span className="flex items-center gap-2 text-[12.5px]">
                    <Globe className="w-3.5 h-3.5 opacity-70" />
                    <span>{oj}</span>
                  </span>
                  <span className="text-[11px] tabular-nums opacity-70">{cnt}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
