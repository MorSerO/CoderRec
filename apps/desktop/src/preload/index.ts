import { contextBridge, ipcRenderer } from 'electron';
import type {
  AlgorithmTemplate,
  ContestSheet,
  ProblemDetail,
  ProblemFilter,
  TestCase,
  UpsertContestInput,
  UpsertProblemInput,
  UpsertTemplateInput,
  VaultConfig,
} from '@coderrec/core';

const coderrecApi = {
  // Window Controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:maximize') as Promise<boolean>,
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized') as Promise<boolean>,
  closeWindow: () => ipcRenderer.invoke('window:close'),

  // Vault & System
  getVaultInfo: () => ipcRenderer.invoke('vault:getInfo'),
  selectAndSwitchVault: () => ipcRenderer.invoke('vault:selectAndSwitch'),
  switchVaultPath: (targetPath: string) => ipcRenderer.invoke('vault:switchPath', targetPath),
  openInExplorer: (subPath?: string) => ipcRenderer.invoke('vault:openInExplorer', subPath),
  openExternal: (url: string) => ipcRenderer.invoke('vault:openExternal', url),
  updateConfig: (patch: Partial<VaultConfig>) => ipcRenderer.invoke('config:update', patch),

  // Problems
  listProblems: (filter?: ProblemFilter) => ipcRenderer.invoke('problems:list', filter),
  getProblem: (problemId: string) => ipcRenderer.invoke('problems:get', problemId),
  upsertProblem: (input: UpsertProblemInput, expected?: ProblemDetail) => ipcRenderer.invoke('problems:upsert', input, expected),
  updateEditorial: (problemId: string, editorial: string, mode?: 'replace' | 'append') =>
    ipcRenderer.invoke('problems:updateEditorial', problemId, editorial, mode),
  saveSolution: (problemId: string, filename: string, content: string) =>
    ipcRenderer.invoke('problems:saveSolution', problemId, filename, content),
  deleteSolution: (problemId: string, filename: string) =>
    ipcRenderer.invoke('problems:deleteSolution', problemId, filename),
  saveTestCases: (problemId: string, cases: TestCase[]) =>
    ipcRenderer.invoke('problems:saveTestCases', problemId, cases),
  moveProblem: (problemId: string, targetCategory: string) =>
    ipcRenderer.invoke('problems:move', problemId, targetCategory),
  deleteProblem: (problemId: string) => ipcRenderer.invoke('problems:delete', problemId),
  fetchProblemStatement: (problemId: string, urlOverride?: string) =>
    ipcRenderer.invoke('problems:fetchStatement', problemId, urlOverride),
  recordReview: (problemId: string, rating: 'hard' | 'good' | 'easy') =>
    ipcRenderer.invoke('problems:recordReview', problemId, rating),
  runTests: (problemId: string, options?: { filename?: string; codeOverride?: string }) =>
    ipcRenderer.invoke('problems:runTests', problemId, options),

  // Categories
  getCategoryTree: () => ipcRenderer.invoke('categories:tree'),
  initPresetCategories: () => ipcRenderer.invoke('categories:initPresets'),
  createCategory: (categoryPath: string) => ipcRenderer.invoke('categories:create', categoryPath),
  renameCategory: (oldPath: string, newPath: string) =>
    ipcRenderer.invoke('categories:rename', oldPath, newPath),
  deleteCategory: (categoryPath: string, force?: boolean) =>
    ipcRenderer.invoke('categories:delete', categoryPath, force),

  // Templates
  listTemplates: (query?: string, category?: string) =>
    ipcRenderer.invoke('templates:list', query, category),
  getTemplate: (templateId: string) => ipcRenderer.invoke('templates:get', templateId),
  upsertTemplate: (input: UpsertTemplateInput, expected?: AlgorithmTemplate) => ipcRenderer.invoke('templates:upsert', input, expected),
  deleteTemplate: (templateId: string) => ipcRenderer.invoke('templates:delete', templateId),
  exportTemplateBook: (opts?: { templateIds?: string[]; title?: string; teamName?: string }) =>
    ipcRenderer.invoke('templates:exportBook', opts) as Promise<string>,

  // Contests
  listContests: () => ipcRenderer.invoke('contests:list'),
  getContest: (contestId: string) => ipcRenderer.invoke('contests:get', contestId),
  upsertContest: (input: UpsertContestInput, expected?: ContestSheet) => ipcRenderer.invoke('contests:upsert', input, expected),
  deleteContest: (contestId: string) => ipcRenderer.invoke('contests:delete', contestId),

  // Tags, Graph & Stats
  getTagTree: () => ipcRenderer.invoke('tags:tree'),
  getKnowledgeGraph: () => ipcRenderer.invoke('graph:get'),
  getTrainingStats: () => ipcRenderer.invoke('stats:get'),

  // Real-time Events
  onVaultChanged: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('coderrec:vault-changed', listener);
    return () => ipcRenderer.removeListener('coderrec:vault-changed', listener);
  },
  onCompanionImported: (callback: (problem: { id: string; title: string }) => void) => {
    const listener = (_e: unknown, prob: { id: string; title: string }) => callback(prob);
    ipcRenderer.on('coderrec:companion-imported', listener);
    return () => ipcRenderer.removeListener('coderrec:companion-imported', listener);
  },
};

contextBridge.exposeInMainWorld('coderrec', coderrecApi);
export type CoderRecBridge = typeof coderrecApi;
