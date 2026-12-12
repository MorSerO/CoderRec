import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import chokidar, { FSWatcher } from 'chokidar';
import {
  CoderRecVault,
  getGlobalSettings,
  ProblemFilter,
  resolveVaultPath,
  saveGlobalActiveVault,
  TestCase,
  UpsertContestInput,
  UpsertProblemInput,
  UpsertTemplateInput,
  VaultConfig,
} from '@coderrec/core';

let mainWindow: BrowserWindow | null = null;
let currentVault = new CoderRecVault(resolveVaultPath());
let watcher: FSWatcher | null = null;
let companionServer: http.Server | null = null;
let companionListeningPort: number | null = null;
let suppressWatcherUntil = 0;

function markInternalWrite() {
  suppressWatcherUntil = Date.now() + 450;
}

async function setupWatcher(vaultDir: string) {
  if (watcher) {
    await watcher.close().catch(() => {});
    watcher = null;
  }

  let debounceTimer: NodeJS.Timeout | null = null;
  watcher = chokidar.watch(vaultDir, {
    ignoreInitial: true,
    ignored: [/(^|[/\\])\../],
    awaitWriteFinish: {
      stabilityThreshold: 180,
      pollInterval: 60,
    },
  });

  const notifyRenderer = () => {
    if (Date.now() < suppressWatcherUntil) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('coderrec:vault-changed', { vaultPath: vaultDir });
      }
    }, 220);
  };

  watcher.on('add', notifyRenderer);
  watcher.on('change', notifyRenderer);
  watcher.on('unlink', notifyRenderer);
  watcher.on('addDir', notifyRenderer);
  watcher.on('unlinkDir', notifyRenderer);
}

async function setupCompetitiveCompanionServer(port: number) {
  if (companionServer) {
    await new Promise<void>((resolve) => companionServer!.close(() => resolve()));
    companionServer = null;
    companionListeningPort = null;
  }

  const srv = http.createServer((req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ app: 'CoderRec', status: 'listening' }));
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      if (body.length < 2 * 1024 * 1024) body += chunk.toString('utf8');
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body);
        markInternalWrite();
        const created = await currentVault.importFromCompetitiveCompanion(payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, id: created.id }));

        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
          mainWindow.webContents.send('coderrec:companion-imported', created);
        }
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(err) }));
      }
    });
  });

  srv.on('error', () => {
    companionListeningPort = null;
  });

  await new Promise<void>((resolve) => {
    srv.listen(port, '127.0.0.1', () => {
      companionServer = srv;
      companionListeningPort = port;
      resolve();
    });
    srv.once('error', () => resolve());
  });
}

async function initActiveVault(targetDir?: string) {
  if (targetDir) {
    await saveGlobalActiveVault(targetDir);
    currentVault = new CoderRecVault(targetDir);
  }
  await currentVault.ensureInitialized(false);
  await setupWatcher(currentVault.rootDir);
  const cfg = await currentVault.getConfig();
  await setupCompetitiveCompanionServer(cfg.competitiveCompanionPort || 27121);
}

