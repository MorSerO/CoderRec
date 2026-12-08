# CoderRec — Universal MCP & Agent Skills Integration Guide

CoderRec ships a **standard Model Context Protocol (MCP) server** (`packages/mcp/dist/index.js`) and **open-standard Agent Skills** (`skills/`), designed to work across **all** major AI coding agents and desktop clients.

---

## 1. Build the MCP Server

From the repository root:

```bash
pnpm install
pnpm build:core
pnpm build:mcp
```

The standalone MCP server entry is generated at:
`<repo-root>/packages/mcp/dist/index.js`

By default, both the **CoderRec Desktop GUI** and the **MCP Server** automatically share the active workspace path stored in `~/.coderrec/settings.json` (defaulting to `~/CoderRec-Vault`). You can also override it via `--vault <path>` or the `CODERREC_VAULT` environment variable.

---

## 2. One-Command Setup (`pnpm setup:agents`)

You can generate or install local integrations automatically:

```bash
# Sync workspace skills (.agents/skills & .claude/skills) + print client configs
pnpm setup:agents

# Generate project-level MCP configs (.mcp.json, .cursor/mcp.json, .vscode/mcp.json)
pnpm setup:agents --target project

# Optional: set custom default workspace directory
pnpm setup:agents --vault "/path/to/your/CoderRec-Vault"
```

---

## 3. Client-Specific Manual Configurations

### Claude Code (Anthropic CLI)

```bash
# Register MCP Server globally in Claude Code
claude mcp add coderrec -- node "/absolute/path/to/CoderRec/packages/mcp/dist/index.js"

# Copy Skills to global Claude Code skills directory (macOS/Linux/Windows)
cp -r skills/* ~/.claude/skills/
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "coderrec": {
      "command": "node",
      "args": ["/absolute/path/to/CoderRec/packages/mcp/dist/index.js"]
    }
  }
}
```

### Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "coderrec": {
      "command": "node",
      "args": ["/absolute/path/to/CoderRec/packages/mcp/dist/index.js"]
    }
  }
}
```

### VS Code / GitHub Copilot (`.vscode/mcp.json`)

```json
{
  "servers": {
    "coderrec": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/CoderRec/packages/mcp/dist/index.js"]
    }
  }
}
```

### OpenAI Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.coderrec]
command = "node"
args = ["/absolute/path/to/CoderRec/packages/mcp/dist/index.js"]
```

Copy `skills/*` to `~/.agents/skills/` (or open the CoderRec repo where `.agents/skills/` is automatically discovered).

### Windsurf / Cline / Roo Code / Gemini CLI / Antigravity

- **Standard `mcp_config.json` clients** (Windsurf, Cline, Gemini CLI, Antigravity):
  ```json
  {
    "mcpServers": {
      "coderrec": {
        "command": "node",
        "args": ["/absolute/path/to/CoderRec/packages/mcp/dist/index.js"]
      }
    }
  }
  ```
- **Plugin bundle installation** (for plugin-capable clients supporting `~/.gemini/config/plugins/`):
  Run `pnpm setup:agents --target antigravity` to install a self-contained `coderrec` plugin bundle containing the MCP config, Skills, and SVG icon.
