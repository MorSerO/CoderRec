import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import matter from 'gray-matter';
import {
  AlgorithmTemplate,
  BacklinkItem,
  CategoryNode,
  CategoryStatItem,
  ContestProblemItem,
  ContestSheet,
  GraphEdge,
  GraphNode,
  JudgeRunSummary,
  KnowledgeGraph,
  ProblemDetail,
  ProblemFilter,
  ProblemMeta,
  ProblemStatus,
  SolutionFile,
  TagNode,
  TestCase,
  TrainingStats,
  UpsertContestInput,
  UpsertProblemInput,
  UpsertTemplateInput,
  VaultConfig,
} from './types.js';
import {
  buildProblemId,
  computeNextReviewDate,
  detectLanguageFromFilename,
  extractInlineTags,
  extractWikiLinks,
  normalizeCategoryPath,
  normalizeTag,
  normalizeTags,
  sanitizeFilenameSegment,
  toPosixRelative,
} from './utils.js';
import { runLocalJudge } from './judge.js';
import { buildPrintableTemplateBookHtml } from './exporter.js';
import { fetchProblemStatementFromUrl } from './fetcher.js';
import {
  DEFAULT_ALGORITHM_CATEGORIES,
  STARTER_CONTESTS,
  STARTER_PROBLEMS,
  STARTER_TEMPLATES,
} from './seeds.js';

// Keep the full mtime precision and file names. A maximum date alone misses
// removals and changes to older files when one timestamp is ahead of the clock.
function fileRevision(files: [string, fsSync.Stats][]): string {
  const stamps = files.map(([name, stat]) => [name, stat.mtimeMs, stat.size]);
  return crypto.createHash('sha256').update(JSON.stringify(stamps)).digest('hex').slice(0, 24);
}

function effectiveUpdatedAt(updatedAt: unknown, mtimeMs: number): string {
  return new Date(Math.max(Date.parse(String(updatedAt ?? '')) || 0, mtimeMs)).toISOString();
}

// Desktop saves carry only edited fields and the snapshot they were edited against.
// Compare actual values, even when two writes share the same filesystem timestamp.
function checkField(key: string, before: unknown, current: unknown, next: unknown) {
  if (JSON.stringify(current) !== JSON.stringify(before) &&
      JSON.stringify(current) !== JSON.stringify(next)) {
    throw new Error(`「${key}」已被外部修改，请同步后处理冲突。`);
  }
}

function guardUpdate<T extends { id: string; title: string }, P extends { title: string }>(
  input: P, existing: T | null, expected?: T
): P {
  if (!expected) return input;
  if (!existing || existing.id !== expected.id) {
    throw new Error('原文件已移除或无法读取，已停止保存。');
  }
  // The upsert API also requires a title when only another field was edited.
  const patch = { ...input, title: input.title === expected.title ? existing.title : input.title };
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'solutions' || value === undefined) continue;
    checkField(key, expected[key as keyof T], existing[key as keyof T], value);
  }
  return patch;
}

const USER_SETTINGS_DIR = path.join(os.homedir(), '.coderrec');
const USER_SETTINGS_FILE = path.join(USER_SETTINGS_DIR, 'settings.json');

export interface GlobalCoderRecSettings {
  activeVaultPath: string;
  recentVaults: string[];
}

export function getGlobalSettings(): GlobalCoderRecSettings {
  try {
    if (fsSync.existsSync(USER_SETTINGS_FILE)) {
      const raw = JSON.parse(fsSync.readFileSync(USER_SETTINGS_FILE, 'utf8'));
      if (raw && typeof raw.activeVaultPath === 'string' && raw.activeVaultPath.trim()) {
        return {
          activeVaultPath: path.resolve(raw.activeVaultPath),
          recentVaults: Array.isArray(raw.recentVaults) ? raw.recentVaults : [path.resolve(raw.activeVaultPath)],
        };
      }
    }
  } catch {
    // ignore malformed settings
  }
  const fallback = path.join(os.homedir(), 'CoderRec-Vault');
  return {
    activeVaultPath: fallback,
    recentVaults: [fallback],
  };
}