function registerIpcHandlers() {
  // Window Controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);
  ipcMain.handle('window:close', () => mainWindow?.close());

  // Vault & System Info
  ipcMain.handle('vault:getInfo', async () => {
    const settings = getGlobalSettings();
    const config = await currentVault.getConfig();
    return {
      vaultPath: currentVault.rootDir,
      recentVaults: settings.recentVaults,
      config,
      companionListeningPort,
      platform: process.platform,
    };
  });

  ipcMain.handle('vault:selectAndSwitch', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择或新建 CoderRec 数据工作区文件夹',
      defaultPath: currentVault.rootDir,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const chosen = res.filePaths[0];
    await initActiveVault(chosen);
    return {
      vaultPath: currentVault.rootDir,
      recentVaults: getGlobalSettings().recentVaults,
      config: await currentVault.getConfig(),
      companionListeningPort,
    };
  });

  ipcMain.handle('vault:switchPath', async (_e, targetPath: string) => {
    await initActiveVault(targetPath);
    return {
      vaultPath: currentVault.rootDir,
      recentVaults: getGlobalSettings().recentVaults,
      config: await currentVault.getConfig(),
      companionListeningPort,
    };
  });

  ipcMain.handle('vault:openInExplorer', async (_e, subPath?: string) => {
    const full = subPath
      ? path.join(currentVault.rootDir, ...subPath.split('/'))
      : currentVault.rootDir;
    await shell.openPath(full);
  });

  ipcMain.handle('vault:openExternal', async (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('config:update', async (_e, patch: Partial<VaultConfig>) => {
    markInternalWrite();
    const updated = await currentVault.updateConfig(patch);
    if (patch.competitiveCompanionPort) {
      await setupCompetitiveCompanionServer(patch.competitiveCompanionPort);
    }
    return updated;
  });

  // Problems
  ipcMain.handle('problems:list', (_e, filter?: ProblemFilter) =>
    currentVault.listProblems(filter)
  );
  ipcMain.handle('problems:get', (_e, problemId: string) =>
    currentVault.getProblem(problemId)
  );
  ipcMain.handle('problems:upsert', (_e, input: UpsertProblemInput) => {
    markInternalWrite();
    return currentVault.upsertProblem(input);
  });
  ipcMain.handle(
    'problems:updateEditorial',
    (_e, problemId: string, editorial: string, mode?: 'replace' | 'append') => {
      markInternalWrite();
      return currentVault.updateEditorial(problemId, editorial, mode);
    }
  );
  ipcMain.handle(
    'problems:saveSolution',
    (_e, problemId: string, filename: string, content: string) => {
      markInternalWrite();
      return currentVault.saveSolution(problemId, filename, content);
    }
  );
  ipcMain.handle('problems:deleteSolution', (_e, problemId: string, filename: string) => {
    markInternalWrite();
    return currentVault.deleteSolution(problemId, filename);
  });
  ipcMain.handle('problems:saveTestCases', (_e, problemId: string, cases: TestCase[]) => {
    markInternalWrite();
    return currentVault.saveTestCases(problemId, cases);
  });
  ipcMain.handle('problems:move', (_e, problemId: string, targetCategory: string) => {
    markInternalWrite();
    return currentVault.moveProblem(problemId, targetCategory);
  });
  ipcMain.handle('problems:delete', (_e, problemId: string) => {
    markInternalWrite();
    return currentVault.deleteProblem(problemId);
  });
  ipcMain.handle('problems:fetchStatement', (_e, problemId: string, urlOverride?: string) => {
    markInternalWrite();
    return currentVault.refreshProblemStatementFromUrl(problemId, urlOverride);
  });
  ipcMain.handle(
    'problems:recordReview',
    (_e, problemId: string, rating: 'hard' | 'good' | 'easy') => {
      markInternalWrite();
      return currentVault.recordReview(problemId, rating);
    }
  );
  ipcMain.handle(
    'problems:runTests',
    (_e, problemId: string, options?: { filename?: string; codeOverride?: string }) =>
      currentVault.runProblemTests(problemId, options)
  );

  // Categories
  ipcMain.handle('categories:tree', () => currentVault.getCategoryTree());
  ipcMain.handle('categories:initPresets', () => {
    markInternalWrite();
    return currentVault.initPresetCategories();
  });
  ipcMain.handle('categories:create', (_e, categoryPath: string) => {
    markInternalWrite();
    return currentVault.createCategory(categoryPath);
  });
  ipcMain.handle('categories:rename', (_e, oldPath: string, newPath: string) => {
    markInternalWrite();
    return currentVault.renameCategory(oldPath, newPath);
  });
  ipcMain.handle('categories:delete', (_e, categoryPath: string, force?: boolean) => {
    markInternalWrite();
    return currentVault.deleteCategory(categoryPath, force);
  });

  // Templates & Printable Handbook
  ipcMain.handle('templates:list', (_e, query?: string, category?: string) =>
    currentVault.listTemplates(query, category)
  );
  ipcMain.handle('templates:get', (_e, templateId: string) =>
    currentVault.getTemplate(templateId)
  );
  ipcMain.handle('templates:upsert', (_e, input: UpsertTemplateInput) => {
    markInternalWrite();
    return currentVault.upsertTemplate(input);
  });
  ipcMain.handle('templates:delete', (_e, templateId: string) => {
    markInternalWrite();
    return currentVault.deleteTemplate(templateId);
  });
  ipcMain.handle(
    'templates:exportBook',
    async (_e, opts?: { templateIds?: string[]; title?: string; teamName?: string }) => {
      const html = await currentVault.exportTemplateBookHtml(opts);
      const outPath = path.join(os.tmpdir(), `CoderRec-Templates-${Date.now()}.html`);
      await fs.writeFile(outPath, html, 'utf8');
      await shell.openPath(outPath);
      return outPath;
    }
  );

  // Contests
  ipcMain.handle('contests:list', () => currentVault.listContests());
  ipcMain.handle('contests:get', (_e, contestId: string) =>
    currentVault.getContest(contestId)
  );
  ipcMain.handle('contests:upsert', (_e, input: UpsertContestInput) => {
    markInternalWrite();
    return currentVault.upsertContest(input);
  });
  ipcMain.handle('contests:delete', (_e, contestId: string) => {
    markInternalWrite();
    return currentVault.deleteContest(contestId);
  });

  // Tags, Graph & Training Stats
  ipcMain.handle('tags:tree', () => currentVault.getTagTree());
  ipcMain.handle('graph:get', () => currentVault.getKnowledgeGraph());
  ipcMain.handle('stats:get', () => currentVault.getTrainingStats());
}

function createMainWindow() {
  const isSmokeTest = process.env.CODERREC_SMOKE_TEST === '1';

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    frame: false,
    backgroundColor: '#f5f5f7',
    title: 'CoderRec',
    icon: path.join(__dirname, '../../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
    },
  });

  const rendererErrors: string[] = [];
  mainWindow.webContents.on('console-message', (_event, level, message) => {
    if (level >= 3) {
      rendererErrors.push(message);
    }
  });

  mainWindow.on('ready-to-show', () => {
    if (!isSmokeTest) {
      mainWindow?.show();
    }
  });

  mainWindow.webContents.on('did-finish-load', async () => {
    if (isSmokeTest && mainWindow) {
      await new Promise((r) => setTimeout(r, 1200));
      const titleText = await mainWindow.webContents.executeJavaScript(
        'document.body ? document.body.innerText.slice(0, 300) : ""'
      );
      console.log('[CODERREC_SMOKE_RENDERED]', JSON.stringify({
        excerpt: titleText.replace(/\s+/g, ' ').slice(0, 140),
        errorCount: rendererErrors.length,
        errors: rendererErrors,
      }));
      app.exit(rendererErrors.length > 0 ? 1 : 0);
    }
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  await initActiveVault();
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', async () => {
  if (watcher) await watcher.close().catch(() => {});
  if (companionServer) companionServer.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
