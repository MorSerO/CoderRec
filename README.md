# CoderRec

**CoderRec** 是一款通用的一体化**算法学习、刷题复盘与代码模板管理工作台**，适用于日常算法训练、技术面试刷题以及各大主流 OJ（LeetCode、洛谷、Codeforces、AtCoder、牛客、AcWing 等）的体系化沉淀。

它融合了 **Apple 极简桌面 GUI 体验**、**现代双链知识网络（树状分类 + 多级标签 + 双向引用 + 知识图谱）**、**浏览器一键抓取完整题面与本地 C++/Python/Java 样例评测**，以及 **跨平台通用的 MCP Server 与开放式 Agent Skills**，让你既能在清爽优雅的桌面端沉浸刷题复盘，也能随时指挥任何 AI Agent（Claude Code、Cursor、Codex、VS Code Copilot、Windsurf、Cline、Antigravity 等）管理题库、检验代码与诊断薄弱专题。

---

## 核心特性

- **题目 · 题解（含参考正解 Std） · 代码练习评测台一体化**
  - **清晰的职责分离**：左屏阅读/编辑 KaTeX 数学公式题面与复盘题解（参考正解 `Std` 代码统一沉淀在题解代码块中永久归档）；右屏基于 CodeMirror 6 提供纯净的个人代码练习与对拍草稿工作台。
  - **内置本地沙盒评测台**：直接调用本机 `g++ (-std=c++20 -O2)` / `python` / `javac` 批量跑样例，实时反馈 `AC` / `WA` / `TLE` / `RE` / `CE`、运行耗时与输出对比。
- **本地文件热同步（1.1.2）**
  - AI 或外部编辑器修改文件后，桌面端会自动刷新。切回窗口时也会检查更新，点击顶部「同步」或按 `F5`、`Ctrl+R`（macOS 为 `⌘R`）可立即同步。
  - 同步时保留当前文档未保存的字段，练习代码按文件独立处理。若同一字段两边都有改动，请选择「保留本地」后再保存，或选择「采用磁盘」放弃该字段的草稿。测试样例和训练单题目列表各作为一个字段处理。
- **五维分类与双向链接知识网络**
  - **多级树状目录分类**：支持自由构建任意层级的算法分类树（也可在应用内一键生成通用算法空分类骨架），随时移动或删除题目。
  - **多级标签体系**：支持 `#DP/区间DP`、`#套路/二分答案`、`#易错/边界遗漏` 等正交标签聚合。
  - **双向链接 `[[WikiLinks]]` 与反向引用（Backlinks）**：在题解中引用 `[[懒标记线段树]]` 或关联题号，自动双向汇总引用该模板的所有例题。
  - **交互式知识关联图谱（Graph View）** 与 **`Ctrl/Cmd + K` 全局命令面板**。
- **代码模板库 & 可打印手册导出**
  - 沉淀模块化算法与数据结构代码模板，支持一键插入当前代码编辑器，或一键生成带双栏目录与 A4 排版的 **可打印算法代码模板手册（HTML / PDF）**。
- **训练题单 & 间隔重复记忆看板**
  - 管理专题刷题单与限时模拟进度，提供近 12 周刷题热力图、`#易错/*` 高频失误警示与每日待复习队列。
- **浏览器插件一键导入完整题面与测试样例**
  - 默认监听本地 `127.0.0.1:27121`（兼容 Competitive Companion 浏览器插件），点击插件即可自动抓取**具体题面正文（含数学公式与输入输出说明）**及全部官方测试样例。
- **全生态通用 MCP Server + Agent Skills**
  - 遵循标准 Model Context Protocol (Stdio) 与开放 `SKILL.md` 规范，零平台绑定，开箱适配所有主流 AI 编程助手。

---

## 快速开始

### 1. 环境要求

- **Node.js** `>= 18`（推荐 `>= 20`）与 **pnpm**
- 可选（用于本地代码编译评测）：`g++`（C++17/20）、`python` / `python3`、`javac` / `java`

### 2. 安装与启动桌面端

