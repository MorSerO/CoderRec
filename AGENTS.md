# CoderRec — AI Agent Instructions

CoderRec is a cross-platform desktop workspace, MCP server, and Agent Skills suite for competitive programming preparation (XCPC / ICPC / CCPC / Lanqiao Cup / Codeforces / AtCoder / Luogu).

## Repository Architecture

- `packages/core` (`@coderrec/core`): Shared data workspace engine (5-dimensional taxonomy, bidirectional `[[WikiLinks]]`, knowledge graph, spaced repetition, TRD template book HTML exporter, and local C++/Python/Java judge runner).
- `packages/mcp` (`@coderrec/mcp`): Standard Model Context Protocol (MCP) server over Stdio (`dist/index.js`), compatible with any MCP client.
- `apps/desktop` (`@coderrec/desktop`): Apple-style Electron + React + TypeScript + CodeMirror 6 + KaTeX desktop GUI with live file watching and Competitive Companion (`:27121`) browser import.
- `skills/`: Vendor-neutral Agent Skills (`coderrec-manager`, `coderrec-coach`) following the open `SKILL.md` specification.

## Working with the User's Algorithm Workspace

- Whenever managing problems, editorials, solutions, templates, contests, or training reviews, prefer the `coderrec_*` MCP tools (and load `skills/coderrec-manager/SKILL.md` or `skills/coderrec-coach/SKILL.md`).
- Never hardcode machine-specific personal paths inside committed source or configuration files. Active workspace paths resolve dynamically via `--vault <dir>`, `CODERREC_VAULT`, or `~/.coderrec/settings.json`.
