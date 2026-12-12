import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { markdown as cmMarkdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import type {
  AlgorithmTemplate,
  JudgeRunSummary,
  ProblemDetail,
  ProblemStatus,
  TestCase,
} from '@coderrec/core';
import {
  Play,
  Save,
  ExternalLink,
  Star,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Link2,
  FolderOpen,
  BookMarked,
  Eye,
  Edit3,
  Columns2,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { MarkdownViewer } from './MarkdownViewer';

interface ProblemWorkspaceProps {
  problem: ProblemDetail;
  allCategories: string[];
  templates: AlgorithmTemplate[];
  darkMode: boolean;
  onProblemUpdated: (updated: ProblemDetail) => void;
  onProblemDeleted: (problemId: string) => void;
  onNavigateWikiLink: (target: string) => void;
  onSelectTag: (tag: string) => void;
}

type WorkspaceTab = 'split' | 'statement' | 'editorial' | 'code' | 'connections';
type LeftDocTab = 'statement' | 'editorial';
type DocEditMode = 'preview' | 'edit' | 'dual';

const STATUS_OPTIONS: Array<{ value: ProblemStatus; label: string; badgeClass: string }> = [
  { value: 'Todo', label: '待补题', badgeClass: 'text-zinc-600 dark:text-zinc-300' },
  { value: 'Upsolving', label: '补题中', badgeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'AC', label: '已通过 AC', badgeClass: 'text-emerald-600 dark:text-emerald-400' },
  { value: 'Review', label: '待复习', badgeClass: 'text-amber-600 dark:text-amber-400' },
];

export const ProblemWorkspace: React.FC<ProblemWorkspaceProps> = ({
  problem,
  allCategories,
  templates,
  darkMode,
  onProblemUpdated,
  onProblemDeleted,
  onNavigateWikiLink,
  onSelectTag,
}) => {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>('split');
  const [leftDocTab, setLeftDocTab] = React.useState<LeftDocTab>('editorial');
  const [docEditMode, setDocEditMode] = React.useState<DocEditMode>('preview');

  // Editable states synced when problem.id changes
  const [title, setTitle] = React.useState(problem.title);
  const [oj, setOj] = React.useState(problem.oj);
  const [difficulty, setDifficulty] = React.useState(problem.difficulty);
  const [category, setCategory] = React.useState(problem.category);
  const [url, setUrl] = React.useState(problem.url);
  const [source, setSource] = React.useState(problem.source);
  const [status, setStatus] = React.useState<ProblemStatus>(problem.status);
  const [mastery, setMastery] = React.useState<number>(problem.mastery);
  const [tags, setTags] = React.useState<string[]>(problem.tags);
  const [newTagInput, setNewTagInput] = React.useState('');

  const [statementText, setStatementText] = React.useState(problem.statement);
  const [editorialText, setEditorialText] = React.useState(problem.editorial);

  // Solutions state
  const [activeFile, setActiveFile] = React.useState<string>(
    problem.solutions[0]?.filename || 'main.cpp'
  );
  const [codeMap, setCodeMap] = React.useState<Record<string, string>>({});
  const [testCases, setTestCases] = React.useState<TestCase[]>(problem.testCases);
  const [judgeOpen, setJudgeOpen] = React.useState(true);
  const [runningJudge, setRunningJudge] = React.useState(false);
  const [judgeResult, setJudgeResult] = React.useState<JudgeRunSummary | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [fetchingStatement, setFetchingStatement] = React.useState(false);
  const [reviewToast, setReviewToast] = React.useState<string | null>(null);

  // Sync local buffer when switching to another problem (or external MCP update)
  React.useEffect(() => {
    setTitle(problem.title);
    setOj(problem.oj);
    setDifficulty(problem.difficulty);
    setCategory(problem.category);
    setUrl(problem.url);
    setSource(problem.source);
    setStatus(problem.status);
    setMastery(problem.mastery);
    setTags(problem.tags);
    setStatementText(problem.statement);
    setEditorialText(problem.editorial);
    setTestCases(problem.testCases);

    const nextMap: Record<string, string> = {};
    for (const s of problem.solutions) {
      nextMap[s.filename] = s.content;
    }
    if (Object.keys(nextMap).length === 0) {
      nextMap['main.cpp'] = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n';
    }
    setCodeMap(nextMap);
    if (!nextMap[activeFile]) {
      setActiveFile(Object.keys(nextMap)[0]);
    }
    setJudgeResult(null);
    setConfirmingDelete(false);
    setDirty(false);
  }, [problem.id, problem.updatedAt]);

  const handleFetchStatement = async () => {
    if (!url.trim()) return;
    setFetchingStatement(true);
    try {
      const res = await window.coderrec.fetchProblemStatement(problem.id, url.trim());
      setStatementText(res.problem.statement);
      onProblemUpdated(res.problem);
      setReviewToast(
        res.fetchedSuccess
          ? '已从原题链接成功抓取并更新题面正文！'
          : '该网站未能直接拉取题面正文，已为您保留样例结构，可手动粘贴补充。'
      );
      setTimeout(() => setReviewToast(null), 3200);
    } catch (err) {
      setReviewToast(`拉取题面失败：${String(err)}`);
      setTimeout(() => setReviewToast(null), 3200);
    } finally {
      setFetchingStatement(false);
    }
  };

  const handleSaveAll = React.useCallback(async () => {
    setSaving(true);
    try {
      const solutionsPayload = Object.entries(codeMap).map(([filename, content]) => ({
        filename,
        content,
      }));
      const saved = await window.coderrec.upsertProblem({
        id: problem.id,
        problemCode: problem.problemCode,
        title,
        oj,
        source,
        url,
        difficulty,
        category,
        tags,
        status,
        mastery,
        timeLimitMs: problem.timeLimitMs,
        memoryLimitMb: problem.memoryLimitMb,
        statement: statementText,
        editorial: editorialText,
        testCases,
        solutions: solutionsPayload,
      });
      setDirty(false);
      onProblemUpdated(saved);
    } finally {
      setSaving(false);
    }
  }, [
    problem.id,
    problem.problemCode,
    problem.timeLimitMs,
    problem.memoryLimitMb,
    title,
    oj,
    source,
    url,
    difficulty,
    category,
    tags,
    status,
    mastery,
    statementText,
    editorialText,
    testCases,
    codeMap,
    onProblemUpdated,
  ]);

  const handleRunTests = React.useCallback(async () => {
    setJudgeOpen(true);
    setRunningJudge(true);
    try {
      // Save latest testCases & active code first so MCP and disk stay in sync
      await handleSaveAll();
      const res = await window.coderrec.runTests(problem.id, {
        filename: activeFile,
        codeOverride: codeMap[activeFile],
      });
      setJudgeResult(res);
    } catch (err) {
      setJudgeResult({
        overallVerdict: 'CE',
        passedCount: 0,
        totalCount: testCases.length,
        maxRuntimeMs: 0,
        compileError: String(err),
        results: [],
      });
    } finally {
      setRunningJudge(false);
    }
  }, [handleSaveAll, problem.id, activeFile, codeMap, testCases.length]);

  // Keyboard shortcuts: Ctrl+S to save, Ctrl+Enter to run local judge
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveAll();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRunTests();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveAll, handleRunTests]);

  const codeLanguageExtension = React.useMemo(() => {
    if (activeFile.endsWith('.py')) return [python()];
    if (activeFile.endsWith('.java')) return [java()];
    return [cpp()];
  }, [activeFile]);

  const handleAddSolutionFile = () => {
    const existingNames = Object.keys(codeMap);
    const candidates = ['brute.cpp', 'main.py', 'Main.java', 'sol2.cpp'];
    const nextName =
      candidates.find((c) => !existingNames.includes(c)) || `sol${existingNames.length + 1}.cpp`;
    const templateStub = nextName.endsWith('.py')
      ? 'import sys\n\ndef solve():\n    pass\n\nif __name__ == "__main__":\n    solve()\n'
      : nextName.endsWith('.java')
      ? 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n'
      : '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    return 0;\n}\n';
    setCodeMap((prev) => ({ ...prev, [nextName]: templateStub }));
    setActiveFile(nextName);
    setDirty(true);
  };

  const handleInsertTemplateSnippet = (tplId: string) => {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setCodeMap((prev) => ({
      ...prev,
      [activeFile]: `${prev[activeFile] || ''}\n// --- 板子: ${tpl.title} ---\n${tpl.code}\n`,
    }));
    setDirty(true);
  };

  const handleInsertWikiLink = (tplId: string) => {
    setEditorialText((prev) => `${prev}\n- 参考模板：[[${tplId}]]`);
    setDirty(true);
  };

  const handleQuickStatusChange = async (nextStatus: ProblemStatus) => {
    setStatus(nextStatus);
    const saved = await window.coderrec.upsertProblem({
      id: problem.id,
      title,
      status: nextStatus,
    });
    onProblemUpdated(saved);
  };

  const handleRecordReview = async (rating: 'hard' | 'good' | 'easy') => {
    const updated = await window.coderrec.recordReview(problem.id, rating);
    onProblemUpdated(updated);
    const labelMap = { hard: '明日再次巩固', good: '已安排常规间隔复习', easy: '熟练掌握，延长复习周期' };
    setReviewToast(`复习打卡成功：${labelMap[rating]}（下次：${updated.nextReviewAt?.slice(0, 10) || '待定'}）`);
    setTimeout(() => setReviewToast(null), 3200);
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim().replace(/^#+/, '');
    if (!clean || tags.includes(clean)) {
      setNewTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setNewTagInput('');
    setDirty(true);
  };

  // Sub-renderer for Markdown Document (Statement or Editorial)
  const renderDocPane = (which: LeftDocTab) => {
    const value = which === 'statement' ? statementText : editorialText;
    const onChange = (val: string) => {
      if (which === 'statement') setStatementText(val);
      else setEditorialText(val);
      setDirty(true);
    };

    return (
      <div className="h-full flex flex-col overflow-hidden">
        {/* Sub-toolbar */}
        <div
          className="px-4 py-2 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            {activeTab === 'split' ? (
              <div className="apple-segmented">
                <button
                  type="button"
                  onClick={() => setLeftDocTab('statement')}
                  className={`apple-segmented-btn ${leftDocTab === 'statement' ? 'active' : ''}`}
                >
                  题目描述
                </button>
                <button
                  type="button"
                  onClick={() => setLeftDocTab('editorial')}
                  className={`apple-segmented-btn ${leftDocTab === 'editorial' ? 'active' : ''}`}
                >
                  题解与复盘
                </button>
              </div>
            ) : (
              <span className="text-[13px] font-semibold">
                {which === 'statement' ? '题目描述 (支持 KaTeX 数学公式)' : '个人题解与赛后复盘 (支持 [[双链]] 与 #多级标签)'}
              </span>
            )}

            {which === 'statement' && url.trim() && (
              <button
                type="button"
                onClick={handleFetchStatement}
                disabled={fetchingStatement}
                title="从原题 URL 自动抓取题面正文"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11.5px] text-[#0071e3] dark:text-[#409cff] hover:bg-[#0071e3]/10 disabled:opacity-50 transition-colors"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RefreshCw className={`w-3 h-3 ${fetchingStatement ? 'animate-spin' : ''}`} />
                <span>{fetchingStatement ? '抓取中...' : '拉取题面'}</span>
              </button>
            )}

            {which === 'editorial' && templates.length > 0 && docEditMode !== 'preview' && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleInsertWikiLink(e.target.value);
                }}
                className="text-[11.5px] px-2 py-1 rounded-md border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <option value="">+ 插入 [[算法模板]] 引用</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    [[{t.id}]] ({t.category})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="apple-segmented">
            <button
              type="button"
              onClick={() => setDocEditMode('preview')}
              className={`apple-segmented-btn flex items-center gap-1 ${
                docEditMode === 'preview' ? 'active' : ''
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>阅读</span>
            </button>
            <button
              type="button"
              onClick={() => setDocEditMode('edit')}
              className={`apple-segmented-btn flex items-center gap-1 ${
                docEditMode === 'edit' ? 'active' : ''
              }`}
            >
              <Edit3 className="w-3 h-3" />
              <span>编辑</span>
            </button>
            {activeTab !== 'split' && (
              <button
                type="button"
                onClick={() => setDocEditMode('dual')}
                className={`apple-segmented-btn flex items-center gap-1 ${
                  docEditMode === 'dual' ? 'active' : ''
                }`}
              >
                <Columns2 className="w-3 h-3" />
                <span>双栏</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex">
          {(docEditMode === 'edit' || docEditMode === 'dual') && (
            <div
              className={`h-full overflow-auto ${
                docEditMode === 'dual' ? 'w-1/2 border-r' : 'w-full'
              }`}
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <CodeMirror
                value={value}
                height="100%"
                theme={darkMode ? oneDark : 'light'}
                extensions={[cmMarkdown()]}
                onChange={onChange}
                basicSetup={{ lineNumbers: false, foldGutter: false }}
              />
            </div>
          )}

          {(docEditMode === 'preview' || docEditMode === 'dual') && (
            <div
              className={`h-full overflow-y-auto px-6 py-5 ${
                docEditMode === 'dual' ? 'w-1/2' : 'w-full'
              }`}
            >
              <MarkdownViewer
                content={value}
                onNavigateWikiLink={onNavigateWikiLink}
                onSelectTag={onSelectTag}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  // Sub-renderer for Code Editor + Local Sample Judge
  const renderCodeAndJudgePane = () => (
    <div className="h-full flex flex-col overflow-hidden">
      {/* File Tabs & Actions */}
      <div
        className="px-3 py-2 flex items-center justify-between gap-2 border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {Object.keys(codeMap).map((fname) => (
            <button
              key={fname}
              type="button"
              onClick={() => setActiveFile(fname)}
              className={`px-2.5 py-1 rounded-md text-[12px] font-mono transition-colors ${
                activeFile === fname
                  ? 'bg-[#0071e3] text-white font-medium'
                  : 'hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)]'
              }`}
            >
              {fname}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddSolutionFile}
            title="新增解法文件 (如 brute.cpp 对拍 / main.py)"
            className="p-1 rounded-md text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {templates.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) handleInsertTemplateSnippet(e.target.value);
              }}
              className="text-[11.5px] px-2 py-1 rounded-md border bg-transparent max-w-[135px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <option value="">插入板子代码...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleRunTests}
            disabled={runningJudge}
            title="本地编译并运行全部测试样例 (Ctrl+Enter)"
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[12px] font-medium shadow-xs transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{runningJudge ? '评测中...' : '运行评测'}</span>
          </button>
        </div>
      </div>

      {/* CodeMirror 6 Editor */}
      <div className="flex-1 min-h-[180px] overflow-auto">
        <CodeMirror
          value={codeMap[activeFile] || ''}
          height="100%"
          theme={darkMode ? oneDark : 'light'}
          extensions={codeLanguageExtension}
          onChange={(val) => {
            setCodeMap((prev) => ({ ...prev, [activeFile]: val }));
            setDirty(true);
          }}
        />
      </div>

      {/* Collapsible Local Judge Test Bench */}
      <div
        className="border-t shrink-0 flex flex-col"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-list)',
          maxHeight: judgeOpen ? '44%' : '36px',
        }}
      >
        <div
          onClick={() => setJudgeOpen((v) => !v)}
          className="px-3 py-2 flex items-center justify-between cursor-pointer select-none border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2 text-[12px] font-semibold">
            <span>本地样例测试台 ({testCases.length} 组)</span>
            {judgeResult && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold ${
                  judgeResult.overallVerdict === 'AC'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : judgeResult.overallVerdict === 'WA'
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {judgeResult.overallVerdict} · {judgeResult.passedCount}/{judgeResult.totalCount} 通过 · 最大耗时 {judgeResult.maxRuntimeMs}ms
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setJudgeOpen(true);
                setTestCases((prev) => [
                  ...prev,
                  {
                    id: `case-${Date.now()}`,
                    name: `样例 #${prev.length + 1}`,
                    input: '',
                    expectedOutput: '',
                  },
                ]);
                setDirty(true);
              }}
              className="text-[11.5px] text-[#0071e3] dark:text-[#409cff] hover:underline"
            >
              + 新增样例
            </button>
            <span className="text-[11px] text-[var(--text-tertiary)]">
              {judgeOpen ? '收起' : '展开'}
            </span>
          </div>
        </div>

        {judgeOpen && (
          <div className="overflow-y-auto p-3 space-y-3">
            {judgeResult?.compileError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-300 text-[11.5px] font-mono whitespace-pre-wrap">
                <div className="font-sans font-semibold mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>编译错误 (CE)</span>
                </div>
                {judgeResult.compileError}
              </div>
            )}

            {testCases.length === 0 ? (
              <div className="text-[12px] text-[var(--text-tertiary)] py-3 text-center">
                暂无测试样例，点击右上角「+ 新增样例」或使用 Competitive Companion 浏览器插件一键导入。
              </div>
            ) : (
              testCases.map((tc, idx) => {
                const res = judgeResult?.results.find((r) => r.caseId === tc.id);
                return (
                  <div
                    key={tc.id}
                    className="p-2.5 rounded-xl border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-medium">{tc.name}</span>
                        {res && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold ${
                              res.verdict === 'AC'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-red-500/15 text-red-600 dark:text-red-400'
                            }`}
                          >
                            {res.verdict === 'AC' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            {res.verdict} ({res.runtimeMs}ms)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTestCases((prev) => prev.filter((_, i) => i !== idx));
                          setDirty(true);
                        }}
                        className="text-[var(--text-tertiary)] hover:text-red-500"
                        title="删除此样例"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className={`grid gap-2 ${res ? 'grid-cols-3' : 'grid-cols-2'}`}>
                      <div>
                        <div className="text-[10.5px] text-[var(--text-tertiary)] mb-1">输入 (Input)</div>
                        <textarea
                          rows={2}
                          value={tc.input}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTestCases((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, input: val } : item))
                            );
                            setDirty(true);
                          }}
                          className="w-full p-1.5 rounded-md border font-mono text-[11.5px] bg-transparent focus:outline-none focus:border-[#0071e3]"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      <div>
                        <div className="text-[10.5px] text-[var(--text-tertiary)] mb-1">
                          期望输出 (Expected)
                        </div>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, expectedOutput: val } : item
                              )
                            );
                            setDirty(true);
                          }}
                          className="w-full p-1.5 rounded-md border font-mono text-[11.5px] bg-transparent focus:outline-none focus:border-[#0071e3]"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        />
                      </div>
                      {res && (
                        <div>
                          <div className="text-[10.5px] text-[var(--text-tertiary)] mb-1">
                            实际输出 (Actual)
                          </div>
                          <pre
                            className="w-full p-1.5 rounded-md border font-mono text-[11.5px] overflow-x-auto min-h-[46px]"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {res.actualOutput || res.stderr || '(空输出)'}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="flex-1 h-full flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Top Problem Header & Metadata Controls */}
      <div className="px-5 pt-3.5 pb-2.5 border-b space-y-2.5 shrink-0" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="px-2 py-0.5 rounded-md text-[12px] font-mono font-semibold bg-[#0071e3]/10 text-[#0071e3] dark:text-[#409cff] shrink-0">
              {problem.id}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className="text-[18px] font-semibold tracking-tight bg-transparent focus:outline-none focus:ring-1 focus:ring-[#0071e3] rounded px-1.5 py-0.5 min-w-0 flex-1"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Spaced Repetition Quick Check-in */}
            <div
              className="hidden xl:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11.5px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <RotateCcw className="w-3 h-3 text-[var(--text-tertiary)] mr-0.5" />
              <span className="text-[var(--text-secondary)]">复习打卡:</span>
              <button
                type="button"
                onClick={() => handleRecordReview('hard')}
                className="px-1.5 py-0.5 rounded hover:bg-red-500/15 text-red-600 dark:text-red-400 font-medium"
              >
                生疏
              </button>
              <button
                type="button"
                onClick={() => handleRecordReview('good')}
                className="px-1.5 py-0.5 rounded hover:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium"
              >
                一般
              </button>
              <button
                type="button"
                onClick={() => handleRecordReview('easy')}
                className="px-1.5 py-0.5 rounded hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium"
              >
                熟练
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors ${
                dirty
                  ? 'bg-[#0071e3] text-white shadow-xs'
                  : 'border text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              style={!dirty ? { borderColor: 'var(--border-hairline)' } : undefined}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? '保存中...' : dirty ? '保存修改' : '已同步'}</span>
            </button>

            {url && (
              <button
                type="button"
                onClick={() => window.coderrec.openExternal(url)}
                title={`打开原题链接：${url}`}
                className="p-1.5 rounded-lg border text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}

            {confirmingDelete ? (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/12 border border-red-500/30 text-[12px]">
                <button
                  type="button"
                  onClick={async () => {
                    await window.coderrec.deleteProblem(problem.id);
                    onProblemDeleted(problem.id);
                  }}
                  className="px-2 py-0.5 rounded bg-red-500 hover:bg-red-600 text-white font-medium"
                >
                  确认删除
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-1.5 py-0.5 rounded text-[var(--text-secondary)] hover:bg-black/10 dark:hover:bg-white/10"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                title="删除当前题目"
                className="p-1.5 rounded-lg border text-[var(--text-secondary)] hover:text-red-500 hover:border-red-500/40 hover:bg-red-500/10 transition-colors"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {reviewToast && (
          <div className="px-3 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[12px] font-medium">
            {reviewToast}
          </div>
        )}

        {/* Second row: Taxonomy Bar & Workspace Segmented Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {/* Category Selector */}
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setDirty(true);
              }}
              className="px-2 py-1 rounded-md border text-[12px] bg-transparent focus:outline-none focus:border-[#0071e3]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {Array.from(new Set([category, ...allCategories])).map((c) => (
                <option key={c} value={c}>
                  📁 {c}
                </option>
              ))}
            </select>

            {/* Status Switcher */}
            <select
              value={status}
              onChange={(e) => handleQuickStatusChange(e.target.value as ProblemStatus)}
              className="px-2 py-1 rounded-md border text-[12px] font-medium bg-transparent focus:outline-none focus:border-[#0071e3]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  ● {opt.label}
                </option>
              ))}
            </select>

            {/* OJ & Difficulty */}
            <input
              type="text"
              value={oj}
              onChange={(e) => {
                setOj(e.target.value);
                setDirty(true);
              }}
              placeholder="OJ 平台"
              className="w-24 px-2 py-1 rounded-md border text-[12px] bg-transparent focus:outline-none focus:border-[#0071e3]"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
            <input
              type="text"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setDirty(true);
              }}
              placeholder="难度分/等级"
              className="w-24 px-2 py-1 rounded-md border text-[12px] bg-transparent focus:outline-none focus:border-[#0071e3]"
              style={{ borderColor: 'var(--border-hairline)' }}
            />

            {/* Mastery Stars */}
            <div className="flex items-center gap-0.5 px-1.5" title="熟练度星级">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setMastery(num);
                    setDirty(true);
                  }}
                  className="p-0.5"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      num <= mastery
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-zinc-300 dark:text-zinc-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Apple Segmented Control for Workspace Modes */}
          <div className="apple-segmented">
            {(
              [
                ['split', '分屏工作台'],
                ['statement', '题面'],
                ['editorial', '题解复盘'],
                ['code', '代码评测'],
                ['connections', `双链与标签 (${problem.backlinks.length + tags.length})`],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`apple-segmented-btn ${activeTab === tabKey ? 'active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'split' && (
          <div className="h-full grid grid-cols-12 overflow-hidden">
            <div
              className="col-span-6 h-full border-r overflow-hidden"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {renderDocPane(leftDocTab)}
            </div>
            <div className="col-span-6 h-full overflow-hidden">{renderCodeAndJudgePane()}</div>
          </div>
        )}

        {activeTab === 'statement' && renderDocPane('statement')}
        {activeTab === 'editorial' && renderDocPane('editorial')}
        {activeTab === 'code' && renderCodeAndJudgePane()}

        {activeTab === 'connections' && (
          <div className="h-full overflow-y-auto p-6 max-w-4xl mx-auto space-y-6">
            {/* Tags Management */}
            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{
                backgroundColor: 'var(--bg-list)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h3 className="text-[14px] font-semibold">多级标签 (#Tags)</h3>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] bg-[#0071e3]/10 text-[#0071e3] dark:text-[#409cff]"
                  >
                    <button type="button" onClick={() => onSelectTag(t)} className="hover:underline">
                      #{t}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTags((prev) => prev.filter((x) => x !== t));
                        setDirty(true);
                      }}
                      className="opacity-60 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                  placeholder="添加多级标签，例如：DP/区间DP 或 易错/不开longlong"
                  className="flex-1 px-3 py-1.5 rounded-lg border text-[12.5px] bg-transparent focus:outline-none focus:border-[#0071e3]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-3 py-1.5 rounded-lg bg-[#0071e3] text-white text-[12px] font-medium"
                >
                  添加标签
                </button>
              </div>
            </div>

            {/* Outbound & Inbound Bidirectional WikiLinks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className="p-4 rounded-2xl border space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-list)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <h3 className="text-[14px] font-semibold flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4 text-[#0071e3]" />
                  <span>正向引用 (本题引用的板子/题目)</span>
                </h3>
                {problem.outboundLinks.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-tertiary)]">
                    在题解中使用 <code>[[板子名]]</code> 或 <code>[[题号]]</code> 即可建立知识关联。
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {problem.outboundLinks.map((lnk) => (
                      <button
                        key={lnk}
                        type="button"
                        onClick={() => onNavigateWikiLink(lnk)}
                        className="w-full flex items-center gap-2 p-2 rounded-lg text-left text-[13px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#0071e3]" />
                        <span>{lnk}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="p-4 rounded-2xl border space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-list)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <h3 className="text-[14px] font-semibold flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-purple-500" />
                  <span>反向链接 Backlinks (引用本题的笔记/赛事单)</span>
                </h3>
                {problem.backlinks.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-tertiary)]">暂无其他条目反向引用本题。</p>
                ) : (
                  <div className="space-y-1.5">
                    {problem.backlinks.map((b) => (
                      <button
                        key={`${b.sourceType}-${b.sourceId}`}
                        type="button"
                        onClick={() => onNavigateWikiLink(b.sourceId)}
                        className="w-full flex items-center justify-between p-2 rounded-lg text-left text-[13px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                      >
                        <span className="font-medium truncate">{b.sourceTitle}</span>
                        <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">
                          {b.sourceType === 'contest'
                            ? '赛事单'
                            : b.sourceType === 'template'
                            ? '算法板子'
                            : b.category}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Source, URL & Local Files */}
            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{
                backgroundColor: 'var(--bg-list)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h3 className="text-[14px] font-semibold">题目来源与本地文件</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">题单 / 来源备注</label>
                  <input
                    type="text"
                    value={source}
                    onChange={(e) => {
                      setSource(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="如：LeetCode 周赛 / 动态规划专题 / 经典面试题"
                    className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">原题 URL</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={url}
                      onChange={(e) => {
                        setUrl(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="https://..."
                      className="flex-1 px-3 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                    {url.trim() && (
                      <button
                        type="button"
                        onClick={handleFetchStatement}
                        disabled={fetchingStatement}
                        className="px-2.5 py-1.5 rounded-lg border text-[12px] text-[#0071e3] dark:text-[#409cff] hover:bg-[#0071e3]/10 shrink-0"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {fetchingStatement ? '抓取中...' : '抓取题面'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <button
                  type="button"
                  onClick={() => window.coderrec.openInExplorer(problem.folderPath)}
                  className="flex items-center gap-1.5 text-[12.5px] text-[#0071e3] dark:text-[#409cff] hover:underline"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>打开本地题目目录 ({problem.folderPath})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex items-center gap-1 text-[12.5px] text-red-500 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>删除题目</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