> **Windows 用户直接下载**：可直接前往 [GitHub Releases](https://github.com/MorSerO/CoderRec/releases) 下载打包好的安装包 `CoderRec-Setup-1.1.0.exe` 或免安装便携版 `CoderRec-Portable-1.1.0.exe`。

从源码构建与开发：

```bash
git clone https://github.com/MorSerO/CoderRec.git
cd CoderRec

pnpm install

# 开发模式启动桌面端 GUI
pnpm dev

# 全量生产构建 (Core + MCP + Desktop)
pnpm build

# 预览生产构建版桌面应用
pnpm start

# 打包生成独立 Windows 桌面软件 (.exe 安装包 + 免安装便携版)
pnpm dist:win
```

---

## 接入 AI Agent（通用 MCP & Skills）

构建完成后，独立打包的 MCP Server 位于 `packages/mcp/dist/index.js`，开放技能包位于 `skills/`（`coderrec-manager` 与 `coderrec-coach`）。

桌面端与 MCP Server 默认通过 `~/.coderrec/settings.json` 自动共享同一个激活的数据工作区目录（也可通过 `--vault <path>` 或环境变量 `CODERREC_VAULT` 指定）。

### 一键配置脚本

```bash
# 同步仓库内 .agents/skills 与 .claude/skills
pnpm setup:agents

# 生成当前项目级 MCP 配置 (.mcp.json / .cursor/mcp.json / .vscode/mcp.json)
pnpm setup:agents --target project

# 安装全局 Skills 到 ~/.claude/skills 与 ~/.agents/skills
pnpm setup:agents --target global-skills
```

各客户端（**Claude Code、Claude Desktop、Cursor、VS Code Copilot、Codex CLI、Windsurf、Cline、Gemini CLI、Antigravity**）的详细配置示例请参阅 [integrations/README.md](./integrations/README.md)。

### MCP 工具一览（14 Tools）

| 工具名 | 用途 |
| :--- | :--- |
| `coderrec_list_problems` | 多维检索题目（关键词、分类树前缀、多级标签、平台、状态、待复习） |
| `coderrec_get_problem` | 读取完整题面、题解、多解源码、测试样例与双向链接关系 |
| `coderrec_upsert_problem` | 创建或更新题目、分类、标签、题面（支持根据 URL 自动抓取正文）、题解（含 `Std` 正解）与样例 |
| `coderrec_update_editorial` | 撰写、替换或追加复盘题解（包含参考正解 `Std` 代码块与双链引用） |
| `coderrec_move_or_delete_problem` | 移动题目分类目录或删除题目 |
| `coderrec_save_solution` | 仅在用户要求更新练习工作台临时草稿时修改工作台代码（不用于记录正解） |
| `coderrec_run_tests` | 调用本地编译器运行样例评测（支持通过 `codeOverride` 无痕验证 `Std` 代码并返回 `AC/WA/TLE/RE/CE`） |
| `coderrec_manage_categories` | 查看、新建、重命名、删除或初始化算法分类目录树 |
| `coderrec_get_knowledge_graph` | 获取多级标签树与双向链接知识图谱节点/边 |
| `coderrec_list_templates` | 检索算法与数据结构代码模板库 |
| `coderrec_upsert_template` | 创建或更新可复用代码模板 |
| `coderrec_manage_contest` | 管理专题刷题单与模拟训练记录 |
| `coderrec_get_review_and_stats` | 获取今日待复习队列、专题掌握度、热力图与 `#易错/*` 统计 |
| `coderrec_record_review` | 记录间隔重复复习反馈并调度下次复习时间 |

---

## 工程结构

```text
CoderRec/
├── packages/
│   ├── core/          # @coderrec/core: 数据工作区、分类树、双链图谱、题面抓取、本地评测与手册导出引擎
│   └── mcp/           # @coderrec/mcp: 标准 Stdio MCP Server (单文件零外部依赖打包)
├── apps/
│   └── desktop/       # @coderrec/desktop: Apple 风格 Electron + React + Tailwind + CodeMirror 6 桌面端
├── skills/            # 跨平台开放规范 Agent Skills (coderrec-manager / coderrec-coach)
├── integrations/      # 各主流 AI 客户端 MCP & Skills 接入指南
└── scripts/           # 多 Agent 自动接入脚本、图标生成与端到端自动化测试套件
```

## License

[MIT](./LICENSE)
