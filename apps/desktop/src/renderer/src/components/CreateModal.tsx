import React from 'react';
import type { ContestSheetType } from '@coderrec/core';
import { X } from 'lucide-react';

export type ModalDialogState =
  | { kind: 'closed' }
  | { kind: 'new-problem'; defaultCategory?: string }
  | { kind: 'new-template' }
  | { kind: 'new-contest' }
  | { kind: 'new-category'; parentPath?: string };

interface CreateModalProps {
  modal: ModalDialogState;
  allCategories: string[];
  onClose: () => void;
  onCreateProblem: (data: {
    oj: string;
    problemCode: string;
    title: string;
    url?: string;
    category: string;
    difficulty: string;
    tags: string[];
  }) => Promise<void>;
  onCreateTemplate: (data: {
    title: string;
    category: string;
    complexity: string;
    language: 'cpp' | 'python' | 'java';
  }) => Promise<void>;
  onCreateContest: (data: {
    title: string;
    type: ContestSheetType;
    problemCount: number;
  }) => Promise<void>;
  onCreateCategory: (fullPath: string) => Promise<void>;
}

export const CreateModal: React.FC<CreateModalProps> = ({
  modal,
  allCategories,
  onClose,
  onCreateProblem,
  onCreateTemplate,
  onCreateContest,
  onCreateCategory,
}) => {
  const [oj, setOj] = React.useState('LeetCode');
  const [problemCode, setProblemCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [category, setCategory] = React.useState('动态规划/区间DP');
  const [difficulty, setDifficulty] = React.useState('');
  const [tagsText, setTagsText] = React.useState('');
  const [complexity, setComplexity] = React.useState('O(N log N)');
  const [language, setLanguage] = React.useState<'cpp' | 'python' | 'java'>('cpp');
  const [contestType, setContestType] = React.useState<ContestSheetType>('Practice');
  const [problemCount, setProblemCount] = React.useState(6);
  const [catName, setCatName] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setSubmitting(false);
    if (modal.kind === 'new-problem') {
      setTitle('');
      setProblemCode('');
      setUrl('');
      setDifficulty('');
      setTagsText('');
      setCategory(modal.defaultCategory || allCategories[0] || '基础算法/贪心与构造');
    } else if (modal.kind === 'new-template') {
      setTitle('');
      setCategory('数据结构');
      setComplexity('O(N log N)');
      setLanguage('cpp');
    } else if (modal.kind === 'new-contest') {
      setTitle('');
      setContestType('Practice');
      setProblemCount(6);
    } else if (modal.kind === 'new-category') {
      setCatName(modal.parentPath ? `${modal.parentPath}/` : '');
    }
  }, [modal, allCategories]);

  if (modal.kind === 'closed') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (modal.kind === 'new-problem') {
        if (!title.trim()) return;
        await onCreateProblem({
          oj,
          problemCode: problemCode.trim(),
          title: title.trim(),
          url: url.trim() || undefined,
          category: category.trim() || '未分类',
          difficulty: difficulty.trim(),
          tags: tagsText
            .split(/[,，\s]+/)
            .map((s) => s.trim().replace(/^#/, ''))
            .filter(Boolean),
        });
        onClose();
      } else if (modal.kind === 'new-template') {
        if (!title.trim()) return;
        await onCreateTemplate({
          title: title.trim(),
          category: category.trim() || '通用模板',
          complexity: complexity.trim(),
          language,
        });
        onClose();
      } else if (modal.kind === 'new-contest') {
        if (!title.trim()) return;
        await onCreateContest({
          title: title.trim(),
          type: contestType,
          problemCount,
        });
        onClose();
      } else if (modal.kind === 'new-category') {
        if (!catName.trim()) return;
        await onCreateCategory(catName.trim());
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-semibold">
            {modal.kind === 'new-problem' && '新建算法题目'}
            {modal.kind === 'new-template' && '新建算法代码模板'}
            {modal.kind === 'new-contest' && '新建训练题单 / 模拟记录'}
            {modal.kind === 'new-category' && '新建算法分类目录'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-md hover:bg-black/5">
            <X className="w-4 h-4" />
          </button>
        </div>

        {modal.kind === 'new-problem' && (
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">来源平台</label>
                <select
                  value={oj}
                  onChange={(e) => setOj(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="LeetCode">LeetCode</option>
                  <option value="Codeforces">Codeforces</option>
                  <option value="Luogu">洛谷 Luogu</option>
                  <option value="AtCoder">AtCoder</option>
                  <option value="NowCoder">牛客 NowCoder</option>
                  <option value="AcWing">AcWing</option>
                  <option value="QOJ">QOJ</option>
                  <option value="Other">其他来源</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">题号 (如 300 / P1880)</label>
                <input
                  type="text"
                  value={problemCode}
                  onChange={(e) => setProblemCode(e.target.value)}
                  placeholder="选填，自动生成 ID"
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">题目标题 *</label>
              <input
                autoFocus
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：最长递增子序列 / 石子合并"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">
                原题 URL（选填，填入后自动抓取具体题面正文）
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://leetcode.cn/problems/... 或 https://www.luogu.com.cn/problem/..."
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">归属分类路径</label>
                <input
                  list="coderrec-cat-list"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
                <datalist id="coderrec-cat-list">
                  {allCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">难度分 / 等级</label>
                <input
                  type="text"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  placeholder="如 Medium / 1600 / 提高"
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">多级标签 (空格或逗号分隔)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="如：DP/树形DP 套路/二分答案"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>
          </div>
        )}

        {modal.kind === 'new-template' && (
          <div className="space-y-3 text-[13px]">
            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">模板名称 (同时作为 [[双链ID]]) *</label>
              <input
                autoFocus
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：树状数组区间修改 / Dijkstra最短路"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">所属大类</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">复杂度</label>
                <input
                  type="text"
                  value={complexity}
                  onChange={(e) => setComplexity(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border font-mono bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">语言</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'cpp' | 'python' | 'java')}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="cpp">C++</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {modal.kind === 'new-contest' && (
          <div className="space-y-3 text-[13px]">
            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">题单 / 训练名称 *</label>
              <input
                autoFocus
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：动态规划专项题单 / 周赛训练 #12"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">类型</label>
                <select
                  value={contestType}
                  onChange={(e) => setContestType(e.target.value as ContestSheetType)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="Practice">专题练习题单</option>
                  <option value="Contest">限时模拟 / 比赛</option>
                  <option value="LeetCode">LeetCode</option>
                  <option value="Codeforces">Codeforces</option>
                  <option value="AtCoder">AtCoder</option>
                  <option value="Custom">自定义计划</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">初始题目数量</label>
                <input
                  type="number"
                  min={1}
                  max={26}
                  value={problemCount}
                  onChange={(e) => setProblemCount(Number(e.target.value) || 6)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>
          </div>
        )}

        {modal.kind === 'new-category' && (
          <div className="space-y-2 text-[13px]">
            <label className="block text-[11.5px] text-[var(--text-secondary)]">
              分类路径（使用 <code>/</code> 分隔多级目录，如 <code>动态规划/斜率优化</code>）
            </label>
            <input
              autoFocus
              required
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="例如：图论/拓扑排序"
              className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border text-[12.5px]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            取消
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white text-[12.5px] font-medium"
          >
            {submitting ? '创建中...' : '创建'}
          </button>
        </div>
      </form>
    </div>
  );
};
