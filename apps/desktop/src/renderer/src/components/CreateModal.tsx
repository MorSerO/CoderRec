import React from 'react';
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
    type: 'XCPC' | 'Lanqiao' | 'Codeforces' | 'AtCoder' | 'Custom';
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
  const [oj, setOj] = React.useState('Codeforces');
  const [problemCode, setProblemCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('动态规划/区间DP');
  const [difficulty, setDifficulty] = React.useState('');
  const [tagsText, setTagsText] = React.useState('');
  const [complexity, setComplexity] = React.useState('O(N log N)');
  const [language, setLanguage] = React.useState<'cpp' | 'python' | 'java'>('cpp');
  const [contestType, setContestType] = React.useState<'XCPC' | 'Lanqiao' | 'Codeforces' | 'AtCoder' | 'Custom'>('XCPC');
  const [problemCount, setProblemCount] = React.useState(10);
  const [catName, setCatName] = React.useState('');

  React.useEffect(() => {
    if (modal.kind === 'new-problem') {
      setTitle('');
      setProblemCode('');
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
      setContestType('XCPC');
      setProblemCount(10);
    } else if (modal.kind === 'new-category') {
      setCatName(modal.parentPath ? `${modal.parentPath}/` : '');
    }
  }, [modal, allCategories]);

  if (modal.kind === 'closed') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal.kind === 'new-problem') {
      if (!title.trim()) return;
      await onCreateProblem({
        oj,
        problemCode: problemCode.trim(),
        title: title.trim(),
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
            {modal.kind === 'new-template' && '新建 XCPC / 蓝桥杯算法板子'}
            {modal.kind === 'new-contest' && '新建赛事 / 真题补题单'}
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
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">OJ 平台</label>
                <select
                  value={oj}
                  onChange={(e) => setOj(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="Codeforces">Codeforces</option>
                  <option value="Luogu">洛谷 Luogu</option>
                  <option value="Lanqiao">蓝桥杯 Lanqiao</option>
                  <option value="AtCoder">AtCoder</option>
                  <option value="NowCoder">牛客 NowCoder</option>
                  <option value="QOJ">QOJ</option>
                  <option value="LeetCode">LeetCode</option>
                  <option value="Other">其他赛事</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">题号 (如 1999E / P1020)</label>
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
                placeholder="例如：导弹拦截 / Triple Operations"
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
                  placeholder="如 1700 / 省赛压轴"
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
                placeholder="如：DP/树形DP 套路/换根"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>
          </div>
        )}

        {modal.kind === 'new-template' && (
          <div className="space-y-3 text-[13px]">
            <div>
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">板子名称 (同时作为 [[双链ID]]) *</label>
              <input
                autoFocus
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：树状数组区间修改 / Dinic最大流"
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
              <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">赛事 / 训练单名称 *</label>
              <input
                autoFocus
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：2025 ICPC 沈阳站 VP / 第十六届蓝桥杯模拟赛"
                className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">赛制类型</label>
                <select
                  value={contestType}
                  onChange={(e) =>
                    setContestType(
                      e.target.value as 'XCPC' | 'Lanqiao' | 'Codeforces' | 'AtCoder' | 'Custom'
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <option value="XCPC">XCPC 区域赛 (A-M)</option>
                  <option value="Lanqiao">蓝桥杯真题 (A-J)</option>
                  <option value="Codeforces">Codeforces</option>
                  <option value="AtCoder">AtCoder</option>
                  <option value="Custom">自定义题单</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[var(--text-secondary)] mb-1">初始题目数量</label>
                <input
                  type="number"
                  min={1}
                  max={26}
                  value={problemCount}
                  onChange={(e) => setProblemCount(Number(e.target.value) || 8)}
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
              placeholder="例如：图论/2-SAT"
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
            className="px-4 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12.5px] font-medium"
          >
            创建
          </button>
        </div>
      </form>
    </div>
  );
};