export async function saveGlobalActiveVault(vaultPath: string): Promise<GlobalCoderRecSettings> {
  const resolved = path.resolve(vaultPath);
  const current = getGlobalSettings();
  const recent = [resolved, ...current.recentVaults.filter((p) => path.resolve(p) !== resolved)].slice(0, 8);
  const next: GlobalCoderRecSettings = {
    activeVaultPath: resolved,
    recentVaults: recent,
  };
  await fs.mkdir(USER_SETTINGS_DIR, { recursive: true });
  await fs.writeFile(USER_SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

/**
 * Universal Vault Path Resolver:
 * 1. Explicit argument (e.g. CLI --vault <dir> or Desktop switch)
 * 2. CODERREC_VAULT environment variable
 * 3. Persisted activeVaultPath in ~/.coderrec/settings.json
 * 4. ~/CoderRec-Vault default
 */
export function resolveVaultPath(explicitPath?: string): string {
  if (explicitPath && explicitPath.trim()) {
    return path.resolve(explicitPath.trim());
  }
  if (process.env.CODERREC_VAULT && process.env.CODERREC_VAULT.trim()) {
    return path.resolve(process.env.CODERREC_VAULT.trim());
  }
  return getGlobalSettings().activeVaultPath;
}

export const DEFAULT_VAULT_CONFIG: VaultConfig = {
  vaultName: 'CoderRec 算法备战库',
  cppCompiler: 'g++',
  cppFlags: ['-std=c++20', '-O2', '-Wall'],
  pythonCommand: process.platform === 'win32' ? 'python' : 'python3',
  javaCompiler: 'javac',
  javaRuntime: 'java',
  competitiveCompanionPort: 27121,
  defaultCategory: '未分类',
};

export class CoderRecVault {
  public readonly rootDir: string;

  constructor(vaultDir?: string) {
    this.rootDir = resolveVaultPath(vaultDir);
  }

  public get problemsDir(): string {
    return path.join(this.rootDir, 'Problems');
  }

  public get templatesDir(): string {
    return path.join(this.rootDir, 'Templates');
  }

  public get contestsDir(): string {
    return path.join(this.rootDir, 'Contests');
  }

  public get metaDir(): string {
    return path.join(this.rootDir, '.coderrec');
  }

  public get configPath(): string {
    return path.join(this.metaDir, 'config.json');
  }

  /**
   * Ensure Vault directories exist. By default creates a clean, empty workspace
   * without pre-populating test/demo items unless seedDemoData is explicitly true.
   */
  public async ensureInitialized(seedDemoData = false): Promise<void> {
    await fs.mkdir(this.metaDir, { recursive: true });
    await fs.mkdir(this.problemsDir, { recursive: true });
    await fs.mkdir(this.templatesDir, { recursive: true });
    await fs.mkdir(this.contestsDir, { recursive: true });

    let isBrandNew = false;
    try {
      await fs.access(this.configPath);
    } catch {
      isBrandNew = true;
      await fs.writeFile(this.configPath, JSON.stringify(DEFAULT_VAULT_CONFIG, null, 2), 'utf8');
    }

    if (isBrandNew && seedDemoData) {
      const existingProblems = await this.scanProblemFolders();
      if (existingProblems.length === 0) {
        await this.initPresetCategories();
        for (const tpl of STARTER_TEMPLATES) {
          await this.upsertTemplate(tpl);
        }
        for (const prob of STARTER_PROBLEMS) {
          await this.upsertProblem(prob);
        }
        for (const contest of STARTER_CONTESTS) {
          await this.upsertContest(contest);
        }
      }
    }
  }

  /**
   * Explicitly create the recommended empty algorithm category folder skeleton (no test problems).
   */
  public async initPresetCategories(): Promise<string[]> {
    const created: string[] = [];
    for (const cat of DEFAULT_ALGORITHM_CATEGORIES) {
      created.push(await this.createCategory(cat));
    }
    return created;
  }

  /**
   * Clear all problems, templates, and contest sheets in the workspace, leaving a clean slate.
   */
  public async clearAllContent(): Promise<void> {
    await fs.rm(this.problemsDir, { recursive: true, force: true });
    await fs.rm(this.templatesDir, { recursive: true, force: true });
    await fs.rm(this.contestsDir, { recursive: true, force: true });
    await fs.rm(path.join(this.rootDir, 'README.md'), { force: true }).catch(() => {});
    await fs.mkdir(this.problemsDir, { recursive: true });
    await fs.mkdir(this.templatesDir, { recursive: true });
    await fs.mkdir(this.contestsDir, { recursive: true });
  }

  public async getConfig(): Promise<VaultConfig> {
    try {
      const raw = await fs.readFile(this.configPath, 'utf8');
      return { ...DEFAULT_VAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_VAULT_CONFIG };
    }
  }

  public async updateConfig(patch: Partial<VaultConfig>): Promise<VaultConfig> {
    const current = await this.getConfig();
    const updated = { ...current, ...patch };
    await fs.mkdir(this.metaDir, { recursive: true });
    await fs.writeFile(this.configPath, JSON.stringify(updated, null, 2), 'utf8');
    return updated;
  }

  // ============================================================================
  // Problem Scanning & CRUD
  // ============================================================================

  private async scanProblemFolders(): Promise<string[]> {
    const found: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      let entries;
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      const hasProblemMd = entries.some((e) => e.isFile() && e.name === 'problem.md');
      if (hasProblemMd) {
        found.push(dir);
        return;
      }
      for (const entry of entries) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await walk(path.join(dir, entry.name));
        }
      }
    };
    await walk(this.problemsDir);
    return found;
  }

  private async readProblemMetaFromFolder(folderAbsPath: string): Promise<{
    meta: ProblemMeta;
    statement: string;
    editorial: string;
  } | null> {
    const problemMdPath = path.join(folderAbsPath, 'problem.md');
    try {
      const solDir = path.join(folderAbsPath, 'solutions');
      const [rawProblem, editorial, entries] = await Promise.all([
        fs.readFile(problemMdPath, 'utf8'),
        fs.readFile(path.join(folderAbsPath, 'editorial.md'), 'utf8').catch(() => ''),
        fs.readdir(solDir, { withFileTypes: true }).catch(() => []),
      ]);
      const names = [
        'problem.md', 'editorial.md', 'cases.json',
        ...entries.filter((e) => e.isFile()).map((e) => `solutions/${e.name}`).sort(),
      ];
      const stats = await Promise.all(names.map((name) =>
        fs.stat(path.join(folderAbsPath, name)).catch(() => null)
      ));
      const files: [string, fsSync.Stats][] = [];
      stats.forEach((stat, i) => {
        if (stat) files.push([names[i], stat]);
      });
      const maxMtimeMs = Math.max(0, ...files.map(([, stat]) => stat.mtimeMs));
      const parsed = matter(rawProblem);
      const data = parsed.data || {};

      const relFromProblems = toPosixRelative(this.problemsDir, path.dirname(folderAbsPath));
      const inferredCategory = relFromProblems && relFromProblems !== '.' ? relFromProblems : '未分类';
      const category = normalizeCategoryPath(data.category || inferredCategory);

      const inlineTags = [
        ...extractInlineTags(parsed.content),
        ...extractInlineTags(editorial),
      ];
      const mergedTags = normalizeTags([...(Array.isArray(data.tags) ? data.tags : []), ...inlineTags]);

      const folderBase = path.basename(folderAbsPath);
      const id = String(data.id || folderBase).trim();
      const nowIso = new Date().toISOString();

      const meta: ProblemMeta = {
        id,
        problemCode: String(data.problemCode || id),
        title: String(data.title || folderBase),
        oj: String(data.oj || 'Other'),
        source: String(data.source || ''),
        url: String(data.url || ''),
        difficulty: String(data.difficulty || ''),
        category,
        tags: mergedTags,
        status: (['Todo', 'Upsolving', 'AC', 'Review'].includes(data.status)
          ? data.status
          : 'Todo') as ProblemStatus,
        mastery: Math.min(5, Math.max(1, Number(data.mastery) || 2)),
        timeLimitMs: Number(data.timeLimitMs) || 1000,
        memoryLimitMb: Number(data.memoryLimitMb) || 256,
        reviewCount: Number(data.reviewCount) || 0,
        lastReviewedAt: data.lastReviewedAt ? String(data.lastReviewedAt) : undefined,
        nextReviewAt: data.nextReviewAt ? String(data.nextReviewAt) : undefined,
        solvedAt: data.solvedAt ? String(data.solvedAt) : undefined,
        createdAt: data.createdAt ? String(data.createdAt) : nowIso,
        updatedAt: effectiveUpdatedAt(data.updatedAt, maxMtimeMs),
        fileRevision: fileRevision(files),
        folderPath: toPosixRelative(this.rootDir, folderAbsPath),
      };

      return {
        meta,
        statement: parsed.content.trim(),
        editorial: editorial.trim(),
      };
    } catch {
      return null;
    }
  }

  public async listProblems(filter?: ProblemFilter): Promise<ProblemMeta[]> {
    const folders = await this.scanProblemFolders();
    const items: Array<{ meta: ProblemMeta; statement: string; editorial: string }> = [];

    for (const dir of folders) {
      const loaded = await this.readProblemMetaFromFolder(dir);
      if (loaded) items.push(loaded);
    }

    const now = Date.now();
    let filtered = items;

    if (filter) {
      if (filter.status && filter.status !== 'All') {
        filtered = filtered.filter((x) => x.meta.status === filter.status);
      }
      if (filter.oj && filter.oj !== 'All') {
        const ojLower = filter.oj.toLowerCase();
        filtered = filtered.filter((x) => x.meta.oj.toLowerCase() === ojLower);
      }
      if (filter.category) {
        const catPrefix = normalizeCategoryPath(filter.category);
        filtered = filtered.filter(
          (x) => x.meta.category === catPrefix || x.meta.category.startsWith(`${catPrefix}/`)
        );
      }
      if (filter.tag) {
        const tagPrefix = normalizeTag(filter.tag).toLowerCase();
        filtered = filtered.filter((x) =>
          x.meta.tags.some((t) => {
            const tl = t.toLowerCase();
            return tl === tagPrefix || tl.startsWith(`${tagPrefix}/`);
          })
        );
      }
      if (filter.dueForReviewOnly) {
        filtered = filtered.filter((x) => {
          if (x.meta.status === 'Review') return true;
          if (x.meta.nextReviewAt) {
            return new Date(x.meta.nextReviewAt).getTime() <= now;
          }
          return false;
        });
      }
      if (filter.query && filter.query.trim()) {
        const q = filter.query.trim().toLowerCase();
        filtered = filtered.filter(
          (x) =>
            x.meta.id.toLowerCase().includes(q) ||
            x.meta.problemCode.toLowerCase().includes(q) ||
            x.meta.title.toLowerCase().includes(q) ||
            x.meta.source.toLowerCase().includes(q) ||
            x.meta.category.toLowerCase().includes(q) ||
            x.meta.tags.some((t) => t.toLowerCase().includes(q)) ||
            x.statement.toLowerCase().includes(q) ||
            x.editorial.toLowerCase().includes(q)
        );
      }
    }

    return filtered
      .map((x) => x.meta)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  private async findProblemFolderById(problemId: string): Promise<string | null> {
    const target = problemId.trim().toLowerCase();
    const folders = await this.scanProblemFolders();
    for (const dir of folders) {
      const loaded = await this.readProblemMetaFromFolder(dir);
      if (!loaded) continue;
      if (
        loaded.meta.id.toLowerCase() === target ||
        loaded.meta.problemCode.toLowerCase() === target ||
        loaded.meta.title.toLowerCase() === target
      ) {
        return dir;
      }
    }
    return null;
  }

  public async getProblem(problemId: string): Promise<ProblemDetail | null> {
    const folder = await this.findProblemFolderById(problemId);
    if (!folder) return null;

    const loaded = await this.readProblemMetaFromFolder(folder);
    if (!loaded) return null;

    // Read test cases
    let testCases: TestCase[] = [];
    try {
      const rawCases = await fs.readFile(path.join(folder, 'cases.json'), 'utf8');
      const parsedCases = JSON.parse(rawCases);
      if (Array.isArray(parsedCases)) testCases = parsedCases;
    } catch {
      testCases = [];
    }

    // Read solutions
    const solutions: SolutionFile[] = [];
    const solDir = path.join(folder, 'solutions');
    try {
      const entries = await fs.readdir(solDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile()) {
          const full = path.join(solDir, entry.name);
          const [content, stat] = await Promise.all([
            fs.readFile(full, 'utf8'),
            fs.stat(full),
          ]);
          solutions.push({
            filename: entry.name,
            language: detectLanguageFromFilename(entry.name),
            content,
            updatedAt: stat.mtime.toISOString(),
          });
        }
      }
    } catch {
      // no solutions dir yet
    }

    const outboundLinks = Array.from(
      new Set([...extractWikiLinks(loaded.statement), ...extractWikiLinks(loaded.editorial)])
    );
    const backlinks = await this.computeBacklinksForTargets([
      loaded.meta.id,
      loaded.meta.title,
      loaded.meta.problemCode,
    ], loaded.meta.id);

    return {
      ...loaded.meta,
      statement: loaded.statement,
      editorial: loaded.editorial,
      solutions,
      testCases,
      outboundLinks,
      backlinks,
    };
  }

  public async upsertProblem(input: UpsertProblemInput, expected?: ProblemDetail): Promise<ProblemDetail> {
    const id = (input.id && input.id.trim()) || buildProblemId(input.oj, input.problemCode, input.title);
    const existingFolder = await this.findProblemFolderById(id);
    const existing = existingFolder ? await this.getProblem(id) : null;
    input = guardUpdate(input, existing, expected);
    if (expected && existing) {
      for (const { filename, content } of input.solutions ?? []) {
        const before = expected.solutions.find((s) => s.filename === filename);
        const current = existing.solutions.find((s) => s.filename === filename);
        checkField(filename, before?.content, current?.content, content);
      }
    }

    const nowIso = new Date().toISOString();
    const category = normalizeCategoryPath(input.category ?? existing?.category ?? '未分类');
    const title = (input.title || existing?.title || id).trim();
    const folderSlug = sanitizeFilenameSegment(`${id}-${title}`).slice(0, 80);
    // Editing a sibling file must not rewrite or relocate an externally
    // maintained problem.md (which may also have custom frontmatter).
    const onlySiblings = expected && existing && input.title === existing.title &&
      Object.keys(input).every((key) => ['id', 'title', 'testCases', 'editorial', 'solutions'].includes(key));
    const targetFolder = onlySiblings && existingFolder
      ? existingFolder
      : path.join(this.problemsDir, ...category.split('/'), folderSlug);

    // If folder moved (category or title changed), relocate existing directory cleanly
    if (existingFolder && path.resolve(existingFolder) !== path.resolve(targetFolder)) {
      await fs.mkdir(path.dirname(targetFolder), { recursive: true });
      await fs.cp(existingFolder, targetFolder, { recursive: true });
      await fs.rm(existingFolder, { recursive: true, force: true });
    } else {
      await fs.mkdir(targetFolder, { recursive: true });
    }

    const status: ProblemStatus = input.status ?? existing?.status ?? 'Todo';
    const solvedAt =
      status === 'AC'
        ? existing?.solvedAt || nowIso
        : existing?.solvedAt;

    const nextReviewAt =
      existing?.nextReviewAt ||
      (status === 'AC' || status === 'Review'
        ? new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
        : undefined);

    const frontmatterObj: Record<string, unknown> = {
      id,
      problemCode: input.problemCode ?? existing?.problemCode ?? id,
      title,
      oj: input.oj ?? existing?.oj ?? 'Other',
      source: input.source ?? existing?.source ?? '',
      url: input.url ?? existing?.url ?? '',
      difficulty: input.difficulty ?? existing?.difficulty ?? '',
      category,
      tags: normalizeTags(input.tags ?? existing?.tags ?? []),
      status,
      mastery: Math.min(5, Math.max(1, input.mastery ?? existing?.mastery ?? 2)),
      timeLimitMs: input.timeLimitMs ?? existing?.timeLimitMs ?? 1000,
      memoryLimitMb: input.memoryLimitMb ?? existing?.memoryLimitMb ?? 256,
      reviewCount: existing?.reviewCount ?? 0,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    if (existing?.lastReviewedAt) frontmatterObj.lastReviewedAt = existing.lastReviewedAt;
    if (nextReviewAt) frontmatterObj.nextReviewAt = nextReviewAt;
    if (solvedAt) frontmatterObj.solvedAt = solvedAt;

    let statementBody: string;
    if (input.statement !== undefined) {
      statementBody = input.statement;
    } else if (existing) {
      statementBody = existing.statement;
    } else if (input.url && /^https?:\/\//i.test(input.url.trim())) {
      const fetched = await fetchProblemStatementFromUrl(input.url.trim(), {
        source: String(frontmatterObj.source || ''),
        oj: String(frontmatterObj.oj || ''),
        timeLimitMs: Number(frontmatterObj.timeLimitMs) || 1000,
        memoryLimitMb: Number(frontmatterObj.memoryLimitMb) || 256,
        testCases: input.testCases,
      });
      statementBody = fetched.statementMarkdown;
    } else {
      statementBody = `## 题目描述\n\n请在此处填写题面描述（支持 LaTeX 公式如 $O(N \\log N)$）。\n\n## 输入格式\n\n\n## 输出格式\n\n`;
    }

    if (!onlySiblings) {
      const problemMdContent = matter.stringify(`\n${statementBody.trim()}\n`, frontmatterObj);
      await fs.writeFile(path.join(targetFolder, 'problem.md'), problemMdContent, 'utf8');
    }

    const editorialPath = path.join(targetFolder, 'editorial.md');
    if (input.editorial !== undefined || !existing) {
      const editorialBody =
        input.editorial !== undefined
          ? input.editorial
          : `## 核心思路\n\n\n## 复杂度分析\n\n- 时间复杂度：\n- 空间复杂度：\n\n## 踩坑与复盘记录\n\n`;
      await fs.writeFile(editorialPath, `${editorialBody.trim()}\n`, 'utf8');
    }

    if (input.testCases !== undefined || !existing) {
      const cases = (input.testCases ?? existing?.testCases ?? []).map((tc, i) => ({
        id: tc.id || `case-${i + 1}`,
        name: tc.name || `样例 #${i + 1}`,
        input: tc.input ?? '',
        expectedOutput: tc.expectedOutput ?? '',
      }));
      await fs.writeFile(path.join(targetFolder, 'cases.json'), JSON.stringify(cases, null, 2), 'utf8');
    }

    const solDir = path.join(targetFolder, 'solutions');
    await fs.mkdir(solDir, { recursive: true });
    if (input.solutions && input.solutions.length > 0) {
      for (const sol of input.solutions) {
        const safeName = sanitizeFilenameSegment(sol.filename) || 'main.cpp';
        await fs.writeFile(path.join(solDir, safeName), sol.content, 'utf8');
      }
    } else if (!existing) {
      await fs.writeFile(
        path.join(solDir, 'main.cpp'),
        `#include <bits/stdc++.h>\nusing namespace std;\n\nvoid solve() {\n    \n}\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    int t = 1;\n    // cin >> t;\n    while (t--) solve();\n    return 0;\n}\n`,
        'utf8'
      );
    }

    const saved = await this.getProblem(id);
    if (!saved) throw new Error(`Failed to reload problem after upsert: ${id}`);
    return saved;
  }

  public async updateEditorial(
    problemId: string,
    editorial: string,
    mode: 'replace' | 'append' = 'replace'
  ): Promise<ProblemDetail> {
    const existing = await this.getProblem(problemId);
    if (!existing) throw new Error(`Problem not found: ${problemId}`);
    const nextEditorial =
      mode === 'append' ? `${existing.editorial.trim()}\n\n${editorial.trim()}` : editorial;
    return this.upsertProblem({
      id: existing.id,
      title: existing.title,
      editorial: nextEditorial,
    });
  }

  public async saveSolution(
    problemId: string,
    filename: string,
    content: string
  ): Promise<ProblemDetail> {
    const folder = await this.findProblemFolderById(problemId);
    if (!folder) throw new Error(`Problem not found: ${problemId}`);
    const solDir = path.join(folder, 'solutions');
    await fs.mkdir(solDir, { recursive: true });
    const safeName = sanitizeFilenameSegment(filename) || 'main.cpp';
    await fs.writeFile(path.join(solDir, safeName), content, 'utf8');

    // Touch updatedAt on problem.md
    const detail = await this.getProblem(problemId);
    if (!detail) throw new Error(`Problem not found after saving solution: ${problemId}`);
    return this.upsertProblem({ id: detail.id, title: detail.title });
  }

  public async deleteSolution(problemId: string, filename: string): Promise<ProblemDetail> {
    const folder = await this.findProblemFolderById(problemId);
    if (!folder) throw new Error(`Problem not found: ${problemId}`);
    const target = path.join(folder, 'solutions', sanitizeFilenameSegment(filename));
    await fs.rm(target, { force: true });
    const detail = await this.getProblem(problemId);
    if (!detail) throw new Error(`Problem not found: ${problemId}`);
    return detail;
  }

  public async saveTestCases(problemId: string, testCases: TestCase[]): Promise<ProblemDetail> {
    const existing = await this.getProblem(problemId);
    if (!existing) throw new Error(`Problem not found: ${problemId}`);
    return this.upsertProblem({
      id: existing.id,
      title: existing.title,
      testCases,
    });
  }

  public async moveProblem(problemId: string, targetCategory: string): Promise<ProblemDetail> {
    const existing = await this.getProblem(problemId);
    if (!existing) throw new Error(`Problem not found: ${problemId}`);
    return this.upsertProblem({
      id: existing.id,
      title: existing.title,
      category: targetCategory,
    });
  }

  public async deleteProblem(problemId: string): Promise<boolean> {
    const folder = await this.findProblemFolderById(problemId);
    if (!folder) return false;
    await fs.rm(folder, { recursive: true, force: true });
    return true;
  }

  public async recordReview(
    problemId: string,
    rating: 'hard' | 'good' | 'easy'
  ): Promise<ProblemDetail> {
    const folder = await this.findProblemFolderById(problemId);
    if (!folder) throw new Error(`Problem not found: ${problemId}`);
    const problemMdPath = path.join(folder, 'problem.md');
    const raw = await fs.readFile(problemMdPath, 'utf8');
    const parsed = matter(raw);
    const data = parsed.data || {};

    const now = new Date();
    const { nextReviewAt, nextMasteryDelta, nextCount } = computeNextReviewDate(
      rating,
      Number(data.reviewCount) || 0,
      now
    );

    data.reviewCount = nextCount;
    data.lastReviewedAt = now.toISOString();
    data.nextReviewAt = nextReviewAt;
    data.mastery = Math.min(5, Math.max(1, (Number(data.mastery) || 3) + nextMasteryDelta));
    if (rating === 'hard') {
      data.status = 'Review';
    } else if (data.status === 'Review') {
      data.status = 'AC';
    }
    data.updatedAt = now.toISOString();

    await fs.writeFile(problemMdPath, matter.stringify(parsed.content, data), 'utf8');
    const updated = await this.getProblem(problemId);
    if (!updated) throw new Error(`Problem not found: ${problemId}`);
    return updated;
  }

  public async runProblemTests(
    problemId: string,
    options?: { filename?: string; codeOverride?: string }
  ): Promise<JudgeRunSummary> {
    const detail = await this.getProblem(problemId);
    if (!detail) throw new Error(`Problem not found: ${problemId}`);

    const targetFilename =
      options?.filename ||
      detail.solutions.find((s) => s.filename.startsWith('main.'))?.filename ||
      detail.solutions[0]?.filename ||
      'main.cpp';

    const code =
      options?.codeOverride !== undefined
        ? options.codeOverride
        : detail.solutions.find((s) => s.filename === targetFilename)?.content;

    if (code === undefined) {
      throw new Error(`Solution file "${targetFilename}" not found for problem ${problemId}`);
    }

    const config = await this.getConfig();
    return runLocalJudge({
      filename: targetFilename,
      code,
      testCases: detail.testCases,
      timeLimitMs: detail.timeLimitMs || 2000,
      config,
    });
  }

  // ============================================================================
  // Category Tree Management
  // ============================================================================

  private async scanCategoryDirs(): Promise<string[]> {
    const dirs: string[] = [];
    const walk = async (absDir: string): Promise<void> => {
      let entries;
      try {
        entries = await fs.readdir(absDir, { withFileTypes: true });
      } catch {
        return;
      }
      const isProblemBundle = entries.some((e) => e.isFile() && e.name === 'problem.md');
      if (isProblemBundle) return;

      const rel = toPosixRelative(this.problemsDir, absDir);
      if (rel && rel !== '.') {
        dirs.push(rel);
      }
      for (const entry of entries) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await walk(path.join(absDir, entry.name));
        }
      }
    };
    await walk(this.problemsDir);
    return dirs;
  }

  public async getCategoryTree(): Promise<CategoryNode[]> {
    const [folderPaths, problems] = await Promise.all([
      this.scanCategoryDirs(),
      this.listProblems(),
    ]);

    const allPaths = new Set<string>(folderPaths);
    for (const p of problems) {
      allPaths.add(p.category);
    }

    const nodeMap = new Map<string, CategoryNode>();
    const roots: CategoryNode[] = [];

    const ensureNode = (catPath: string): CategoryNode => {
      if (nodeMap.has(catPath)) return nodeMap.get(catPath)!;
      const parts = catPath.split('/');
      const name = parts[parts.length - 1];
      const node: CategoryNode = {
        name,
        path: catPath,
        problemCount: 0,
        acCount: 0,
        children: [],
      };
      nodeMap.set(catPath, node);
      if (parts.length === 1) {
        roots.push(node);
      } else {
        const parentPath = parts.slice(0, -1).join('/');
        const parent = ensureNode(parentPath);
        if (!parent.children.some((c) => c.path === catPath)) {
          parent.children.push(node);
        }
      }
      return node;
    };

    for (const p of Array.from(allPaths).sort()) {
      ensureNode(p);
    }

    // Roll up problem counts along ancestor paths
    for (const prob of problems) {
      const parts = prob.category.split('/');
      for (let i = 1; i <= parts.length; i++) {
        const prefix = parts.slice(0, i).join('/');
        const node = ensureNode(prefix);
        node.problemCount += 1;
        if (prob.status === 'AC') node.acCount += 1;
      }
    }

    const sortNodes = (nodes: CategoryNode[]) => {
      nodes.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
      nodes.forEach((n) => sortNodes(n.children));
    };
    sortNodes(roots);
    return roots;
  }

  public async createCategory(categoryPath: string): Promise<string> {
    const clean = normalizeCategoryPath(categoryPath);
    const abs = path.join(this.problemsDir, ...clean.split('/'));
    await fs.mkdir(abs, { recursive: true });
    return clean;
  }

  public async renameCategory(oldPath: string, newPath: string): Promise<string> {
    const cleanOld = normalizeCategoryPath(oldPath);
    const cleanNew = normalizeCategoryPath(newPath);
    if (cleanOld === cleanNew) return cleanNew;

    const absOld = path.join(this.problemsDir, ...cleanOld.split('/'));
    const absNew = path.join(this.problemsDir, ...cleanNew.split('/'));
    await fs.mkdir(path.dirname(absNew), { recursive: true });
    await fs.cp(absOld, absNew, { recursive: true });
    await fs.rm(absOld, { recursive: true, force: true });

    // Update frontmatter category field for relocated problems
    const problems = await this.listProblems({ category: cleanNew });
    for (const p of problems) {
      const folder = path.join(this.rootDir, ...p.folderPath.split('/'));
      const mdPath = path.join(folder, 'problem.md');
      try {
        const raw = await fs.readFile(mdPath, 'utf8');
        const parsed = matter(raw);
        const relCat = toPosixRelative(this.problemsDir, path.dirname(folder));
        parsed.data.category = normalizeCategoryPath(relCat);
        await fs.writeFile(mdPath, matter.stringify(parsed.content, parsed.data), 'utf8');
      } catch {
        // ignore
      }
    }
    return cleanNew;
  }

  public async deleteCategory(categoryPath: string, force = false): Promise<boolean> {
    const clean = normalizeCategoryPath(categoryPath);
    const problems = await this.listProblems({ category: clean });
    if (problems.length > 0 && !force) {
      throw new Error(
        `分类 "${clean}" 下仍有 ${problems.length} 道题目，请先移动题目或确认强制删除。`
      );
    }
    const abs = path.join(this.problemsDir, ...clean.split('/'));
    await fs.rm(abs, { recursive: true, force: true });
    return true;
  }

  // ============================================================================
  // Algorithm Templates CRUD & Printable Handbook Export
  // ============================================================================

  private async scanTemplateFiles(): Promise<string[]> {
    const files: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      let entries;
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await walk(full);
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
          files.push(full);
        }
      }
    };
    await walk(this.templatesDir);
    return files;
  }

  private parseTemplateMarkdown(absPath: string, raw: string, stat: fsSync.Stats): AlgorithmTemplate {
    const parsed = matter(raw);
    const data = parsed.data || {};
    const baseName = path.basename(absPath, '.md');
    const relDir = toPosixRelative(this.templatesDir, path.dirname(absPath));
    const category = normalizeCategoryPath(
      data.category || (relDir && relDir !== '.' ? relDir : '通用模板')
    );

    // Split explanation & fenced code block inside "## 模板代码" if present
    let explanation = parsed.content.trim();
    let code = '';
    const codeSectionRegex = /##\s*模板代码[\s\S]*?```(?:cpp|c\+\+|python|py|java|[a-z]*)\r?\n([\s\S]*?)```/i;
    const matchSection = explanation.match(codeSectionRegex);
    if (matchSection) {
      code = matchSection[1].trimEnd();
      explanation = explanation.replace(codeSectionRegex, '').trim();
    } else {
      const anyFence = explanation.match(/```(?:cpp|c\+\+|python|py|java|[a-z]*)\r?\n([\s\S]*?)```/i);
      if (anyFence) {
        code = anyFence[1].trimEnd();
      }
    }

    const nowIso = new Date().toISOString();
    return {
      id: String(data.id || baseName),
      title: String(data.title || baseName),
      category,
      tags: normalizeTags([
        ...(Array.isArray(data.tags) ? data.tags : []),
        ...extractInlineTags(explanation),
      ]),
      complexity: String(data.complexity || ''),
      language: (['cpp', 'python', 'java'].includes(data.language) ? data.language : 'cpp') as
        | 'cpp'
        | 'python'
        | 'java',
      summary: String(data.summary || ''),
      content: explanation,
      code,
      createdAt: data.createdAt ? String(data.createdAt) : nowIso,
      updatedAt: effectiveUpdatedAt(data.updatedAt, stat.mtimeMs),
      fileRevision: fileRevision([[baseName, stat]]),
      filePath: toPosixRelative(this.rootDir, absPath),
      outboundLinks: extractWikiLinks(explanation),
      backlinks: [],
    };
  }

  public async listTemplates(query?: string, category?: string): Promise<AlgorithmTemplate[]> {
    const files = await this.scanTemplateFiles();
    const list: AlgorithmTemplate[] = [];
    for (const f of files) {
      try {
        const [raw, stat] = await Promise.all([fs.readFile(f, 'utf8'), fs.stat(f)]);
        list.push(this.parseTemplateMarkdown(f, raw, stat));
      } catch {
        // ignore unreadable file
      }
    }

    let result = list;
    if (category) {
      const cat = normalizeCategoryPath(category);
      result = result.filter((t) => t.category === cat || t.category.startsWith(`${cat}/`));
    }
    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.content.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    return result.sort((a, b) => a.category.localeCompare(b.category, 'zh-CN') || a.title.localeCompare(b.title, 'zh-CN'));
  }

  public async getTemplate(templateId: string): Promise<AlgorithmTemplate | null> {
    const list = await this.listTemplates();
    const target = templateId.trim().toLowerCase();
    const found = list.find(
      (t) => t.id.toLowerCase() === target || t.title.toLowerCase() === target
    );
    if (!found) return null;

    found.backlinks = await this.computeBacklinksForTargets([found.id, found.title], found.id);
    return found;
  }

  public async upsertTemplate(input: UpsertTemplateInput, expected?: AlgorithmTemplate): Promise<AlgorithmTemplate> {
    const id = sanitizeFilenameSegment(input.id || input.title) || `template-${Date.now()}`;
    const existing = await this.getTemplate(id);
    input = guardUpdate(input, existing, expected);
    const nowIso = new Date().toISOString();

    const category = normalizeCategoryPath(input.category ?? existing?.category ?? '通用模板');
    const language = input.language ?? existing?.language ?? 'cpp';
    const title = (input.title || existing?.title || id).trim();

    const targetPath = path.join(this.templatesDir, ...category.split('/'), `${id}.md`);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });

    const frontmatter = {
      id,
      title,
      category,
      tags: normalizeTags(input.tags ?? existing?.tags ?? []),
      complexity: input.complexity ?? existing?.complexity ?? '',
      language,
      summary: input.summary ?? existing?.summary ?? '',
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const explanation = (input.content ?? existing?.content ?? '## 算法说明\n\n').trim();
    const code = (input.code ?? existing?.code ?? '').trimEnd();
    const fullBody = `\n${explanation}\n\n## 模板代码\n\n\`\`\`${language}\n${code}\n\`\`\`\n`;

    await fs.writeFile(targetPath, matter.stringify(fullBody, frontmatter), 'utf8');
    if (existing && path.relative(path.join(this.rootDir, existing.filePath), targetPath) !== '') {
      await fs.rm(path.join(this.rootDir, existing.filePath), { force: true });
    }
    const saved = await this.getTemplate(id);
    if (!saved) throw new Error(`Failed to load saved template: ${id}`);
    return saved;
  }

  public async deleteTemplate(templateId: string): Promise<boolean> {
    const existing = await this.getTemplate(templateId);
    if (!existing) return false;
    await fs.rm(path.join(this.rootDir, ...existing.filePath.split('/')), { force: true });
    return true;
  }

  public async exportTemplateBookHtml(options?: {
    templateIds?: string[];
    title?: string;
    teamName?: string;
  }): Promise<string> {
    let templates = await this.listTemplates();
    if (options?.templateIds && options.templateIds.length > 0) {
      const set = new Set(options.templateIds.map((x) => x.toLowerCase()));
      templates = templates.filter(
        (t) => set.has(t.id.toLowerCase()) || set.has(t.title.toLowerCase())
      );
    }
    return buildPrintableTemplateBookHtml(templates, {
      title: options?.title,
      teamName: options?.teamName,
    });
  }

  // ============================================================================
  // Contest & Upsolving Sheets ("赛事与补题单")
  // ============================================================================

  public async listContests(): Promise<ContestSheet[]> {
    let entries;
    try {
      entries = await fs.readdir(this.contestsDir, { withFileTypes: true });
    } catch {
      return [];
    }

    const sheets: ContestSheet[] = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      const full = path.join(this.contestsDir, entry.name);
      try {
        const [raw, stat] = await Promise.all([fs.readFile(full, 'utf8'), fs.stat(full)]);
        const parsed = matter(raw);
        const data = parsed.data || {};
        const base = path.basename(entry.name, '.md');
        const nowIso = new Date().toISOString();
        sheets.push({
          id: String(data.id || base),
          title: String(data.title || base),
          type: (
            ['Practice', 'Contest', 'LeetCode', 'Codeforces', 'AtCoder', 'Custom'].includes(
              data.type
            )
              ? data.type
              : 'Custom'
          ) as ContestSheet['type'],
          date: String(data.date || nowIso.slice(0, 10)),
          durationMinutes: Number(data.durationMinutes) || 300,
          problems: Array.isArray(data.problems) ? (data.problems as ContestProblemItem[]) : [],
          reflection: parsed.content.trim(),
          createdAt: data.createdAt ? String(data.createdAt) : nowIso,
          updatedAt: effectiveUpdatedAt(data.updatedAt, stat.mtimeMs),
          fileRevision: fileRevision([[base, stat]]),
          filePath: toPosixRelative(this.rootDir, full),
        });
      } catch {
        // skip
      }
    }
    return sheets.sort((a, b) => b.date.localeCompare(a.date));
  }

  public async getContest(contestId: string): Promise<ContestSheet | null> {
    const all = await this.listContests();
    const target = contestId.trim().toLowerCase();
    return (
      all.find((c) => c.id.toLowerCase() === target || c.title.toLowerCase() === target) || null
    );
  }

  public async upsertContest(input: UpsertContestInput, expected?: ContestSheet): Promise<ContestSheet> {
    const id = sanitizeFilenameSegment(input.id || input.title) || `contest-${Date.now()}`;
    const existing = await this.getContest(id);
    input = guardUpdate(input, existing, expected);
    const nowIso = new Date().toISOString();

    const problems = input.problems ?? existing?.problems ?? [];
    const reflection = (input.reflection ?? existing?.reflection ?? '## 赛后复盘总结\n\n').trim();
    const frontmatter = {
      id,
      title: (input.title || existing?.title || id).trim(),
      type: input.type ?? existing?.type ?? 'Practice',
      date: input.date ?? existing?.date ?? nowIso.slice(0, 10),
      durationMinutes: input.durationMinutes ?? existing?.durationMinutes ?? 300,
      problems,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const targetPath = path.join(this.contestsDir, `${id}.md`);
    await fs.mkdir(this.contestsDir, { recursive: true });
    await fs.writeFile(targetPath, matter.stringify(`\n${reflection}\n`, frontmatter), 'utf8');
    if (existing && path.relative(path.join(this.rootDir, existing.filePath), targetPath) !== '') {
      await fs.rm(path.join(this.rootDir, existing.filePath), { force: true });
    }

    const saved = await this.getContest(id);
    if (!saved) throw new Error(`Failed to reload contest: ${id}`);
    return saved;
  }

  public async deleteContest(contestId: string): Promise<boolean> {
    const existing = await this.getContest(contestId);
    if (!existing) return false;
    await fs.rm(path.join(this.rootDir, ...existing.filePath.split('/')), { force: true });
    return true;
  }

  // ============================================================================
  // Tags, Backlinks & Obsidian-style Knowledge Graph
  // ============================================================================

  private async computeBacklinksForTargets(
    targetNames: string[],
    excludeId?: string
  ): Promise<BacklinkItem[]> {
    const lowerTargets = new Set(targetNames.map((t) => t.trim().toLowerCase()).filter(Boolean));
    const backlinks: BacklinkItem[] = [];

    const folders = await this.scanProblemFolders();
    for (const dir of folders) {
      const loaded = await this.readProblemMetaFromFolder(dir);
      if (!loaded || loaded.meta.id === excludeId) continue;
      const links = [
        ...extractWikiLinks(loaded.statement),
        ...extractWikiLinks(loaded.editorial),
      ];
      if (links.some((l) => lowerTargets.has(l.toLowerCase()))) {
        backlinks.push({
          sourceType: 'problem',
          sourceId: loaded.meta.id,
          sourceTitle: `${loaded.meta.id} ${loaded.meta.title}`,
          category: loaded.meta.category,
        });
      }
    }

    const templates = await this.listTemplates();
    for (const tpl of templates) {
      if (tpl.id === excludeId) continue;
      if (tpl.outboundLinks.some((l) => lowerTargets.has(l.toLowerCase()))) {
        backlinks.push({
          sourceType: 'template',
          sourceId: tpl.id,
          sourceTitle: tpl.title,
          category: tpl.category,
        });
      }
    }

    const contests = await this.listContests();
    for (const c of contests) {
      const linkedInTable = c.problems.some(
        (p) => p.problemId && lowerTargets.has(p.problemId.toLowerCase())
      );
      const linkedInText = extractWikiLinks(c.reflection).some((l) =>
        lowerTargets.has(l.toLowerCase())
      );
      if (linkedInTable || linkedInText) {
        backlinks.push({
          sourceType: 'contest',
          sourceId: c.id,
          sourceTitle: c.title,
        });
      }
    }

    return backlinks;
  }

  public async getTagTree(): Promise<TagNode[]> {
    const [problems, templates] = await Promise.all([
      this.listProblems(),
      this.listTemplates(),
    ]);

    const tagCounts = new Map<string, number>();
    const recordTag = (tag: string) => {
      const parts = tag.split('/');
      for (let i = 1; i <= parts.length; i++) {
        const prefix = parts.slice(0, i).join('/');
        tagCounts.set(prefix, (tagCounts.get(prefix) || 0) + 1);
      }
    };

    problems.forEach((p) => p.tags.forEach(recordTag));
    templates.forEach((t) => t.tags.forEach(recordTag));

    const nodeMap = new Map<string, TagNode>();
    const roots: TagNode[] = [];

    for (const fullTag of Array.from(tagCounts.keys()).sort()) {
      const parts = fullTag.split('/');
      const node: TagNode = {
        name: parts[parts.length - 1],
        fullTag,
        count: tagCounts.get(fullTag) || 0,
        children: [],
      };
      nodeMap.set(fullTag, node);
      if (parts.length === 1) {
        roots.push(node);
      } else {
        const parent = nodeMap.get(parts.slice(0, -1).join('/'));
        if (parent) parent.children.push(node);
      }
    }

    return roots.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
  }

  public async getKnowledgeGraph(): Promise<KnowledgeGraph> {
    const folders = await this.scanProblemFolders();
    const templates = await this.listTemplates();

    const nodes = new Map<string, GraphNode>();
    const edges: GraphEdge[] = [];
    const lookupByKey = new Map<string, string>(); // lowercase alias -> graph node id

    // Add Template nodes
    for (const tpl of templates) {
      const nodeId = `tpl:${tpl.id}`;
      nodes.set(nodeId, {
        id: nodeId,
        label: tpl.title,
        type: 'template',
        category: tpl.category,
        refId: tpl.id,
        weight: 3,
      });
      lookupByKey.set(tpl.id.toLowerCase(), nodeId);
      lookupByKey.set(tpl.title.toLowerCase(), nodeId);
    }

    // Add Problem & Category nodes
    const problemRecords: Array<{
      nodeId: string;
      meta: ProblemMeta;
      links: string[];
    }> = [];

    for (const dir of folders) {
      const loaded = await this.readProblemMetaFromFolder(dir);
      if (!loaded) continue;
      const { meta, statement, editorial } = loaded;
      const nodeId = `prob:${meta.id}`;
      nodes.set(nodeId, {
        id: nodeId,
        label: `${meta.id} ${meta.title}`,
        type: 'problem',
        status: meta.status,
        category: meta.category,
        refId: meta.id,
        weight: 2,
      });
      lookupByKey.set(meta.id.toLowerCase(), nodeId);
      lookupByKey.set(meta.title.toLowerCase(), nodeId);
      lookupByKey.set(meta.problemCode.toLowerCase(), nodeId);

      // Connect top-level / leaf category node
      const topCat = meta.category;
      const catNodeId = `cat:${topCat}`;
      if (!nodes.has(catNodeId)) {
        nodes.set(catNodeId, {
          id: catNodeId,
          label: topCat,
          type: 'category',
          refId: topCat,
          weight: 4,
        });
      } else {
        nodes.get(catNodeId)!.weight += 0.5;
      }
      edges.push({ source: nodeId, target: catNodeId, kind: 'category' });

      // Connect primary tags
      for (const tag of meta.tags.slice(0, 4)) {
        const rootTag = tag.split('/')[0];
        const tagId = `tag:${rootTag}`;
        if (!nodes.has(tagId)) {
          nodes.set(tagId, {
            id: tagId,
            label: `#${rootTag}`,
            type: 'tag',
            refId: rootTag,
            weight: 1.5,
          });
        }
        edges.push({ source: nodeId, target: tagId, kind: 'tag' });
      }

      problemRecords.push({
        nodeId,
        meta,
        links: Array.from(new Set([...extractWikiLinks(statement), ...extractWikiLinks(editorial)])),
      });
    }

    // Resolve WikiLink edges
    for (const rec of problemRecords) {
      for (const link of rec.links) {
        const targetNodeId = lookupByKey.get(link.toLowerCase());
        if (targetNodeId && targetNodeId !== rec.nodeId) {
          edges.push({ source: rec.nodeId, target: targetNodeId, kind: 'wikilink' });
          nodes.get(targetNodeId)!.weight += 1;
        }
      }
    }
    for (const tpl of templates) {
      const srcId = `tpl:${tpl.id}`;
      for (const link of tpl.outboundLinks) {
        const targetNodeId = lookupByKey.get(link.toLowerCase());
        if (targetNodeId && targetNodeId !== srcId) {
          edges.push({ source: srcId, target: targetNodeId, kind: 'wikilink' });
        }
      }
    }

    return {
      nodes: Array.from(nodes.values()),
      edges,
    };
  }

  // ============================================================================
  // Training Stats & Coach Analytics
  // ============================================================================

  public async getTrainingStats(): Promise<TrainingStats> {
    const [problems, templates, contests] = await Promise.all([
      this.listProblems(),
      this.listTemplates(),
      this.listContests(),
    ]);

    const statusCounts: Record<ProblemStatus, number> = {
      Todo: 0,
      Upsolving: 0,
      AC: 0,
      Review: 0,
    };
    const ojCounts: Record<string, number> = {};
    const catMap = new Map<string, { list: ProblemMeta[] }>();
    const tagMastery = new Map<string, { sum: number; count: number }>();
    const pitfallCounts = new Map<string, number>();
    const activityHeatmap: Record<string, number> = {};

    const now = Date.now();
    const dueReviewProblems: ProblemMeta[] = [];

    for (const p of problems) {
      statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
      ojCounts[p.oj] = (ojCounts[p.oj] || 0) + 1;

      const rootCat = p.category.split('/')[0];
      if (!catMap.has(rootCat)) catMap.set(rootCat, { list: [] });
      catMap.get(rootCat)!.list.push(p);

      if (p.status === 'Review' || (p.nextReviewAt && new Date(p.nextReviewAt).getTime() <= now)) {
        dueReviewProblems.push(p);
      }

      const dayKey = (p.solvedAt || p.updatedAt || p.createdAt).slice(0, 10);
      if (dayKey) {
        activityHeatmap[dayKey] = (activityHeatmap[dayKey] || 0) + 1;
      }

      for (const tag of p.tags) {
        if (tag.startsWith('易错/') || tag.includes('易错') || tag.includes('坑')) {
          pitfallCounts.set(tag, (pitfallCounts.get(tag) || 0) + 1);
        }
        const entry = tagMastery.get(tag) || { sum: 0, count: 0 };
        entry.sum += p.mastery;
        entry.count += 1;
        tagMastery.set(tag, entry);
      }
    }

    const categoryStats: CategoryStatItem[] = Array.from(catMap.entries())
      .map(([category, { list }]) => {
        const total = list.length;
        const avgMastery =
          total > 0
            ? Number((list.reduce((acc, x) => acc + x.mastery, 0) / total).toFixed(2))
            : 0;
        return {
          category,
          total,
          ac: list.filter((x) => x.status === 'AC').length,
          upsolving: list.filter((x) => x.status === 'Upsolving').length,
          todo: list.filter((x) => x.status === 'Todo').length,
          review: list.filter((x) => x.status === 'Review').length,
          avgMastery,
        };
      })
      .sort((a, b) => b.total - a.total);

    const weakTags = Array.from(tagMastery.entries())
      .map(([tag, { sum, count }]) => ({
        tag,
        count,
        avgMastery: Number((sum / count).toFixed(2)),
      }))
      .filter((x) => x.avgMastery <= 3.2)
      .sort((a, b) => a.avgMastery - b.avgMastery || b.count - a.count)
      .slice(0, 10);

    const pitfallTags = Array.from(pitfallCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalProblems: problems.length,
      totalTemplates: templates.length,
      totalContests: contests.length,
      statusCounts,
      ojCounts,
      categoryStats,
      dueReviewProblems,
      weakTags,
      pitfallTags,
      activityHeatmap,
      recentProblems: problems.slice(0, 8),
    };
  }

  // ============================================================================
  // Competitive Companion Browser Extension Importer & URL Statement Fetcher
  // ============================================================================

  public async refreshProblemStatementFromUrl(
    problemId: string,
    urlOverride?: string
  ): Promise<{ problem: ProblemDetail; fetchedSuccess: boolean }> {
    const existing = await this.getProblem(problemId);
    if (!existing) throw new Error(`Problem not found: ${problemId}`);
    const targetUrl = (urlOverride ?? existing.url).trim();
    if (!targetUrl) {
      throw new Error('请先填写有效的题目原题 URL 链接');
    }

    const fetched = await fetchProblemStatementFromUrl(targetUrl, {
      source: existing.source,
      oj: existing.oj,
      timeLimitMs: existing.timeLimitMs,
      memoryLimitMb: existing.memoryLimitMb,
      testCases: existing.testCases,
    });

    const updated = await this.upsertProblem({
      id: existing.id,
      title: existing.title,
      url: targetUrl,
      statement: fetched.statementMarkdown,
    }, existing);

    return {
      problem: updated,
      fetchedSuccess: fetched.fetchedSuccess,
    };
  }

  public async importFromCompetitiveCompanion(payload: Record<string, unknown>): Promise<ProblemDetail> {
    const rawName = String(payload.name || 'Imported Problem').trim();
    const rawGroup = String(payload.group || '').trim();
    const url = String(payload.url || '').trim();
    const timeLimitMs = Number(payload.timeLimit) || 1000;
    const memoryLimitMb = Number(payload.memoryLimit) || 256;

    let oj = 'Other';
    const lowerGroup = `${rawGroup} ${url}`.toLowerCase();
    if (lowerGroup.includes('leetcode')) oj = 'LeetCode';
    else if (lowerGroup.includes('codeforces')) oj = 'Codeforces';
    else if (lowerGroup.includes('luogu') || lowerGroup.includes('洛谷')) oj = 'Luogu';
    else if (lowerGroup.includes('atcoder')) oj = 'AtCoder';
    else if (lowerGroup.includes('nowcoder') || lowerGroup.includes('牛客')) oj = 'NowCoder';
    else if (lowerGroup.includes('qoj')) oj = 'QOJ';
    else if (lowerGroup.includes('acwing')) oj = 'AcWing';
    else if (lowerGroup.includes('hdu')) oj = 'HDU';

    // Extract clean problem code from URL or title
    let problemCode = '';
    const luoguMatch = url.match(/problem\/([A-Za-z0-9_]+)/);
    const cfMatch = url.match(/(?:contest|problemset\/problem)\/(\d+)\/(?:problem\/)?([A-Za-z0-9]+)/);
    const atcoderMatch = url.match(/tasks\/([A-Za-z0-9_]+)/);
    const lcMatch = url.match(/problems\/([a-z0-9\-]+)/i);
    if (cfMatch) {
      problemCode = `${cfMatch[1]}${cfMatch[2]}`;
    } else if (luoguMatch) {
      problemCode = luoguMatch[1];
    } else if (atcoderMatch) {
      problemCode = atcoderMatch[1].toUpperCase();
    } else if (lcMatch) {
      const leadingNum = rawName.match(/^(\d+)\./);
      problemCode = leadingNum ? leadingNum[1] : lcMatch[1];
    } else {
      problemCode = crypto.randomUUID().slice(0, 6).toUpperCase();
    }

    const rawTests = Array.isArray(payload.tests) ? payload.tests : [];
    const testCases: TestCase[] = rawTests.map((t: Record<string, unknown>, idx: number) => ({
      id: `case-${idx + 1}`,
      name: `样例 #${idx + 1}`,
      input: String(t.input || ''),
      expectedOutput: String(t.output || ''),
    }));

    // Automatically fetch and convert the concrete problem statement from the OJ webpage!
    const fetched = await fetchProblemStatementFromUrl(url, {
      source: rawGroup,
      oj,
      timeLimitMs,
      memoryLimitMb,
      testCases,
    });

    const config = await this.getConfig();
    return this.upsertProblem({
      problemCode,
      title: rawName || fetched.title || problemCode,
      oj,
      source: rawGroup,
      url,
      category: config.defaultCategory || '未分类',
      status: 'Upsolving',
      timeLimitMs,
      memoryLimitMb,
      testCases,
      statement: fetched.statementMarkdown,
    });
  }
}
