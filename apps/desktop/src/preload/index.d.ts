import type {
  AlgorithmTemplate,
  CategoryNode,
  ContestSheet,
  JudgeRunSummary,
  KnowledgeGraph,
  ProblemDetail,
  ProblemFilter,
  ProblemMeta,
  TagNode,
  TestCase,
  TrainingStats,
  UpsertContestInput,
  UpsertProblemInput,
  UpsertTemplateInput,
  VaultConfig,
} from '@coderrec/core';

export interface VaultInfoResponse {
  vaultPath: string;
  recentVaults: string[];
  config: VaultConfig;
  companionListeningPort: number | null;
  platform?: string;
}

export interface CoderRecDesktopAPI {
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<boolean>;
  isWindowMaximized: () => Promise<boolean>;
  closeWindow: () => Promise<void>;

  getVaultInfo: () => Promise<VaultInfoResponse>;
  selectAndSwitchVault: () => Promise<VaultInfoResponse | null>;
  switchVaultPath: (targetPath: string) => Promise<VaultInfoResponse>;
  openInExplorer: (subPath?: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  updateConfig: (patch: Partial<VaultConfig>) => Promise<VaultConfig>;

  listProblems: (filter?: ProblemFilter) => Promise<ProblemMeta[]>;
  getProblem: (problemId: string) => Promise<ProblemDetail | null>;
  upsertProblem: (input: UpsertProblemInput, expected?: ProblemDetail) => Promise<ProblemDetail>;
  updateEditorial: (
    problemId: string,
    editorial: string,
    mode?: 'replace' | 'append'
  ) => Promise<ProblemDetail>;
  saveSolution: (problemId: string, filename: string, content: string) => Promise<ProblemDetail>;
  deleteSolution: (problemId: string, filename: string) => Promise<ProblemDetail>;
  saveTestCases: (problemId: string, cases: TestCase[]) => Promise<ProblemDetail>;
  moveProblem: (problemId: string, targetCategory: string) => Promise<ProblemDetail>;
  deleteProblem: (problemId: string) => Promise<boolean>;
  fetchProblemStatement: (
    problemId: string,
    urlOverride?: string
  ) => Promise<{ problem: ProblemDetail; fetchedSuccess: boolean }>;
  recordReview: (problemId: string, rating: 'hard' | 'good' | 'easy') => Promise<ProblemDetail>;
  runTests: (
    problemId: string,
    options?: { filename?: string; codeOverride?: string }
  ) => Promise<JudgeRunSummary>;

  getCategoryTree: () => Promise<CategoryNode[]>;
  initPresetCategories: () => Promise<string[]>;
  createCategory: (categoryPath: string) => Promise<string>;
  renameCategory: (oldPath: string, newPath: string) => Promise<string>;
  deleteCategory: (categoryPath: string, force?: boolean) => Promise<boolean>;

  listTemplates: (query?: string, category?: string) => Promise<AlgorithmTemplate[]>;
  getTemplate: (templateId: string) => Promise<AlgorithmTemplate | null>;
  upsertTemplate: (input: UpsertTemplateInput, expected?: AlgorithmTemplate) => Promise<AlgorithmTemplate>;
  deleteTemplate: (templateId: string) => Promise<boolean>;
  exportTemplateBook: (opts?: {
    templateIds?: string[];
    title?: string;
    teamName?: string;
  }) => Promise<string>;

  listContests: () => Promise<ContestSheet[]>;
  getContest: (contestId: string) => Promise<ContestSheet | null>;
  upsertContest: (input: UpsertContestInput, expected?: ContestSheet) => Promise<ContestSheet>;
  deleteContest: (contestId: string) => Promise<boolean>;

  getTagTree: () => Promise<TagNode[]>;
  getKnowledgeGraph: () => Promise<KnowledgeGraph>;
  getTrainingStats: () => Promise<TrainingStats>;

  onVaultChanged: (callback: () => void) => () => void;
  onCompanionImported: (callback: (problem: { id: string; title: string }) => void) => () => void;
}

declare global {
  interface Window {
    coderrec: CoderRecDesktopAPI;
  }
}
