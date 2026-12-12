import React from 'react';
import {
  BookOpen,
  Plus,
  FolderTree,
  Play,
  Link2,
  Hash,
  Radio,
  Printer,
  Sparkles,
  Keyboard,
  Copy,
  Check,
  BookMarked,
  Trophy,
  Trash2,
} from 'lucide-react';

interface UserGuideViewProps {
  vaultPath: string;
  companionPort: number | null;
  hasCategories: boolean;
  isWelcomeEmptyState?: boolean;
  onNewProblem: () => void;
  onNewTemplate: () => void;
  onNewContest: () => void;
  onInitPresetCategories: () => Promise<void>;
}

type GuideTab = 'quickstart' | 'workspace' | 'companion' | 'agent' | 'shortcuts';

export const UserGuideView: React.FC<UserGuideViewProps> = ({
  vaultPath,
  companionPort,
  hasCategories,
  isWelcomeEmptyState = false,
  onNewProblem,
  onNewTemplate,
  onNewContest,
  onInitPresetCategories,
}) => {
  const [activeTab, setActiveTab] = React.useState<GuideTab>('quickstart');
  const [initializingCats, setInitializingCats] = React.useState(false);
  const [catDoneToast, setCatDoneToast] = React.useState(false);
  const [copiedIdx, setCopiedIdx] = React.useState<number | null>(null);

  const handleInitPresets = async () => {
    setInitializingCats(true);
    try {
      await onInitPresetCategories();
      setCatDoneToast(true);
      setTimeout(() => setCatDoneToast(false), 3000);
    } finally {
      setInitializingCats(false);
    }
  };

  const copyPrompt = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const agentPrompts = [
    '帮我把这道题整理进 CoderRec，自动归入合适的算法分类目录，补全 KaTeX 题面与测试样例，并将验证通过的正解（Std）附在题解代码块中。',
    '查看我目前在 CoderRec 中的刷题统计、今日待复习题目与 #易错/* 标签，帮我诊断薄弱专题并制定本周练习计划。',
    '帮我把这段数据结构代码封装为模块化模板，存入 CoderRec 的算法模板库并注明时间复杂度与使用注意事项。',
  ];

  return (
    <main
      className="flex-1 h-full overflow-y-auto px-6 py-7"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Hero Header */}
        <div
          className="p-6 rounded-2xl border space-y-4"
          style={{
            backgroundColor: 'var(--bg-list)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#0071e3]/10 text-[#0071e3] dark:text-[#409cff]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isWelcomeEmptyState ? '欢迎使用 CoderRec · 全新空白工作区已就绪' : 'CoderRec 应用内操作说明与使用手册'}</span>
              </div>
              <h1 className="text-[22px] font-semibold tracking-tight">
                CoderRec 算法与编程知识工作台操作指南
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                集「题面管理 · 题解复盘 · 多版本代码 · 本地编译评测 · 双链知识图谱 · 代码模板手册导出 · AI Agent 协同」于一体。随时可点击右上角 <strong>? 操作说明</strong> 按钮或按 <kbd className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-black/5 dark:bg-white/10">F1</kbd> 打开本手册。
              </p>
            </div>
          </div>

          {/* Quick Onboarding Action Buttons */}
          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onNewProblem}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12.5px] font-medium shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>新建第一道题目</span>
            </button>

            <button
              type="button"
              onClick={handleInitPresets}
              disabled={initializingCats}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[12.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <FolderTree className="w-4 h-4 text-[#0071e3] dark:text-[#409cff]" />
              <span>
                {initializingCats
                  ? '正在创建目录...'
                  : hasCategories
                  ? '补全通用算法空分类目录'
                  : '一键生成通用算法空分类树'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNewTemplate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[12.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <BookMarked className="w-3.5 h-3.5 text-indigo-500" />
              <span>新建代码模板</span>
            </button>

            <button
              type="button"
              onClick={onNewContest}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[12.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>新建训练题单</span>
            </button>
          </div>

          {catDoneToast && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[12.5px] font-medium">
              已创建七大通用算法专题空分类目录（可在左侧「算法分类树」自由增删改）！
            </div>
          )}
        </div>

        {/* Apple Segmented Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="apple-segmented">
            {(
              [
                ['quickstart', '1. 快速上手流程'],
                ['workspace', '2. 双链、评测与删除'],
                ['companion', '3. 浏览器一键导题'],
                ['agent', '4. AI Agent 协同 (MCP)'],
                ['shortcuts', '5. 快捷键速查'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`apple-segmented-btn ${activeTab === key ? 'active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: Quick Start */}
        {activeTab === 'quickstart' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="w-8 h-8 rounded-xl bg-[#0071e3]/12 text-[#0071e3] dark:text-[#409cff] flex items-center justify-center font-bold text-[14px]">
                01
              </div>
              <h3 className="text-[15px] font-semibold">搭建你的算法分类树</h3>
              <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                在左侧导航栏「算法分类树」点击 <code>+</code> 可创建任意深度的多级目录（例如 <code>动态规划/区间DP</code>），也可点击上方按钮一键生成通用空分类骨架，鼠标悬停在空目录上可随时删除。
              </p>
            </div>

            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-[14px]">
                02
              </div>
              <h3 className="text-[15px] font-semibold">三种方式录入题目与正文</h3>
              <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc pl-4">
                <li><strong>手动新建 / 链接抓取</strong>：按 <code>Ctrl+N</code> 新建，填入原题 URL 后自动抓取具体题面正文。</li>
                <li><strong>浏览器一键导题</strong>：在题目网页点击 Competitive Companion 插件，自动拉取<strong>完整题面正文</strong>与全部测试样例。</li>
                <li><strong>AI 归档</strong>：把代码或题目发给 AI Agent，自动分类落盘并热同步到桌面端。</li>
              </ul>
            </div>

            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-[14px]">
                03
              </div>
              <h3 className="text-[15px] font-semibold">分屏写码、评测与间隔复习</h3>
              <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                在「分屏工作台」左屏撰写支持 KaTeX 公式与 <code>[[双链]]</code> 的题解，右屏编写多份代码并按 <code>Ctrl+Enter</code> 本地跑样例。做完后点击顶部「复习打卡（生疏/一般/熟练）」，系统按记忆曲线自动排入「今日待复习」。
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: Workspace Deep Dive */}
        {activeTab === 'workspace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-[14.5px] font-semibold flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-500" />
                <span>题解归档正解 vs 代码评测练习工作台</span>
              </h3>
              <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc pl-4">
                <li><strong>职责分离设计</strong>：参考正解（<code>Std</code>）统一记录在左侧<strong>题解</strong>的 Markdown 代码块中永久归档；右侧<strong>代码评测工作台</strong>专供你自己动手敲代码练习与本地评测，不用于存储归档正解。</li>
                <li>底部「本地样例测试台」支持多组输入输出，点击<strong>运行评测</strong>自动调用本机 <code>g++ (-std=c++20 -O2)</code> / <code>python</code> / <code>javac</code> 并返回 <code>AC / WA / TLE / RE / CE</code> 与耗时。</li>
                <li>如需自定义编译参数，可编辑工作区目录下的 <code>.coderrec/config.json</code>。</li>
              </ul>
            </div>

            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-[14.5px] font-semibold flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-500" />
                <span>便捷删除题目、移动分类与拉取题面</span>
              </h3>
              <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc pl-4">
                <li><strong>删除题目</strong>：① 鼠标悬停在中间列表的任意题目卡片右上角点击垃圾桶图标；或 ② 直接点击题目工作台顶部工具栏右侧的垃圾桶图标，二次确认后即可彻底删除。</li>
                <li><strong>移动分类</strong>：在题目标题下方的分类下拉框直接选择新目录，保存后自动迁移对应本地文件夹。</li>
                <li><strong>拉取题面</strong>：若题目填有原题 URL，点击题面工具栏上的「拉取题面」即可重新抓取并格式化具体题目内容。</li>
              </ul>
            </div>

            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-[14.5px] font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#0071e3]" />
                <span>双向链接 [[WikiLinks]] 与多级 #标签</span>
              </h3>
              <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc pl-4">
                <li>在题解中输入 <code>[[模板名称]]</code> 或 <code>[[题号]]</code>（例如 <code>[[懒标记线段树]]</code>），阅读模式下可一键跳转，并在目标模板页自动聚合<strong>反向链接（Backlinks）</strong>。</li>
                <li>支持多级标签如 <code>#DP/区间DP</code>、<code>#套路/二分答案</code>；将常见失误记为 <code>#易错/边界遗漏</code> 等标签后，可在「统计看板」自动汇总高频易错点。</li>
              </ul>
            </div>

            <div
              className="p-5 rounded-2xl border space-y-2.5"
              style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-[14.5px] font-semibold flex items-center gap-2">
                <Printer className="w-4 h-4 text-indigo-500" />
                <span>可打印代码模板手册与训练题单</span>
              </h3>
              <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed list-disc pl-4">
                <li>在「算法模板库」沉淀常用代码模板后，写题时可通过代码栏右上角下拉框一键嵌入。</li>
                <li>点击侧边栏模板库旁的<strong>打印机图标</strong>，可一键生成带双栏目录的 A4 排版 HTML，按 <code>Ctrl+P</code> 即可打印或导出 PDF 速查手册。</li>
                <li>在「训练题单」可按题号清单追踪专题刷题计划或模拟训练的完成进度。</li>
              </ul>
            </div>
          </div>
        )}

        {/* TAB 3: Competitive Companion */}
        {activeTab === 'companion' && (
          <div
            className="p-5 rounded-2xl border space-y-3.5"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-500" />
                <span>Chrome / Edge 浏览器插件一键导入完整题面与测试样例</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-mono bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                {companionPort ? `当前监听中 127.0.0.1:${companionPort}` : '端口未激活'}
              </span>
            </div>

            <ol className="text-[13px] text-[var(--text-secondary)] space-y-2 list-decimal pl-5 leading-relaxed">
              <li>
                在 Chrome 或 Edge 扩展商店安装通用开源抓题插件 <strong>Competitive Companion</strong>（保持默认端口 <code>27121</code> 即可，无需额外配置）。
              </li>
              <li>
                保持 CoderRec 桌面端处于打开状态（顶部标题栏右侧显示绿点 <code>抓题 :27121</code>）。
              </li>
              <li>
                在浏览器打开题目页面（如 LeetCode、洛谷 Luogu、AtCoder、牛客 NowCoder、Codeforces、AcWing 等），点击浏览器工具栏上的 <strong>Competitive Companion 绿色加号图标</strong>。
              </li>
              <li>
                CoderRec 收到通知后会自动根据原题链接<strong>抓取并转换具体题面正文（含数学公式、输入输出说明与数据范围）</strong>，同时导入全部测试样例，直接写码按 <code>Ctrl+Enter</code> 即可本地评测！
              </li>
            </ol>
          </div>
        )}

        {/* TAB 4: AI Agent & MCP */}
        {activeTab === 'agent' && (
          <div
            className="p-5 rounded-2xl border space-y-4"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-1">
              <h3 className="text-[15px] font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0071e3]" />
                <span>使用 AI Agent (MCP & Skills) 智能管理题库与学习诊断</span>
              </h3>
              <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                当前数据工作区路径：<code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">{vaultPath}</code>。
                桌面端与配套的 <code>@coderrec/mcp</code> 服务器自动共享同一个工作区；当你在 Claude Code、Cursor、Codex、VS Code 或 Antigravity 中让 AI 整理题目时，桌面端会<strong>实时热更新</strong>。
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[12.5px] font-semibold">推荐直接复制给 AI Agent 的指令示例：</div>
              {agentPrompts.map((promptText, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border flex items-start justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">
                    “{promptText}”
                  </p>
                  <button
                    type="button"
                    onClick={() => copyPrompt(promptText, idx)}
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11.5px] hover:bg-black/5 dark:hover:bg-white/10"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>复制</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: Keyboard Shortcuts */}
        {activeTab === 'shortcuts' && (
          <div
            className="p-5 rounded-2xl border space-y-3"
            style={{ backgroundColor: 'var(--bg-list)', borderColor: 'var(--border-hairline)' }}
          >
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[#0071e3]" />
              <span>全局快捷键一览</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[13px]">
              {[
                ['Ctrl + K', '打开全局 Spotlight 搜索与快捷命令面板'],
                ['F5 / Ctrl + R', '同步外部修改，保留当前未保存的字段'],
                ['Ctrl + N', '快速新建算法题目'],
                ['Ctrl + S', '保存当前题面、题解、代码与测试样例'],
                ['Ctrl + Enter', '本地编译并批量运行当前题目的测试样例'],
                ['Ctrl + B', '折叠 / 展开左侧分类导航栏'],
                ['Ctrl + \\', '折叠 / 展开中间题目列表栏（专注分屏写码）'],
                ['F1', '随时打开本「操作说明与指南」页面'],
              ].map(([keys, desc]) => (
                <div
                  key={keys}
                  className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <span className="text-[var(--text-secondary)]">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded-md text-[11.5px] font-mono font-semibold bg-black/5 dark:bg-white/10 shrink-0">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
