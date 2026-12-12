#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  CoderRecVault,
  resolveVaultPath,
  saveGlobalActiveVault,
} from '@coderrec/core';

function parseCliVaultArg(argv: string[]): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--vault' && argv[i + 1]) {
      return argv[i + 1];
    }
    if (argv[i].startsWith('--vault=')) {
      return argv[i].slice('--vault='.length);
    }
  }
  return undefined;
}

const cliVault = parseCliVaultArg(process.argv.slice(2));

function getActiveVault(): CoderRecVault {
  return new CoderRecVault(resolveVaultPath(cliVault));
}

// Dynamic proxy so switching workspace folder inside CoderRec GUI takes effect immediately without restarting MCP
const vault = new Proxy({} as CoderRecVault, {
  get(_target, prop) {
    const instance = getActiveVault();
    const val = (instance as unknown as Record<string | symbol, unknown>)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});

function jsonText(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorText(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `CoderRec Error: ${message}`,
      },
    ],
  };
}

const server = new McpServer({
  name: 'coderrec',
  version: '1.1.2',
});

// ============================================================================
// 1. Problem & Editorial Management Tools
// ============================================================================

server.tool(
  'coderrec_list_problems',
  'Search and filter algorithm problems in the CoderRec Vault by keyword, category tree path, hierarchical #tag, OJ platform, status, or due review.',
  {
    query: z.string().optional().describe('Fuzzy search keyword across ID, title, statement, editorial, and tags'),
    category: z.string().optional().describe('Category path prefix, e.g. "动态规划" or "动态规划/区间DP"'),
    tag: z.string().optional().describe('Hierarchical tag prefix without #, e.g. "DP/区间DP" or "易错"'),
    oj: z.string().optional().describe('OJ name such as LeetCode, Codeforces, Luogu, AtCoder, NowCoder, QOJ, AcWing'),
    status: z.enum(['All', 'Todo', 'Upsolving', 'AC', 'Review']).optional().describe('Workflow status filter'),
    dueForReviewOnly: z.boolean().optional().describe('If true, return only problems scheduled for review today or marked Review'),
  },
  async (args) => {
    try {
      await vault.ensureInitialized();
      const problems = await vault.listProblems(args);
      return jsonText({
        vaultPath: vault.rootDir,
        count: problems.length,
        problems,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_get_problem',
  'Read complete details of a problem including metadata, Markdown problem statement, editorial, all code solutions, test cases, and bidirectional [[WikiLink]] backlinks.',
  {
    problemId: z.string().describe('Problem ID (e.g. "LG-P1880", "CF-1999E") or exact problem code / title'),
  },
  async ({ problemId }) => {
    try {
      await vault.ensureInitialized();
      const detail = await vault.getProblem(problemId);
      if (!detail) {
        return errorText(`Problem "${problemId}" not found in Vault (${vault.rootDir}).`);
      }
      return jsonText(detail);
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_upsert_problem',
  'Create or update a problem in the CoderRec workspace (metadata, category folder, tags, problem statement, editorial, and sample test cases). RULE: Whenever the user provides a reference solution (正解/std) or asks you to write a reference solution (正解/std), you MUST embed the std code as a Markdown fenced code block inside `editorial` (e.g. under "## 参考代码 (Std)"), NEVER in `solutions`! The Code & Judge Workbench (`solutions`) is strictly reserved for the user to practice writing code and run tests themselves.',
  {
    id: z.string().optional().describe('Optional explicit ID like "CF-1999E" or "LG-P1880". Auto-generated from oj + problemCode if omitted.'),
    problemCode: z.string().optional().describe('OJ problem number, e.g. "P1880", "1999E", "LC-300"'),
    title: z.string().describe('Problem title'),
    oj: z.string().optional().describe('Platform: LeetCode, Codeforces, Luogu, AtCoder, NowCoder, QOJ, AcWing, etc.'),
    source: z.string().optional().describe('Problem set or contest source, e.g. "Weekly Contest 410" or "Dynamic Programming Sheet"'),
    url: z.string().optional().describe('Original problem URL (if statement is omitted on creation, CoderRec automatically fetches the concrete problem statement)'),
    difficulty: z.string().optional().describe('Difficulty rating or level, e.g. "Medium", "1600", "普及+/提高"'),
    category: z.string().optional().describe('Slash-separated category folder path, e.g. "动态规划/区间DP"'),
    tags: z.array(z.string()).optional().describe('Hierarchical tags, e.g. ["DP/区间DP", "套路/破环成链", "易错/不开longlong"]'),
    status: z.enum(['Todo', 'Upsolving', 'AC', 'Review']).optional().describe('Problem solving status'),
    mastery: z.number().min(1).max(5).optional().describe('Mastery rating from 1 (unfamiliar) to 5 (mastered)'),
    timeLimitMs: z.number().optional().describe('Time limit in milliseconds (default 1000)'),
    memoryLimitMb: z.number().optional().describe('Memory limit in MB (default 256)'),
    statement: z.string().optional().describe('Problem statement in Markdown (supports KaTeX $...$ math)'),
    editorial: z.string().optional().describe('Solution editorial & post-mortem notes in Markdown (supports [[WikiLinks]] & #tags). MUST include any reference/std code as a fenced code block (e.g. "## 参考代码 (Std)")!'),
    testCases: z
      .array(
        z.object({
          id: z.string().optional(),
          name: z.string().optional(),
          input: z.string(),
          expectedOutput: z.string(),
        })
      )
      .optional()
      .describe('Sample input/output test cases for local C++/Python/Java execution'),
    solutions: z
      .array(
        z.object({
          filename: z.string().describe('Scratchpad filename like "main.cpp" or "main.py"'),
          content: z.string().describe('User scratchpad code ONLY (do NOT store reference/std code here)'),
        })
      )
      .optional()
      .describe('User practice workbench scratchpad ONLY. Omit this field when archiving problems or writing std solutions — put std reference code inside `editorial` instead!'),
  },
  async (args) => {
    try {
      await vault.ensureInitialized();
      const normalizedCases = args.testCases?.map((tc, idx) => ({
        id: tc.id || `case-${idx + 1}`,
        name: tc.name || `样例 #${idx + 1}`,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
      }));
      const saved = await vault.upsertProblem({
        ...args,
        testCases: normalizedCases,
      });
      return jsonText({
        message: `Successfully saved problem ${saved.id} (${saved.title}) in category "${saved.category}".`,
        problem: saved,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_update_editorial',
  'Write, replace, or append to a problem editorial (key insight, complexity analysis, pitfalls, [[Algorithm Template]] wiki-links, and "## 参考代码 (Std)" fenced code block whenever the user provides or asks you to write a reference/std solution).',
  {
    problemId: z.string().describe('Target Problem ID'),
    editorial: z.string().describe('Markdown content to write or append (include std reference code here in a fenced code block, NOT in solutions/)'),
    mode: z.enum(['replace', 'append']).optional().default('replace').describe('Replace entire editorial or append to the end'),
  },
  async ({ problemId, editorial, mode }) => {
    try {
      await vault.ensureInitialized();
      const updated = await vault.updateEditorial(problemId, editorial, mode);
      return jsonText({
        message: `Editorial updated (${mode}) for ${updated.id}.`,
        outboundLinks: updated.outboundLinks,
        tags: updated.tags,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_move_or_delete_problem',
  'Move a problem to a different category folder or delete it from the Vault.',
  {
    problemId: z.string().describe('Target Problem ID'),
    action: z.enum(['move', 'delete']).describe('Whether to move to another category or delete'),
    targetCategory: z.string().optional().describe('Required when action is "move", e.g. "图论/最短路"'),
  },
  async ({ problemId, action, targetCategory }) => {
    try {
      await vault.ensureInitialized();
      if (action === 'move') {
        if (!targetCategory) {
          return errorText('targetCategory is required when action is "move".');
        }
        const moved = await vault.moveProblem(problemId, targetCategory);
        return jsonText({
          message: `Moved ${moved.id} to category "${moved.category}".`,
          folderPath: moved.folderPath,
        });
      }
      const deleted = await vault.deleteProblem(problemId);
      return jsonText({
        deleted,
        problemId,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

// ============================================================================
// 2. Live Coding Scratchpad & Local Judge Verification
// ============================================================================

server.tool(
  'coderrec_save_solution',
  'Update the temporary coding & testing workbench scratchpad ONLY when the user explicitly asks to modify their live practice scratchpad. NEVER use this tool to record or archive reference/std solutions — reference/std code MUST always be embedded inside the problem editorial via `coderrec_update_editorial` or `coderrec_upsert_problem` (`editorial` field).',
  {
    problemId: z.string().describe('Target Problem ID'),
    filename: z.string().describe('Scratchpad filename such as "main.cpp" or "main.py"'),
    content: z.string().describe('User practice scratchpad source code (NOT for archiving std solutions)'),
  },
  async ({ problemId, filename, content }) => {
    try {
      await vault.ensureInitialized();
      const updated = await vault.saveSolution(problemId, filename, content);
      return jsonText({
        message: `Updated workbench scratchpad "${filename}" for ${updated.id}.`,
        solutions: updated.solutions.map((s) => ({ filename: s.filename, language: s.language })),
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_run_tests',
  'Compile and execute code locally (g++ C++20 / Python / Java) against stored sample test cases, returning AC/WA/TLE/RE/CE verdicts, runtime in ms, and output diffs. TIP: When verifying a reference/std solution before embedding it in `editorial`, pass `codeOverride` (with `filename` e.g. "std.cpp" or "std.py" for language detection) so you verify AC in an ephemeral sandbox without touching the user\'s coding workbench!',
  {
    problemId: z.string().describe('Target Problem ID'),
    filename: z.string().optional().describe('Filename used for language detection (e.g. "std.cpp", "std.py", "Main.java") or existing workbench file'),
    codeOverride: z.string().optional().describe('Ephemeral code string (e.g. std code) to compile & test directly without saving to the user workbench'),
  },
  async ({ problemId, filename, codeOverride }) => {
    try {
      await vault.ensureInitialized();
      const summary = await vault.runProblemTests(problemId, { filename, codeOverride });
      return jsonText(summary);
    } catch (err) {
      return errorText(err);
    }
  }
);

// ============================================================================
// 3. Taxonomy & Obsidian Knowledge Graph Tools
// ============================================================================

server.tool(
  'coderrec_manage_categories',
  'Inspect or modify the nested algorithm category folder tree (list tree, create category, rename/move category, delete empty category, or init_presets for standard empty algorithm category folders).',
  {
    action: z.enum(['list', 'create', 'rename', 'delete', 'init_presets']).default('list'),
    categoryPath: z.string().optional().describe('Category path like "动态规划/状压DP" (for create/rename/delete)'),
    newCategoryPath: z.string().optional().describe('New category path when action is "rename"'),
    force: z.boolean().optional().default(false).describe('Force delete non-empty category when action is "delete"'),
  },
  async ({ action, categoryPath, newCategoryPath, force }) => {
    try {
      await vault.ensureInitialized();
      if (action === 'init_presets') {
        const created = await vault.initPresetCategories();
        return jsonText({ createdCount: created.length, tree: await vault.getCategoryTree() });
      }
      if (action === 'create') {
        if (!categoryPath) return errorText('categoryPath is required for create.');
        const created = await vault.createCategory(categoryPath);
        return jsonText({ created, tree: await vault.getCategoryTree() });
      }
      if (action === 'rename') {
        if (!categoryPath || !newCategoryPath) {
          return errorText('Both categoryPath and newCategoryPath are required for rename.');
        }
        const renamed = await vault.renameCategory(categoryPath, newCategoryPath);
        return jsonText({ renamed, tree: await vault.getCategoryTree() });
      }
      if (action === 'delete') {
        if (!categoryPath) return errorText('categoryPath is required for delete.');
        await vault.deleteCategory(categoryPath, force);
        return jsonText({ deleted: categoryPath, tree: await vault.getCategoryTree() });
      }
      return jsonText({ tree: await vault.getCategoryTree() });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_get_knowledge_graph',
  'Retrieve hierarchical #tags tree and the bidirectional [[WikiLink]] knowledge graph connecting problems, algorithm templates, and categories.',
  {},
  async () => {
    try {
      await vault.ensureInitialized();
      const [tags, graph] = await Promise.all([
        vault.getTagTree(),
        vault.getKnowledgeGraph(),
      ]);
      return jsonText({
        tagTree: tags,
        nodeCount: graph.nodes.length,
        edgeCount: graph.edges.length,
        graph,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

// ============================================================================
// 4. Algorithm Code Templates & Practice / Contest Sheets
// ============================================================================

server.tool(
  'coderrec_list_templates',
  'Search or list reusable algorithm code templates with complexity, summary, and code snippets.',
  {
    query: z.string().optional().describe('Keyword search across title, tags, explanation, and code'),
    category: z.string().optional().describe('Category filter, e.g. "数据结构" or "图论"'),
  },
  async ({ query, category }) => {
    try {
      await vault.ensureInitialized();
      const templates = await vault.listTemplates(query, category);
      return jsonText({
        count: templates.length,
        templates,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_upsert_template',
  'Create or update a reusable algorithm code template in Templates/. Can be linked from problem editorials via [[Template ID]].',
  {
    id: z.string().optional().describe('Template identifier used in [[WikiLinks]], e.g. "懒标记线段树"'),
    title: z.string().describe('Human-readable template title'),
    category: z.string().optional().describe('Category folder, e.g. "数据结构", "图论", "数学与数论"'),
    tags: z.array(z.string()).optional().describe('Tags like ["数据结构/线段树", "常用模板"]'),
    complexity: z.string().optional().describe('Time/space complexity, e.g. "O(N log N)"'),
    language: z.enum(['cpp', 'python', 'java']).optional().default('cpp'),
    summary: z.string().optional().describe('One-line usage summary and pitfall reminder'),
    content: z.string().optional().describe('Markdown algorithm notes & math formulas'),
    code: z.string().describe('Clean, reusable template code'),
  },
  async (args) => {
    try {
      await vault.ensureInitialized();
      const saved = await vault.upsertTemplate(args);
      return jsonText({
        message: `Saved template "${saved.title}" (linkable via [[${saved.id}]]).`,
        template: saved,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_manage_contest',
  'List, get, create, or update practice problem lists and contest upsolving sheets.',
  {
    action: z.enum(['list', 'get', 'upsert', 'delete']).default('list'),
    contestId: z.string().optional().describe('Sheet/Contest ID for get/delete/upsert'),
    title: z.string().optional().describe('Sheet/Contest title for upsert'),
    type: z.enum(['Practice', 'Contest', 'LeetCode', 'Codeforces', 'AtCoder', 'Custom']).optional(),
    date: z.string().optional().describe('YYYY-MM-DD date string'),
    durationMinutes: z.number().optional().describe('Duration in minutes (e.g. 90, 120, 300)'),
    problems: z
      .array(
        z.object({
          index: z.string().describe('Problem letter/index like "A", "B", "C"'),
          title: z.string(),
          problemId: z.string().optional().describe('Linked Problem ID in Vault'),
          solvedInContest: z.boolean().default(false),
          upsolved: z.boolean().default(false),
          note: z.string().optional(),
        })
      )
      .optional(),
    reflection: z.string().optional().describe('Post-contest Markdown reflection and strategy notes'),
  },
  async (args) => {
    try {
      await vault.ensureInitialized();
      if (args.action === 'list') {
        return jsonText({ contests: await vault.listContests() });
      }
      if (args.action === 'get') {
        if (!args.contestId) return errorText('contestId is required for action "get".');
        const c = await vault.getContest(args.contestId);
        if (!c) return errorText(`Contest "${args.contestId}" not found.`);
        return jsonText(c);
      }
      if (args.action === 'delete') {
        if (!args.contestId) return errorText('contestId is required for action "delete".');
        return jsonText({ deleted: await vault.deleteContest(args.contestId) });
      }
      if (!args.title && !args.contestId) {
        return errorText('title or contestId is required for action "upsert".');
      }
      const saved = await vault.upsertContest({
        id: args.contestId,
        title: args.title || args.contestId!,
        type: args.type,
        date: args.date,
        durationMinutes: args.durationMinutes,
        problems: args.problems,
        reflection: args.reflection,
      });
      return jsonText({
        message: `Saved contest sheet "${saved.title}".`,
        contest: saved,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

// ============================================================================
// 5. Spaced Repetition Review & Coach Analytics
// ============================================================================

server.tool(
  'coderrec_get_review_and_stats',
  'Fetch comprehensive training statistics: due spaced-repetition reviews, solved counts by category/OJ, weak algorithm tags, recurring pitfall tags (#易错/*), and activity heatmap.',
  {
    switchVaultPath: z
      .string()
      .optional()
      .describe('Optional: switch active Vault path globally if user specifies a new Vault directory'),
  },
  async ({ switchVaultPath }) => {
    try {
      if (switchVaultPath && switchVaultPath.trim()) {
        await saveGlobalActiveVault(switchVaultPath);
        const nextVault = new CoderRecVault(switchVaultPath);
        await nextVault.ensureInitialized();
        return jsonText({
          vaultPath: nextVault.rootDir,
          stats: await nextVault.getTrainingStats(),
        });
      }
      await vault.ensureInitialized();
      return jsonText({
        vaultPath: vault.rootDir,
        stats: await vault.getTrainingStats(),
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

server.tool(
  'coderrec_record_review',
  'Record a spaced-repetition review result ("hard", "good", or "easy") for a problem, automatically updating mastery rating and scheduling the next review date.',
  {
    problemId: z.string().describe('Target Problem ID'),
    rating: z.enum(['hard', 'good', 'easy']).describe('Recall quality: hard (review tomorrow), good (normal interval), easy (longer interval)'),
  },
  async ({ problemId, rating }) => {
    try {
      await vault.ensureInitialized();
      const updated = await vault.recordReview(problemId, rating);
      return jsonText({
        message: `Recorded "${rating}" review for ${updated.id}. Next review: ${updated.nextReviewAt?.slice(0, 10)}.`,
        mastery: updated.mastery,
        reviewCount: updated.reviewCount,
        nextReviewAt: updated.nextReviewAt,
        status: updated.status,
      });
    } catch (err) {
      return errorText(err);
    }
  }
);

// ============================================================================
// MCP Resources & Prompts (Standard MCP Spec for all Clients)
// ============================================================================

server.resource('training-overview', 'coderrec://stats/overview', async (uri) => {
  await vault.ensureInitialized();
  const stats = await vault.getTrainingStats();
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify({ vaultPath: vault.rootDir, stats }, null, 2),
      },
    ],
  };
});

server.resource('category-tree', 'coderrec://categories/tree', async (uri) => {
  await vault.ensureInitialized();
  const tree = await vault.getCategoryTree();
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify(tree, null, 2),
      },
    ],
  };
});

server.prompt(
  'upsolve-problem',
  'Standard workflow prompt to archive, test, and write a structured editorial for an algorithm problem in CoderRec',
  {
    problemInfo: z.string().describe('Problem URL, title, pasted statement, or draft code'),
  },
  ({ problemInfo }) => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `请帮我将以下题目整理并归档进 CoderRec 题库：\n\n${problemInfo}\n\n请先调用 coderrec_manage_categories 与 coderrec_list_templates 查看现有的分类目录树和算法模板库，将题目归入最合适的分类，补全规范 KaTeX 题面、测试样例，以及带 [[双链]]、#易错/* 标签和「## 参考代码 (Std)」代码块的完整题解（注意：正解 std 必须附在题解 editorial 中，用 coderrec_run_tests 的 codeOverride 临时验证样例通过即可，不要写入代码评测工作台 solutions/）。`,
        },
      },
    ],
  })
);

server.prompt(
  'weekly-coach-report',
  'Analyze CoderRec training statistics, due reviews, and recurring pitfalls to create an actionable study plan',
  {},
  () => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `请调用 coderrec_get_review_and_stats 与 coderrec_manage_contest 分析我当前的算法学习与刷题进度，指出我的薄弱专题、高频踩坑标签（#易错/*）、待完成题单与今日待复习题目，并给出接下来一周的针对性练习建议。`,
        },
      },
    ],
  })
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Fatal error starting CoderRec MCP server:', err);
  process.exit(1);
});
