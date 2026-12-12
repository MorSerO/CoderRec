import React from 'react';
import {
  PanelLeft,
  Columns2,
  Search,
  Sun,
  Moon,
  FolderOpen,
  Radio,
  Minus,
  Square,
  X,
  Code2,
  CircleHelp,
  RefreshCw,
} from 'lucide-react';

interface TitleBarProps {
  vaultPath: string;
  companionPort: number | null;
  darkMode: boolean;
  sidebarOpen: boolean;
  listPaneOpen: boolean;
  guideActive?: boolean;
  syncing?: boolean;
  onToggleDarkMode: () => void;
  onToggleSidebar: () => void;
  onToggleListPane: () => void;
  onOpenCommandPalette: () => void;
  onOpenGuide: () => void;
  onSyncVault: () => void;
  onSwitchVault: () => void;
  onOpenVaultFolder: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  vaultPath,
  companionPort,
  darkMode,
  sidebarOpen,
  listPaneOpen,
  guideActive,
  syncing,
  onToggleDarkMode,
  onToggleSidebar,
  onToggleListPane,
  onOpenCommandPalette,
  onOpenGuide,
  onSyncVault,
  onSwitchVault,
  onOpenVaultFolder,
}) => {
  const vaultBaseName = React.useMemo(() => {
    const clean = vaultPath.replace(/\\/g, '/');
    const parts = clean.split('/').filter(Boolean);
    return parts[parts.length - 1] || 'CoderRec';
  }, [vaultPath]);

  return (
    <header
      className="h-10 shrink-0 flex items-center justify-between px-3 border-b select-none app-drag-region"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Left: Brand + Pane Toggles */}
      <div className="flex items-center gap-2 app-no-drag">
        <div className="flex items-center gap-1.5 pr-1">
          <div className="w-5 h-5 rounded-md bg-[#0071e3] flex items-center justify-center shadow-sm">
            <Code2 className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-[13px] font-semibold tracking-tight">CoderRec</span>
        </div>

        <button
          type="button"
          onClick={onToggleSidebar}
          title="切换导航侧边栏 (Ctrl+B)"
          className={`p-1.5 rounded-md transition-colors ${
            sidebarOpen
              ? 'text-[#0071e3] bg-[#0071e3]/10 dark:text-[#409cff]'
              : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleListPane}
          title="切换中间列表栏 (Ctrl+\)"
          className={`p-1.5 rounded-md transition-colors ${
            listPaneOpen
              ? 'text-[#0071e3] bg-[#0071e3]/10 dark:text-[#409cff]'
              : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <Columns2 className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Spotlight Command Palette Trigger */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="app-no-drag flex items-center justify-between w-80 max-w-[38vw] px-3 py-1 rounded-lg text-[12px] border transition-all hover:border-[#0071e3]/40"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
        }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 shrink-0 opacity-70" />
          <span className="truncate">搜索题目、算法板子、标签或指令...</span>
        </span>
        <kbd className="ml-2 px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/5 dark:bg-white/10 shrink-0">
          Ctrl K
        </kbd>
      </button>

      {/* Right: Companion Status, Workspace Switcher, Theme, Window Buttons */}
      <div className="flex items-center gap-1.5 app-no-drag">
        <div
          title={
            companionPort
              ? `Competitive Companion 浏览器一键抓题已就绪 (127.0.0.1:${companionPort})`
              : 'Competitive Companion 端口未激活'
          }
          className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] border"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          <Radio
            className={`w-3 h-3 ${
              companionPort ? 'text-emerald-500' : 'text-zinc-400'
            }`}
          />
          <span>{companionPort ? `抓题 :${companionPort}` : '抓题离线'}</span>
        </div>

        <button
          type="button"
          onClick={onSyncVault}
          aria-busy={syncing}
          aria-label="同步"
          title="从磁盘同步外部模型或编辑器的最新修改 (F5 / Ctrl+R)"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium border text-[var(--text-secondary)] hover:text-[#0071e3] dark:hover:text-[#409cff] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#0071e3]' : ''}`} />
          <span className="hidden sm:inline">同步</span>
        </button>

        <div className="flex items-center rounded-md border overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
          <button
            type="button"
            onClick={onSwitchVault}
            title={`当前工作区：${vaultPath}\n点击切换工作区目录`}
            className="px-2 py-1 text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors max-w-[140px] truncate"
          >
            {vaultBaseName}
          </button>
          <button
            type="button"
            onClick={onOpenVaultFolder}
            title="在系统文件管理器中打开数据目录"
            className="p-1 border-l hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <FolderOpen className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          title="操作说明与快捷键指南 (F1)"
          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium transition-colors ${
            guideActive
              ? 'text-[#0071e3] bg-[#0071e3]/12 dark:text-[#409cff]'
              : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <CircleHelp className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">操作说明</span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          title={darkMode ? '切换为浅色外观' : '切换为深色外观'}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <div className="h-3.5 w-[1px] mx-0.5 bg-black/10 dark:bg-white/10" />

        {/* Sleek Window Controls */}
        <button
          type="button"
          onClick={() => window.coderrec.minimizeWindow()}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          title="最小化"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => window.coderrec.toggleMaximizeWindow()}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          title="最大化 / 还原"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => window.coderrec.closeWindow()}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-red-500 hover:text-white transition-colors"
          title="关闭"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
