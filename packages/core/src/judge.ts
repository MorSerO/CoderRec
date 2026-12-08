import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import {
  JudgeCaseResult,
  JudgeRunSummary,
  JudgeVerdict,
  TestCase,
  VaultConfig,
} from './types.js';
import { detectLanguageFromFilename, normalizeJudgeOutput } from './utils.js';

const MAX_OUTPUT_BYTES = 256 * 1024; // 256KB safety cap per test case

interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  runtimeMs: number;
  spawnError?: string;
}

function runProcessWithInput(
  command: string,
  args: string[],
  input: string,
  timeoutMs: number,
  cwd: string
): Promise<ExecResult> {
  return new Promise((resolve) => {
    const start = performance.now();
    let stdoutBuf = '';
    let stderrBuf = '';
    let timedOut = false;
    let settled = false;

    const child = spawn(command, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore kill error
      }
    }, Math.max(200, timeoutMs));

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutBuf.length < MAX_OUTPUT_BYTES) {
        stdoutBuf += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrBuf.length < MAX_OUTPUT_BYTES) {
        stderrBuf += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout: stdoutBuf,
        stderr: stderrBuf || err.message,
        exitCode: -1,
        timedOut: false,
        runtimeMs: Math.round(performance.now() - start),
        spawnError: err.message,
      });
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout: stdoutBuf,
        stderr: stderrBuf,
        exitCode: code,
        timedOut,
        runtimeMs: Math.round(performance.now() - start),
      });
    });

    try {
      if (input) {
        child.stdin.write(input);
      }
      child.stdin.end();
    } catch {
      // ignore broken pipe if process exited immediately
    }
  });
}

export async function runLocalJudge(options: {
  filename: string;
  code: string;
  testCases: TestCase[];
  timeLimitMs?: number;
  config: VaultConfig;
}): Promise<JudgeRunSummary> {
  const { filename, code, testCases, config } = options;
  const timeLimitMs = options.timeLimitMs || 2000;
  const language = detectLanguageFromFilename(filename);

  if (testCases.length === 0) {
    return {
      overallVerdict: 'AC',
      passedCount: 0,
      totalCount: 0,
      maxRuntimeMs: 0,
      results: [],
    };
  }

  const tmpDir = path.join(os.tmpdir(), `coderrec-judge-${crypto.randomUUID()}`);
  await fs.mkdir(tmpDir, { recursive: true });

  try {
    let runCmd = '';
    let runArgs: string[] = [];
    let compilerCommand = '';

    if (language === 'cpp') {
      const srcPath = path.join(tmpDir, 'solution.cpp');
      const exeName = process.platform === 'win32' ? 'solution.exe' : 'solution';
      const exePath = path.join(tmpDir, exeName);
      await fs.writeFile(srcPath, code, 'utf8');

      const compileArgs = [...(config.cppFlags || ['-std=c++20', '-O2', '-Wall']), srcPath, '-o', exePath];
      compilerCommand = `${config.cppCompiler} ${compileArgs.join(' ')}`;

      const compileRes = await runProcessWithInput(
        config.cppCompiler || 'g++',
        compileArgs,
        '',
        15000,
        tmpDir
      );

      if (compileRes.spawnError || compileRes.exitCode !== 0 || compileRes.timedOut) {
        return {
          overallVerdict: 'CE',
          passedCount: 0,
          totalCount: testCases.length,
          maxRuntimeMs: 0,
          compilerCommand,
          compileError:
            compileRes.spawnError ||
            (compileRes.timedOut ? 'Compilation timed out (15s).' : compileRes.stderr || compileRes.stdout),
          results: [],
        };
      }

      runCmd = exePath;
      runArgs = [];
    } else if (language === 'python') {
      const srcPath = path.join(tmpDir, 'solution.py');
      await fs.writeFile(srcPath, code, 'utf8');
      runCmd = config.pythonCommand || (process.platform === 'win32' ? 'python' : 'python3');
      runArgs = [srcPath];
      compilerCommand = `${runCmd} solution.py`;
    } else if (language === 'java') {
      const classMatch = code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      const className = classMatch ? classMatch[1] : 'Main';
      const srcPath = path.join(tmpDir, `${className}.java`);
      await fs.writeFile(srcPath, code, 'utf8');

      const javacCmd = config.javaCompiler || 'javac';
      compilerCommand = `${javacCmd} -encoding UTF-8 ${className}.java`;
      const compileRes = await runProcessWithInput(
        javacCmd,
        ['-encoding', 'UTF-8', srcPath],
        '',
        15000,
        tmpDir
      );

      if (compileRes.spawnError || compileRes.exitCode !== 0 || compileRes.timedOut) {
        return {
          overallVerdict: 'CE',
          passedCount: 0,
          totalCount: testCases.length,
          maxRuntimeMs: 0,
          compilerCommand,
          compileError:
            compileRes.spawnError ||
            (compileRes.timedOut ? 'Java compilation timed out.' : compileRes.stderr || compileRes.stdout),
          results: [],
        };
      }

      runCmd = config.javaRuntime || 'java';
      runArgs = ['-cp', tmpDir, className];
    } else {
      return {
        overallVerdict: 'CE',
        passedCount: 0,
        totalCount: testCases.length,
        maxRuntimeMs: 0,
        compileError: `Unsupported file language for local execution: ${filename}. Supported: C++ (.cpp), Python (.py), Java (.java).`,
        results: [],
      };
    }

    const results: JudgeCaseResult[] = [];
    let passedCount = 0;
    let maxRuntimeMs = 0;
    let overallVerdict: JudgeVerdict = 'AC';

    for (const tc of testCases) {
      const execRes = await runProcessWithInput(runCmd, runArgs, tc.input, timeLimitMs, tmpDir);
      maxRuntimeMs = Math.max(maxRuntimeMs, execRes.runtimeMs);

      let verdict: JudgeVerdict = 'AC';
      if (execRes.timedOut) {
        verdict = 'TLE';
      } else if (execRes.spawnError || execRes.exitCode !== 0) {
        verdict = 'RE';
      } else {
        const expected = normalizeJudgeOutput(tc.expectedOutput);
        const actual = normalizeJudgeOutput(execRes.stdout);
        verdict = expected === actual ? 'AC' : 'WA';
      }

      if (verdict === 'AC') {
        passedCount++;
      } else if (overallVerdict === 'AC') {
        overallVerdict = verdict;
      }

      results.push({
        caseId: tc.id,
        caseName: tc.name,
        verdict,
        runtimeMs: execRes.runtimeMs,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: execRes.stdout,
        stderr: execRes.spawnError || execRes.stderr,
      });
    }

    return {
      overallVerdict,
      passedCount,
      totalCount: testCases.length,
      maxRuntimeMs,
      compilerCommand,
      results,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
