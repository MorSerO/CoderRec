# CoderRec — AI Agent Instructions

CoderRec is a universal cross-platform desktop workspace, MCP server, and Agent Skills suite for algorithm learning, problem archiving, code template management, and programming practice.

## Repository Architecture

- `packages/core` (`@coderrec/core`): Shared data workspace engine (5-dimensional taxonomy, bidirectional `[[WikiLinks]]`, knowledge graph, spaced repetition, OJ problem statement fetcher, printable template handbook HTML exporter, and local C++/Python/Java judge runner).
- `packages/mcp` (`@coderrec/mcp`): Standard Model Context Protocol (MCP) server over Stdio (`dist/index.js`), compatible with any MCP client.
- `apps/desktop` (`@coderrec/desktop`): Apple-style Electron + React + TypeScript + CodeMirror 6 + KaTeX desktop GUI with live file watching and Competitive Companion (`:27121`) browser import.
- `skills/`: Vendor-neutral Agent Skills (`coderrec-manager`, `coderrec-coach`) following the open `SKILL.md` specification.

## Working with the User's Algorithm Workspace

- Whenever managing problems, editorials, templates, practice sheets, or training reviews, prefer the `coderrec_*` MCP tools (and load `skills/coderrec-manager/SKILL.md` or `skills/coderrec-coach/SKILL.md`).
- **Mandatory `std` vs. Workbench Rule**:
  - Whenever the user provides a reference solution (**正解 / std**) or asks the model to write a reference solution (**正解 / std**), **always attach `std` inside the problem's Editorial (`editorial`)** as a Markdown fenced code block (e.g., under `## 参考代码 (Std)`).
  - The **Code & Judge Workbench (`solutions/`)** is exclusively for the user to hand-write practice code and run local sample tests — **do NOT use `solutions/` (`coderrec_save_solution`) to record or archive `std` code**. To test `std` code via `coderrec_run_tests`, pass `codeOverride` so `solutions/` stays untouched.
- Never hardcode machine-specific personal paths inside committed source or configuration files. Active workspace paths resolve dynamically via `--vault <dir>`, `CODERREC_VAULT`, or `~/.coderrec/settings.json`.
