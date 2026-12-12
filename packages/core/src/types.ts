export type ProblemStatus = 'Todo' | 'Upsolving' | 'AC' | 'Review';

export type OJPlatform =
  | 'LeetCode'
  | 'Codeforces'
  | 'Luogu'
  | 'AtCoder'
  | 'NowCoder'
  | 'QOJ'
  | 'HDU'
  | 'AcWing'
  | 'Other';

export interface TestCase {
  id: string;
  name: string;
  input: string;
  expectedOutput: string;
}

export interface SolutionFile {
  filename: string;
  language: 'cpp' | 'python' | 'java' | 'other';
  content: string;
  updatedAt: string;
}

export interface BacklinkItem {
  sourceType: 'problem' | 'template' | 'contest';
  sourceId: string;
  sourceTitle: string;
  category?: string;
}

export interface ProblemMeta {
  id: string;
  problemCode: string;
  title: string;
  oj: string;
  source: string;
  url: string;
  difficulty: string;
  category: string;
  tags: string[];
  status: ProblemStatus;
  mastery: number; // 1..5
  timeLimitMs: number;
  memoryLimitMb: number;
  reviewCount: number;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  solvedAt?: string;
  createdAt: string;
  updatedAt: string;
  fileRevision: string;
  folderPath: string;
}

export interface ProblemDetail extends ProblemMeta {
  statement: string;
  editorial: string;
  solutions: SolutionFile[];
  testCases: TestCase[];
  outboundLinks: string[];
  backlinks: BacklinkItem[];
}

export interface UpsertProblemInput {
  id?: string;
  problemCode?: string;
  title: string;
  oj?: string;
  source?: string;
  url?: string;
  difficulty?: string;
  category?: string;
  tags?: string[];
  status?: ProblemStatus;
  mastery?: number;
  timeLimitMs?: number;
  memoryLimitMb?: number;
  statement?: string;
  editorial?: string;
  testCases?: TestCase[];
  solutions?: Array<{
    filename: string;
    content: string;
  }>;
}

export interface ProblemFilter {
  query?: string;
  category?: string; // prefix match on category tree
  tag?: string; // prefix or exact match on hierarchical tag
  oj?: string;
  status?: ProblemStatus | 'All';
  dueForReviewOnly?: boolean;
}

export interface AlgorithmTemplate {
  id: string;
  title: string;
  category: string;
  tags: string[];
  complexity: string;
  language: 'cpp' | 'python' | 'java';
  summary: string;
  content: string;
  code: string;
  createdAt: string;
  updatedAt: string;
  fileRevision: string;
  filePath: string;
  outboundLinks: string[];
  backlinks: BacklinkItem[];
}

export interface UpsertTemplateInput {
  id?: string;
  title: string;
  category?: string;
  tags?: string[];
  complexity?: string;
  language?: 'cpp' | 'python' | 'java';
  summary?: string;
  content?: string;
  code?: string;
}

export interface ContestProblemItem {
  index: string;
  title: string;
  problemId?: string;
  solvedInContest: boolean;
  upsolved: boolean;
  note?: string;
}

export type ContestSheetType =
  | 'Practice'
  | 'Contest'
  | 'LeetCode'
  | 'Codeforces'
  | 'AtCoder'
  | 'Custom';

export interface ContestSheet {
  id: string;
  title: string;
  type: ContestSheetType;
  date: string;
  durationMinutes: number;
  problems: ContestProblemItem[];
  reflection: string;
  createdAt: string;
  updatedAt: string;
  fileRevision: string;
  filePath: string;
}

export interface UpsertContestInput {
  id?: string;
  title: string;
  type?: ContestSheetType;
  date?: string;
  durationMinutes?: number;
  problems?: ContestProblemItem[];
  reflection?: string;
}

export interface CategoryNode {
  name: string;
  path: string;
  problemCount: number;
  acCount: number;
  children: CategoryNode[];
}

export interface TagNode {
  name: string;
  fullTag: string;
  count: number;
  children: TagNode[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'problem' | 'template' | 'category' | 'tag';
  status?: ProblemStatus;
  category?: string;
  refId?: string;
  weight: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: 'wikilink' | 'category' | 'tag';
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type JudgeVerdict = 'AC' | 'WA' | 'TLE' | 'RE' | 'CE';

export interface JudgeCaseResult {
  caseId: string;
  caseName: string;
  verdict: JudgeVerdict;
  runtimeMs: number;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr: string;
}

export interface JudgeRunSummary {
  overallVerdict: JudgeVerdict;
  passedCount: number;
  totalCount: number;
  maxRuntimeMs: number;
  compileError?: string;
  compilerCommand?: string;
  results: JudgeCaseResult[];
}

export interface VaultConfig {
  vaultName: string;
  cppCompiler: string;
  cppFlags: string[];
  pythonCommand: string;
  javaCompiler: string;
  javaRuntime: string;
  competitiveCompanionPort: number;
  defaultCategory: string;
}

export interface CategoryStatItem {
  category: string;
  total: number;
  ac: number;
  upsolving: number;
  todo: number;
  review: number;
  avgMastery: number;
}

export interface TrainingStats {
  totalProblems: number;
  totalTemplates: number;
  totalContests: number;
  statusCounts: Record<ProblemStatus, number>;
  ojCounts: Record<string, number>;
  categoryStats: CategoryStatItem[];
  dueReviewProblems: ProblemMeta[];
  weakTags: Array<{ tag: string; count: number; avgMastery: number }>;
  pitfallTags: Array<{ tag: string; count: number }>;
  activityHeatmap: Record<string, number>; // YYYY-MM-DD -> count
  recentProblems: ProblemMeta[];
}
