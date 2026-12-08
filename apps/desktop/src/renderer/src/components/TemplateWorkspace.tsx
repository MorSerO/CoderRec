import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { markdown as cmMarkdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import type { AlgorithmTemplate } from '@coderrec/core';
import { Copy, Check, Save, Printer, Trash2, Link2, Edit3, Eye } from 'lucide-react';
import { MarkdownViewer } from './MarkdownViewer';

interface TemplateWorkspaceProps {
  template: AlgorithmTemplate;
  darkMode: boolean;
  onUpdated: (tpl: AlgorithmTemplate) => void;
  onDeleted: (id: string) => void;
  onNavigateWikiLink: (target: string) => void;
  onExportBook: () => void;
}

export const TemplateWorkspace: React.FC<TemplateWorkspaceProps> = ({
  template,
  darkMode,
  onUpdated,
  onDeleted,
  onNavigateWikiLink,
  onExportBook,
}) => {
  const [title, setTitle] = React.useState(template.title);
  const [category, setCategory] = React.useState(template.category);
  const [complexity, setComplexity] = React.useState(template.complexity);
  const [language, setLanguage] = React.useState<'cpp' | 'python' | 'java'>(template.language);
  const [summary, setSummary] = React.useState(template.summary);
  const [content, setContent] = React.useState(template.content);
  const [code, setCode] = React.useState(template.code);
  const [editingNotes, setEditingNotes] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setTitle(template.title);
    setCategory(template.category);
    setComplexity(template.complexity);
    setLanguage(template.language);
    setSummary(template.summary);
    setContent(template.content);
    setCode(template.code);
    setDirty(false);
  }, [template.id, template.updatedAt]);

  const handleSave = async () => {
    const saved = await window.coderrec.upsertTemplate({
      id: template.id,
      title,
      category,
      complexity,
      language,
      summary,
      content,
      code,
      tags: template.tags,
    });
    setDirty(false);
    onUpdated(saved);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const langExt = React.useMemo(() => {
    if (language === 'python') return [python()];
    if (language === 'java') return [java()];
    return [cpp()];
  }, [language]);

  return (
    <main className="flex-1 h-full flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Header */}
      <div className="px-6 py-3.5 border-b space-y-2 shrink-0" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="px-2 py-0.5 rounded-md text-[11.5px] font-mono bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 shrink-0">
              [[{template.id}]]
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className="text-[18px] font-semibold bg-transparent focus:outline-none flex-1 min-w-0"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已复制板子' : '复制代码'}</span>
            </button>

            <button
              type="button"
              onClick={onExportBook}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>导出打印版板子册</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium ${
                dirty
                  ? 'bg-[#0071e3] text-white'
                  : 'border text-[var(--text-secondary)]'
              }`}
              style={!dirty ? { borderColor: 'var(--border-hairline)' } : undefined}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{dirty ? '保存模板' : '已保存'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <input
            type="text"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setDirty(true);
            }}
            placeholder="所属分类"
            className="w-36 px-2.5 py-1 rounded-md border bg-transparent"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
          <input
            type="text"
            value={complexity}
            onChange={(e) => {
              setComplexity(e.target.value);
              setDirty(true);
            }}
            placeholder="时间/空间复杂度 (如 O(N log N))"
            className="w-48 px-2.5 py-1 rounded-md border font-mono bg-transparent"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value as 'cpp' | 'python' | 'java');
              setDirty(true);
            }}
            className="px-2 py-1 rounded-md border bg-transparent"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <option value="cpp">C++</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
          </select>
          <input
            type="text"
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              setDirty(true);
            }}
            placeholder="一句话使用要点与易错提示..."
            className="flex-1 min-w-[200px] px-2.5 py-1 rounded-md border bg-transparent"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
        </div>
      </div>

      {/* Split Body: Left Explanation & Backlinks, Right Standard Code */}
      <div className="flex-1 grid grid-cols-12 overflow-hidden">
        <div
          className="col-span-5 h-full flex flex-col border-r overflow-hidden"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="px-4 py-2 flex items-center justify-between border-b shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span className="text-[12.5px] font-semibold">算法原理与注意事项</span>
            <button
              type="button"
              onClick={() => setEditingNotes((v) => !v)}
              className="flex items-center gap-1 text-[12px] text-[#0071e3] dark:text-[#409cff]"
            >
              {editingNotes ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              <span>{editingNotes ? '预览公式' : '编辑说明'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {editingNotes ? (
              <CodeMirror
                value={content}
                height="320px"
                theme={darkMode ? oneDark : 'light'}
                extensions={[cmMarkdown()]}
                onChange={(val) => {
                  setContent(val);
                  setDirty(true);
                }}
                basicSetup={{ lineNumbers: false }}
              />
            ) : (
              <MarkdownViewer content={content} onNavigateWikiLink={onNavigateWikiLink} />
            )}

            {/* Backlinks: Problems using this template */}
            <div
              className="p-3.5 rounded-xl border space-y-2"
              style={{
                backgroundColor: 'var(--bg-list)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="text-[12.5px] font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#0071e3]" />
                <span>关联实战例题 ({template.backlinks.length})</span>
              </div>
              {template.backlinks.length === 0 ? (
                <p className="text-[12px] text-[var(--text-tertiary)]">
                  在任何题目的题解中写入 <code>[[{template.id}]]</code>，该题目将自动汇总于此。
                </p>
              ) : (
                <div className="space-y-1">
                  {template.backlinks.map((b) => (
                    <button
                      key={b.sourceId}
                      type="button"
                      onClick={() => onNavigateWikiLink(b.sourceId)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[12.5px] hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <span className="font-medium truncate">{b.sourceTitle}</span>
                      <span className="text-[11px] text-[var(--text-tertiary)]">{b.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`确定删除算法模板「${template.title}」吗？`)) {
                    await window.coderrec.deleteTemplate(template.id);
                    onDeleted(template.id);
                  }
                }}
                className="flex items-center gap-1 text-[12px] text-red-500 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除此模板</span>
              </button>
            </div>
          </div>
        </div>

        <div className="col-span-7 h-full flex flex-col overflow-hidden">
          <div
            className="px-4 py-2 text-[12.5px] font-semibold border-b shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            标准封装代码 ({language.toUpperCase()})
          </div>
          <div className="flex-1 overflow-auto">
            <CodeMirror
              value={code}
              height="100%"
              theme={darkMode ? oneDark : 'light'}
              extensions={langExt}
              onChange={(val) => {
                setCode(val);
                setDirty(true);
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
};
