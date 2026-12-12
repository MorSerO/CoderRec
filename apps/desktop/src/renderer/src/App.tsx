import React from 'react';
import type {
  AlgorithmTemplate,
  CategoryNode,
  ContestProblemItem,
  ContestSheet,
  GraphNode,
  KnowledgeGraph,
  ProblemDetail,
  ProblemMeta,
  ProblemStatus,
  TagNode,
  TrainingStats,
} from '@coderrec/core';
import { TitleBar } from './components/TitleBar';
import { NavSection, Sidebar } from './components/Sidebar';
import { ItemListPane } from './components/ItemListPane';
import { ProblemWorkspace } from './components/ProblemWorkspace';
import { TemplateWorkspace } from './components/TemplateWorkspace';
import { ContestWorkspace } from './components/ContestWorkspace';
import { KnowledgeGraphView } from './components/KnowledgeGraphView';
import { TrainingDashboard } from './components/TrainingDashboard';
import { CommandPalette } from './components/CommandPalette';
import { CreateModal, ModalDialogState } from './components/CreateModal';
import { UserGuideView } from './components/UserGuideView';

function flattenCategories(nodes: CategoryNode[]): string[] {
  const out: string[] = [];
  const visit = (list: CategoryNode[]) => {
    for (const n of list) {
      out.push(n.path);
      visit(n.children);
    }
  };
  visit(nodes);
  return out;
}

