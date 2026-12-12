import React from 'react';
import type { AlgorithmTemplate, ContestSheet, ProblemMeta } from '@coderrec/core';
import {
  Search,
  FileCode2,
  BookMarked,
  Trophy,
  Plus,
  Printer,
  SunMoon,
  FolderOpen,
  BookOpen,
  RefreshCw,
} from 'lucide-react';

interface CommandPaletteProps {
  open: boolean;
  problems: ProblemMeta[];
  templates: AlgorithmTemplate[];
  contests: ContestSheet[];
  onClose: () => void;
  onSelectProblem: (id: string) => void;
  onSelectTemplate: (id: string) => void;
  onSelectContest: (id: string) => void;
  onNewProblem: () => void;
  onNewTemplate: () => void;
  onExportBook: () => void;
  onToggleTheme: () => void;
  onSwitchVault: () => void;
  onOpenGuide: () => void;
  onSyncVault: () => void;
}

interface PaletteEntry {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  problems,
  templates,
  contests,
  onClose,
  onSelectProblem,
  onSelectTemplate,
  onSelectContest,
  onNewProblem,
  onNewTemplate,
  onExportBook,
  onToggleTheme,
  onSwitchVault,
  onOpenGuide,
  onSyncVault,
}) => {
  const [query, setQuery] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const entries = React.useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const quickCommands: PaletteEntry[] = [
      {
        id: 'cmd:sync-vault',
        label: '同步刷新工作区外部更改',
        subtitle: '数据同步 · 立即拉取外部 AI 模型或编辑器写入的最新文档 (F5 / Ctrl+R)',
        icon: <RefreshCw className="w-4 h-4 text-emerald-500" />,
        action: onSyncVault,
      },
      {
        id: 'cmd:open-guide',
        label: '查看 CoderRec 操作说明与快捷键指南',
        subtitle: '使用帮助 · 快速上手、双链语法、浏览器抓题与 AI Agent 协同说明 (F1)',
        icon: <BookOpen className="w-4 h-4 text-[#0071e3]" />,
        action: onOpenGuide,
      },
      {
        id: 'cmd:new-problem',
        label: '新建算法题目',
        subtitle: '快捷操作 · 录入新题面、题解与测试样例',
        icon: <Plus className="w-4 h-4 text-[#0071e3]" />,
        action: onNewProblem,
      },
      {
        id: 'cmd:new-template',
        label: '新建算法代码模板',
        subtitle: '快捷操作 · 沉淀可复用算法与数据结构代码模板',
        icon: <BookMarked className="w-4 h-4 text-indigo-500" />,
        action: onNewTemplate,
      },
      {
        id: 'cmd:export-handbook',
        label: '导出可打印算法模板手册 (HTML / PDF)',
        subtitle: '快捷操作 · 自动汇总带双栏目录的排版文档',
        icon: <Printer className="w-4 h-4 text-emerald-500" />,
        action: onExportBook,
      },
      {
        id: 'cmd:toggle-theme',
        label: '切换浅色 / 深色外观',
        subtitle: '界面偏好',
        icon: <SunMoon className="w-4 h-4 text-amber-500" />,
        action: onToggleTheme,
      },
      {
        id: 'cmd:switch-vault',
        label: '切换 CoderRec 数据工作区目录',
        subtitle: '文件管理 · 自动与 MCP Server 共享同步',
        icon: <FolderOpen className="w-4 h-4 text-[var(--text-secondary)]" />,
        action: onSwitchVault,
      },
    ];

    const problemEntries: PaletteEntry[] = problems.map((p) => ({
      id: `prob:${p.id}`,
      label: `${p.id} · ${p.title}`,
      subtitle: `题目 · ${p.category} · ${p.oj} ${p.tags.map((t) => `#${t}`).join(' ')}`,
      icon: <FileCode2 className="w-4 h-4 text-[#0071e3]" />,
      action: () => onSelectProblem(p.id),
    }));

    const templateEntries: PaletteEntry[] = templates.map((t) => ({
      id: `tpl:${t.id}`,
      label: `${t.title} ([[${t.id}]])`,
      subtitle: `算法板子 · ${t.category} · ${t.complexity}`,
      icon: <BookMarked className="w-4 h-4 text-indigo-500" />,
      action: () => onSelectTemplate(t.id),
    }));

    const contestEntries: PaletteEntry[] = contests.map((c) => ({
      id: `contest:${c.id}`,
      label: c.title,
      subtitle: `赛事补题单 · ${c.type} · ${c.date}`,
      icon: <Trophy className="w-4 h-4 text-amber-500" />,
      action: () => onSelectContest(c.id),
    }));

    const all = [...quickCommands, ...problemEntries, ...templateEntries, ...contestEntries];
    if (!q) return all.slice(0, 18);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [
    query,
    problems,
    templates,
    contests,
    onNewProblem,
    onNewTemplate,
    onExportBook,
    onToggleTheme,
    onSwitchVault,
    onOpenGuide,
    onSyncVault,
    onSelectProblem,
    onSelectTemplate,
    onSelectContest,
  ]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] flex items-start justify-center pt-[13vh]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="px-4 py-3 flex items-center gap-2.5 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Search className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(entries.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && entries[activeIndex]) {
                e.preventDefault();
                entries[activeIndex].action();
                onClose();
              }
            }}
            placeholder="输入题号、算法名称、板子、标签或快捷命令..."
            className="w-full text-[14px] bg-transparent focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/5 dark:bg-white/10 text-[var(--text-tertiary)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
          {entries.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--text-tertiary)]">
              未找到匹配结果
            </div>
          ) : (
            entries.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className={`w-full px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors ${
                  idx === activeIndex
                    ? 'bg-[#0071e3] text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div
                  className={`p-1.5 rounded-lg shrink-0 ${
                    idx === activeIndex ? 'bg-white/20 [&>*]:!text-white' : 'bg-black/[0.04] dark:bg-white/[0.06]'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium truncate">{item.label}</div>
                  <div
                    className={`text-[11px] truncate ${
                      idx === activeIndex ? 'text-white/80' : 'text-[var(--text-tertiary)]'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
