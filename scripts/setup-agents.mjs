#!/usr/bin/env node
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SKILLS_SRC = path.join(REPO_ROOT, 'skills');
const MCP_ENTRY = path.join(REPO_ROOT, 'packages', 'mcp', 'dist', 'index.js');

function parseArgs(argv) {
  const opts = { target: 'workspace', vault: undefined };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--target' && argv[i + 1]) {
      opts.target = argv[++i];
    } else if (argv[i] === '--vault' && argv[i + 1]) {
      opts.vault = argv[++i];
    }
  }
  return opts;
}

async function copySkillsTo(destSkillsRoot) {
  await fs.mkdir(destSkillsRoot, { recursive: true });
  const entries = await fs.readdir(SKILLS_SRC, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const src = path.join(SKILLS_SRC, entry.name);
      const dst = path.join(destSkillsRoot, entry.name);
      await fs.rm(dst, { recursive: true, force: true });
      await fs.cp(src, dst, { recursive: true });
    }
  }
}

async function writeActiveVaultSetting(vaultDir) {
  const settingsDir = path.join(os.homedir(), '.coderrec');
  const settingsFile = path.join(settingsDir, 'settings.json');
  const resolved = path.resolve(vaultDir);
  let recent = [resolved];
  try {
    if (fsSync.existsSync(settingsFile)) {
      const prev = JSON.parse(await fs.readFile(settingsFile, 'utf8'));
      if (Array.isArray(prev.recentVaults)) {
        recent = [resolved, ...prev.recentVaults.filter((x) => path.resolve(x) !== resolved)].slice(0, 8);
      }
    }
  } catch {
    // ignore
  }
  await fs.mkdir(settingsDir, { recursive: true });
  await fs.writeFile(
    settingsFile,
    JSON.stringify({ activeVaultPath: resolved, recentVaults: recent }, null, 2),
    'utf8'
  );
  console.log(`[CoderRec] Active workspace set to: ${resolved}`);
}

async function generateProjectMcpConfigs() {
  const stdMcp = {
    mcpServers: {
      coderrec: {
        command: 'node',
        args: [MCP_ENTRY],
      },
    },
  };

  // Claude Code (.mcp.json)
  await fs.writeFile(path.join(REPO_ROOT, '.mcp.json'), JSON.stringify(stdMcp, null, 2), 'utf8');

  // Cursor (.cursor/mcp.json)
  await fs.mkdir(path.join(REPO_ROOT, '.cursor'), { recursive: true });
  await fs.writeFile(path.join(REPO_ROOT, '.cursor', 'mcp.json'), JSON.stringify(stdMcp, null, 2), 'utf8');

  // VS Code (.vscode/mcp.json)
  await fs.mkdir(path.join(REPO_ROOT, '.vscode'), { recursive: true });
  await fs.writeFile(
    path.join(REPO_ROOT, '.vscode', 'mcp.json'),
    JSON.stringify(
      {
        servers: {
          coderrec: {
            type: 'stdio',
            command: 'node',
            args: [MCP_ENTRY],
          },
        },
      },
      null,
      2
    ),
    'utf8'
  );
  console.log('[CoderRec] Generated local project MCP configs: .mcp.json, .cursor/mcp.json, .vscode/mcp.json');
}

async function installGlobalSkillsForClaudeAndCodex() {
  const claudeGlobal = path.join(os.homedir(), '.claude', 'skills');
  const agentsGlobal = path.join(os.homedir(), '.agents', 'skills');
  await copySkillsTo(claudeGlobal);
  await copySkillsTo(agentsGlobal);
  console.log(`[CoderRec] Installed global Agent Skills to:\n  - ${claudeGlobal}\n  - ${agentsGlobal}`);
}

async function installAntigravityPlugin() {
  const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'coderrec');
  await fs.mkdir(path.join(pluginDir, 'assets'), { recursive: true });
  await copySkillsTo(path.join(pluginDir, 'skills'));

  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <rect x="14" y="14" width="100" height="100" rx="24" fill="#0071E3"/>
  <path d="M48 46L32 64L48 82" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M80 46L96 64L80 82" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M69 40L59 88" stroke="#A7D8FF" stroke-width="7" stroke-linecap="round"/>
</svg>`;
  await fs.writeFile(path.join(pluginDir, 'assets', 'logo.svg'), logoSvg, 'utf8');

  const pluginManifest = {
    name: 'coderrec',
    displayName: 'CoderRec',
    version: '1.0.0',
    description: 'XCPC & Lanqiao Cup competitive programming workspace: manage problems, editorials, templates, reviews, and run local C++/Python sample tests.',
    logo: 'assets/logo.svg',
    suggestedPrompts: [
      '查看我今日待复习的算法题目与薄弱专题统计',
      '帮我把刚写的题目与代码归档进 CoderRec 并本地评测样例',
      '列出我当前的 XCPC 算法板子库并检查缺失的高频模板',
    ],
  };
  await fs.writeFile(path.join(pluginDir, 'plugin.json'), JSON.stringify(pluginManifest, null, 2), 'utf8');

  const mcpConfig = {
    mcpServers: {
      coderrec: {
        command: 'node',
        args: [MCP_ENTRY],
      },
    },
  };
  await fs.writeFile(path.join(pluginDir, 'mcp_config.json'), JSON.stringify(mcpConfig, null, 2), 'utf8');
  console.log(`[CoderRec] Installed global plugin bundle to: ${pluginDir}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.vault) {
    await writeActiveVaultSetting(opts.vault);
  }

  // Always sync vendor-neutral repository skill directories (.agents/skills & .claude/skills)
  await copySkillsTo(path.join(REPO_ROOT, '.agents', 'skills'));
  await copySkillsTo(path.join(REPO_ROOT, '.claude', 'skills'));
  console.log('[CoderRec] Synced open Agent Skills to .agents/skills/ and .claude/skills/');

  if (opts.target === 'project') {
    await generateProjectMcpConfigs();
  } else if (opts.target === 'global-skills') {
    await installGlobalSkillsForClaudeAndCodex();
  } else if (opts.target === 'antigravity') {
    await installAntigravityPlugin();
  } else if (opts.target === 'all') {
    await generateProjectMcpConfigs();
    await installGlobalSkillsForClaudeAndCodex();
    await installAntigravityPlugin();
  }

  console.log(`[CoderRec] MCP Server Entry: ${MCP_ENTRY}`);
}

main().catch((err) => {
  console.error('[CoderRec] Setup error:', err);
  process.exit(1);
});