export const App: React.FC = () => {
  const [darkMode, setDarkMode] = React.useState<boolean>(() => {
    return localStorage.getItem('coderrec-theme') === 'dark';
  });
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [listPaneOpen, setListPaneOpen] = React.useState(true);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [modalState, setModalState] = React.useState<ModalDialogState>({ kind: 'closed' });

  // Workspace State
  const [vaultPath, setVaultPath] = React.useState('');
  const [companionPort, setCompanionPort] = React.useState<number | null>(null);
  const [allProblems, setAllProblems] = React.useState<ProblemMeta[]>([]);
  const [templates, setTemplates] = React.useState<AlgorithmTemplate[]>([]);
  const [contests, setContests] = React.useState<ContestSheet[]>([]);
  const [categoryTree, setCategoryTree] = React.useState<CategoryNode[]>([]);
  const [tagTree, setTagTree] = React.useState<TagNode[]>([]);
  const [graph, setGraph] = React.useState<KnowledgeGraph>({ nodes: [], edges: [] });
  const [stats, setStats] = React.useState<TrainingStats | null>(null);

  // Navigation & Active Selection
  const [activeNav, setActiveNav] = React.useState<NavSection>({ kind: 'all' });
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<ProblemStatus | 'All'>('All');

  const [selectedProblem, setSelectedProblem] = React.useState<ProblemDetail | null>(null);
  const [selectedTemplate, setSelectedTemplate] = React.useState<AlgorithmTemplate | null>(null);
  const [selectedContest, setSelectedContest] = React.useState<ContestSheet | null>(null);

  // Apply Dark Mode class
  React.useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('coderrec-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const [syncing, setSyncing] = React.useState(false);
  const [syncError, setSyncError] = React.useState('');
  const selection = React.useRef({ vaultPath, selectedProblem, selectedTemplate, selectedContest });
  selection.current = { vaultPath, selectedProblem, selectedTemplate, selectedContest };
  const draftDirty = React.useRef(false);
  const pending = React.useRef(false);
  const refreshing = React.useRef<Promise<void> | null>(null);

  const refreshOnce = React.useCallback(async () => {
    const [info, probs, tpls, cts, cats, tags, kg, st] = await Promise.all([
      window.coderrec.getVaultInfo(),
      window.coderrec.listProblems(),
      window.coderrec.listTemplates(),
      window.coderrec.listContests(),
      window.coderrec.getCategoryTree(),
      window.coderrec.getTagTree(),
      window.coderrec.getKnowledgeGraph(),
      window.coderrec.getTrainingStats(),
    ]);

    const snapshot = selection.current;
    const switched = info.vaultPath !== snapshot.vaultPath;
    const problemId = (!switched && snapshot.selectedProblem?.id) || probs[0]?.id;
    const templateId = (!switched && snapshot.selectedTemplate?.id) || tpls[0]?.id;
    const [problem, template] = await Promise.all([
      problemId ? window.coderrec.getProblem(problemId) : null,
      templateId ? window.coderrec.getTemplate(templateId) : null,
    ]);
    const contest = switched ? null : cts.find((c) => c.id === snapshot.selectedContest?.id);
    if (pending.current) return;

    setVaultPath(info.vaultPath);
    setCompanionPort(info.companionListeningPort);
    setAllProblems(probs);
    setTemplates(tpls);
    setContests(cts);
    setCategoryTree(cats);
    setTagTree(tags);
    setGraph(kg);
    setStats(st);

    // A late refresh must never change the user's selection or discard a draft
    // if its file has disappeared during an external save.
    const protect = !switched && draftDirty.current;
    setSelectedProblem((prev) => {
      if (prev !== snapshot.selectedProblem) return prev;
      if (problem && problem.id === problemId) return problem;
      return protect ? prev : null;
    });
    setSelectedTemplate((prev) => {
      if (prev !== snapshot.selectedTemplate) return prev;
      if (template && template.id === templateId) return template;
      return protect ? prev : null;
    });
    setSelectedContest((prev) =>
      prev !== snapshot.selectedContest || (!contest && protect) ? prev : contest ?? null
    );
    setSyncError('');
  }, []);

  // Coalesce bursts from the two file watchers and run a trailing refresh
  // when a write lands during a scan.
  const reloadVaultData = React.useCallback(() => {
    if (refreshing.current) {
      pending.current = true;
      return refreshing.current;
    }
    setSyncing(true);
    refreshing.current = (async () => {
      try {
        do {
          pending.current = false;
          await refreshOnce();
        } while (pending.current);
      } catch (err) {
        setSyncError(`同步失败，请重试。 ${String(err)}`);
      } finally {
        refreshing.current = null;
        setSyncing(false);
      }
    })();
    return refreshing.current;
  }, [refreshOnce]);

  const switchVault = async () => {
    if (!(await window.coderrec.selectAndSwitchVault())) return;
    setActiveNav({ kind: 'all' });
    setSelectedProblem(null);
    setSelectedTemplate(null);
    setSelectedContest(null);
    await reloadVaultData();
  };

  React.useEffect(() => {
    reloadVaultData();
    const unsubVault = window.coderrec.onVaultChanged(() => {
      reloadVaultData();
    });
    const unsubCompanion = window.coderrec.onCompanionImported(async (prob) => {
      await reloadVaultData();
      const detail = await window.coderrec.getProblem(prob.id);
      if (detail && !draftDirty.current) {
        setActiveNav({ kind: 'all' });
        setSelectedProblem(detail);
      }
    });
    return () => {
      unsubVault();
      unsubCompanion();
    };
  }, [reloadVaultData]);

  React.useEffect(() => {
    const sync = (e: KeyboardEvent) => {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) void reloadVaultData();
      }
    };
    window.addEventListener('keydown', sync, true);
    return () => window.removeEventListener('keydown', sync, true);
  }, [reloadVaultData]);

  // Global Keyboard Shortcuts
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        setListPaneOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setModalState({ kind: 'new-problem' });
      } else if (e.key === 'F1') {
        e.preventDefault();
        setActiveNav({ kind: 'guide' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Filtered problems for middle list pane
  const filteredProblems = React.useMemo(() => {
    let list = allProblems;
    const now = Date.now();

    if (activeNav.kind === 'review') {
      list = list.filter(
        (p) =>
          p.status === 'Review' ||
          (p.nextReviewAt && new Date(p.nextReviewAt).getTime() <= now)
      );
    } else if (activeNav.kind === 'upsolving') {
      list = list.filter((p) => p.status === 'Todo' || p.status === 'Upsolving');
    } else if (activeNav.kind === 'category') {
      list = list.filter(
        (p) =>
          p.category === activeNav.path || p.category.startsWith(`${activeNav.path}/`)
      );
    } else if (activeNav.kind === 'tag') {
      const target = activeNav.tag.toLowerCase();
      list = list.filter((p) =>
        p.tags.some((t) => {
          const tl = t.toLowerCase();
          return tl === target || tl.startsWith(`${target}/`);
        })
      );
    } else if (activeNav.kind === 'oj') {
      list = list.filter((p) => p.oj === activeNav.oj);
    }

    if (statusFilter !== 'All') {
      list = list.filter((p) => p.status === statusFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allProblems, activeNav, statusFilter, searchQuery]);

  const filteredTemplates = React.useMemo(() => {
    if (!searchQuery.trim()) return templates;
    const q = searchQuery.trim().toLowerCase();
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [templates, searchQuery]);

  const handleOpenProblem = async (problemId: string) => {
    const detail = await window.coderrec.getProblem(problemId);
    if (detail) {
      setSelectedProblem(detail);
      if (
        activeNav.kind === 'templates' ||
        activeNav.kind === 'contest' ||
        activeNav.kind === 'graph' ||
        activeNav.kind === 'dashboard' ||
        activeNav.kind === 'guide'
      ) {
        setActiveNav({ kind: 'all' });
      }
    }
  };

  const handleOpenTemplate = async (templateId: string) => {
    const detail = await window.coderrec.getTemplate(templateId);
    if (detail) {
      setSelectedTemplate(detail);
      setActiveNav({ kind: 'templates' });
    }
  };

  const handleOpenContest = async (contestId: string) => {
    const detail = await window.coderrec.getContest(contestId);
    if (detail) {
      setSelectedContest(detail);
      setActiveNav({ kind: 'contest', contestId: detail.id });
    }
  };

  // Resolve bidirectional [[WikiLink]] target across Templates, Problems, or Contests
  const handleNavigateWikiLink = async (target: string) => {
    const clean = target.trim();
    const tpl = await window.coderrec.getTemplate(clean);
    if (tpl) {
      setSelectedTemplate(tpl);
      setActiveNav({ kind: 'templates' });
      return;
    }
    const prob = await window.coderrec.getProblem(clean);
    if (prob) {
      setSelectedProblem(prob);
      setActiveNav({ kind: 'all' });
      return;
    }
    const ct = await window.coderrec.getContest(clean);
    if (ct) {
      setSelectedContest(ct);
      setActiveNav({ kind: 'contest', contestId: ct.id });
    }
  };

  const handleSelectNav = async (nav: NavSection) => {
    setActiveNav(nav);
    if (nav.kind === 'contest') {
      const sheet = await window.coderrec.getContest(nav.contestId);
      setSelectedContest(sheet);
    } else if (nav.kind === 'templates' && !selectedTemplate && templates[0]) {
      const tpl = await window.coderrec.getTemplate(templates[0].id);
      setSelectedTemplate(tpl);
    }
  };

  const listHeading = React.useMemo(() => {
    switch (activeNav.kind) {
      case 'all':
        return '全部题目';
      case 'review':
        return '今日待复习';
      case 'upsolving':
        return '待补题清单';
      case 'category':
        return activeNav.path;
      case 'tag':
        return `#${activeNav.tag}`;
      case 'oj':
        return `${activeNav.oj} 题库`;
      case 'templates':
        return '算法模板库';
      default:
        return '题库列表';
    }
  }, [activeNav]);

  const allCategoryPaths = React.useMemo(() => flattenCategories(categoryTree), [categoryTree]);
  const showMiddleList =
    listPaneOpen &&
    activeNav.kind !== 'graph' &&
    activeNav.kind !== 'dashboard' &&
    activeNav.kind !== 'contest' &&
    activeNav.kind !== 'guide';

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden">
      <TitleBar
        syncing={syncing}
        vaultPath={vaultPath}
        companionPort={companionPort}
        darkMode={darkMode}
        sidebarOpen={sidebarOpen}
        listPaneOpen={listPaneOpen}
        guideActive={activeNav.kind === 'guide'}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleListPane={() => setListPaneOpen((v) => !v)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenGuide={() =>
          setActiveNav((prev) => (prev.kind === 'guide' ? { kind: 'all' } : { kind: 'guide' }))
        }
        onSyncVault={reloadVaultData}
        onSwitchVault={switchVault}
        onOpenVaultFolder={() => window.coderrec.openInExplorer()}
      />

      {syncError && <div role="alert" className="px-4 py-2 text-xs bg-red-500/10">{syncError}</div>}
      <div className="flex-1 flex overflow-hidden">
        {sidebarOpen && (
          <Sidebar
            activeNav={activeNav}
            onSelectNav={handleSelectNav}
            totalProblems={allProblems.length}
            dueReviewCount={stats?.dueReviewProblems.length || 0}
            upsolvingCount={
              (stats?.statusCounts.Todo || 0) + (stats?.statusCounts.Upsolving || 0)
            }
            categories={categoryTree}
            tags={tagTree}
            contests={contests}
            ojCounts={stats?.ojCounts || {}}
            templateCount={templates.length}
            onNewProblem={(defaultCategory) =>
              setModalState({ kind: 'new-problem', defaultCategory })
            }
            onNewTemplate={() => setModalState({ kind: 'new-template' })}
            onNewContest={() => setModalState({ kind: 'new-contest' })}
            onCreateCategory={(parentPath) =>
              setModalState({ kind: 'new-category', parentPath })
            }
            onDeleteCategory={async (catPath) => {
              await window.coderrec.deleteCategory(catPath, false);
              await reloadVaultData();
            }}
            onExportTemplateBook={() => window.coderrec.exportTemplateBook()}
          />
        )}

        {showMiddleList && (
          <ItemListPane
            mode={activeNav.kind === 'templates' ? 'templates' : 'problems'}
            heading={listHeading}
            problems={filteredProblems}
            templates={filteredTemplates}
            selectedProblemId={selectedProblem?.id || null}
            selectedTemplateId={selectedTemplate?.id || null}
            statusFilter={statusFilter}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            onChangeStatusFilter={setStatusFilter}
            onSelectProblem={handleOpenProblem}
            onSelectTemplate={handleOpenTemplate}
            onDeleteProblem={async (id) => {
              await window.coderrec.deleteProblem(id);
              if (selectedProblem?.id === id) {
                setSelectedProblem(null);
              }
              await reloadVaultData();
            }}
            onDeleteTemplate={async (id) => {
              await window.coderrec.deleteTemplate(id);
              if (selectedTemplate?.id === id) {
                setSelectedTemplate(null);
              }
              await reloadVaultData();
            }}
            onCreateNew={() =>
              setModalState(
                activeNav.kind === 'templates'
                  ? { kind: 'new-template' }
                  : {
                      kind: 'new-problem',
                      defaultCategory:
                        activeNav.kind === 'category' ? activeNav.path : undefined,
                    }
              )
            }
          />
        )}

        {/* Main Workspace Switcher */}
        {activeNav.kind === 'guide' ? (
          <UserGuideView
            vaultPath={vaultPath}
            companionPort={companionPort}
            hasCategories={allCategoryPaths.length > 0}
            onNewProblem={() => setModalState({ kind: 'new-problem' })}
            onNewTemplate={() => setModalState({ kind: 'new-template' })}
            onNewContest={() => setModalState({ kind: 'new-contest' })}
            onInitPresetCategories={async () => {
              await window.coderrec.initPresetCategories();
              await reloadVaultData();
            }}
          />
        ) : activeNav.kind === 'graph' ? (
          <KnowledgeGraphView
            graph={graph}
            darkMode={darkMode}
            onSelectNode={(node: GraphNode) => {
              if (node.type === 'problem' && node.refId) handleOpenProblem(node.refId);
              else if (node.type === 'template' && node.refId) handleOpenTemplate(node.refId);
              else if (node.type === 'category' && node.refId)
                setActiveNav({ kind: 'category', path: node.refId });
              else if (node.type === 'tag' && node.refId)
                setActiveNav({ kind: 'tag', tag: node.refId });
            }}
          />
        ) : activeNav.kind === 'dashboard' && stats ? (
          <TrainingDashboard
            stats={stats}
            onOpenProblem={handleOpenProblem}
            onSelectCategory={(cat) => setActiveNav({ kind: 'category', path: cat })}
            onSelectTag={(tag) => setActiveNav({ kind: 'tag', tag })}
          />
        ) : activeNav.kind === 'contest' && selectedContest ? (
          <ContestWorkspace
            key={JSON.stringify([vaultPath, selectedContest.id])}
            dirtyRef={draftDirty}
            contest={selectedContest}
            onUpdated={async (updated) => {
              setSelectedContest((prev) => prev?.id === selectedContest.id ? updated : prev);
              await reloadVaultData();
            }}
            onDeleted={async () => {
              setSelectedContest(null);
              setActiveNav({ kind: 'all' });
              await reloadVaultData();
            }}
            onOpenOrCreateProblem={async (
              item: ContestProblemItem,
              contestTitle: string
            ) => {
              if (item.problemId) {
                const existing = await window.coderrec.getProblem(item.problemId);
                if (existing) {
                  setSelectedProblem(existing);
                  setActiveNav({ kind: 'all' });
                  return;
                }
              }
              const created = await window.coderrec.upsertProblem({
                problemCode: item.index,
                title: item.title,
                oj: ['LeetCode', 'Codeforces', 'AtCoder'].includes(selectedContest.type)
                  ? selectedContest.type
                  : 'Other',
                source: contestTitle,
                status: item.upsolved || item.solvedInContest ? 'AC' : 'Upsolving',
                category: '未分类',
              });
              const updatedProblems = selectedContest.problems.map((p) =>
                p.index === item.index ? { ...p, problemId: created.id } : p
              );
              try {
                await window.coderrec.upsertContest({
                  id: selectedContest.id,
                  title: selectedContest.title,
                  problems: updatedProblems,
                }, selectedContest);
              } catch (err) {
                window.alert(`已创建题目 ${created.id}，但关联训练单失败。\n${String(err)}`);
                await reloadVaultData();
                return;
              }
              await reloadVaultData();
              setSelectedProblem(created);
              setActiveNav({ kind: 'all' });
            }}
          />
        ) : activeNav.kind === 'templates' && selectedTemplate ? (
          <TemplateWorkspace
            key={JSON.stringify([vaultPath, selectedTemplate.id])}
            dirtyRef={draftDirty}
            template={selectedTemplate}
            darkMode={darkMode}
            onUpdated={async (tpl) => {
              setSelectedTemplate((prev) => prev?.id === selectedTemplate.id ? tpl : prev);
              await reloadVaultData();
            }}
            onDeleted={async () => {
              setSelectedTemplate(null);
              await reloadVaultData();
            }}
            onNavigateWikiLink={handleNavigateWikiLink}
            onExportBook={() => window.coderrec.exportTemplateBook()}
          />
        ) : selectedProblem ? (
          <ProblemWorkspace
            key={JSON.stringify([vaultPath, selectedProblem.id])}
            dirtyRef={draftDirty}
            problem={selectedProblem}
            allCategories={allCategoryPaths}
            templates={templates}
            darkMode={darkMode}
            onProblemUpdated={async (updated) => {
              setSelectedProblem((prev) => prev?.id === selectedProblem.id ? updated : prev);
              await reloadVaultData();
            }}
            onProblemDeleted={async () => {
              setSelectedProblem(null);
              await reloadVaultData();
            }}
            onNavigateWikiLink={handleNavigateWikiLink}
            onSelectTag={(tag) => setActiveNav({ kind: 'tag', tag })}
          />
        ) : (
          <UserGuideView
            vaultPath={vaultPath}
            companionPort={companionPort}
            hasCategories={allCategoryPaths.length > 0}
            isWelcomeEmptyState
            onNewProblem={() =>
              setModalState({
                kind: 'new-problem',
                defaultCategory:
                  activeNav.kind === 'category' ? activeNav.path : undefined,
              })
            }
            onNewTemplate={() => setModalState({ kind: 'new-template' })}
            onNewContest={() => setModalState({ kind: 'new-contest' })}
            onInitPresetCategories={async () => {
              await window.coderrec.initPresetCategories();
              await reloadVaultData();
            }}
          />
        )}
      </div>

      {/* Spotlight Command Palette */}
      <CommandPalette
        open={paletteOpen}
        problems={allProblems}
        templates={templates}
        contests={contests}
        onClose={() => setPaletteOpen(false)}
        onSelectProblem={handleOpenProblem}
        onSelectTemplate={handleOpenTemplate}
        onSelectContest={handleOpenContest}
        onNewProblem={() => setModalState({ kind: 'new-problem' })}
        onNewTemplate={() => setModalState({ kind: 'new-template' })}
        onExportBook={() => window.coderrec.exportTemplateBook()}
        onToggleTheme={() => setDarkMode((v) => !v)}
        onOpenGuide={() => setActiveNav({ kind: 'guide' })}
        onSyncVault={reloadVaultData}
        onSwitchVault={switchVault}
      />

      {/* Apple Sheet Creation Modal */}
      <CreateModal
        modal={modalState}
        allCategories={allCategoryPaths}
        onClose={() => setModalState({ kind: 'closed' })}
        onCreateProblem={async (data) => {
          const created = await window.coderrec.upsertProblem({
            ...data,
            status: 'Upsolving',
          });
          await reloadVaultData();
          setSelectedProblem(created);
          setActiveNav({ kind: 'category', path: created.category });
        }}
        onCreateTemplate={async (data) => {
          const created = await window.coderrec.upsertTemplate({
            ...data,
            code: '// 在此编写封装良好的标准算法模板代码\n',
          });
          await reloadVaultData();
          setSelectedTemplate(created);
          setActiveNav({ kind: 'templates' });
        }}
        onCreateContest={async (data) => {
          const items: ContestProblemItem[] = Array.from(
            { length: data.problemCount },
            (_, idx) => ({
              index: String.fromCharCode(65 + idx),
              title: `Problem ${String.fromCharCode(65 + idx)}`,
              solvedInContest: false,
              upsolved: false,
            })
          );
          const created = await window.coderrec.upsertContest({
            title: data.title,
            type: data.type,
            problems: items,
          });
          await reloadVaultData();
          setSelectedContest(created);
          setActiveNav({ kind: 'contest', contestId: created.id });
        }}
        onCreateCategory={async (fullPath) => {
          const created = await window.coderrec.createCategory(fullPath);
          await reloadVaultData();
          setActiveNav({ kind: 'category', path: created });
        }}
      />
    </div>
  );
};
