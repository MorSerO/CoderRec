#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const mcpRequire = createRequire(path.join(REPO_ROOT, 'packages', 'mcp', 'package.json'));
const { Client } = mcpRequire('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = mcpRequire('@modelcontextprotocol/sdk/client/stdio.js');
const MCP_DIST = path.join(REPO_ROOT, 'packages', 'mcp', 'dist', 'index.js');

const STD_CPP_CODE = `#include <bits/stdc++.h>
using namespace std;
using ll = long long;
const ll INF = (1LL << 60);
struct Edge { int to; ll w; };

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s;
    if (!(cin >> n >> m >> s)) return 0;
    vector<vector<Edge>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v; ll w;
        cin >> u >> v >> w;
        adj[u].push_back({v, w});
    }
    vector<ll> dist(n + 1, INF);
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
    dist[s] = 0;
    pq.push({0, s});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto& e : adj[u]) {
            if (dist[u] + e.w < dist[e.to]) {
                dist[e.to] = dist[u] + e.w;
                pq.push({dist[e.to], e.to});
            }
        }
    }
    for (int i = 1; i <= n; ++i) {
        cout << dist[i] << (i == n ? '\\n' : ' ');
    }
    return 0;
}
`;

const STD_PY_CODE = `import sys, heapq

def solve():
    data = list(map(int, sys.stdin.read().split()))
    if not data: return
    n, m, s = data[0], data[1], data[2]
    adj = [[] for _ in range(n + 1)]
    idx = 3
    for _ in range(m):
        u, v, w = data[idx], data[idx+1], data[idx+2]
        idx += 3
        adj[u].append((v, w))
    dist = [10**18] * (n + 1)
    dist[s] = 0
    pq = [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]: continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    print(" ".join(str(dist[i]) for i in range(1, n + 1)))

if __name__ == "__main__":
    solve()
`;

async function verifySync(vault) {
  // Use deterministic mtimes, including a future-dated file masking the others.
  const problem = await vault.upsertProblem({ id: 'sync', title: 'Sync', editorial: 'base' });
  const dir = path.join(vault.rootDir, problem.folderPath);
  const stamp = new Date('2099-01-01T00:00:00Z');
  await fs.utimes(path.join(dir, 'problem.md'), stamp, stamp);
  const before = await vault.getProblem(problem.id);
  assert.equal(before.updatedAt, stamp.toISOString());
  assert.equal(before.fileRevision, (await vault.listProblems())[0].fileRevision);
  await fs.writeFile(path.join(dir, 'editorial.md'), 'external edit');
  const external = await vault.getProblem(problem.id);
  assert.notEqual(external.fileRevision, before.fileRevision);
  assert.equal(external.updatedAt, before.updatedAt);

  const base = { id: problem.id, title: problem.title };
  await assert.rejects(vault.upsertProblem({ ...base, editorial: 'local' }, before), /editorial/);
  const saved = await vault.upsertProblem({ ...base, difficulty: 'hard' }, before);
  assert.equal(saved.editorial, 'external edit');
  assert.equal(saved.difficulty, 'hard');

  const other = path.join(dir, 'solutions', 'extra.py');
  await fs.writeFile(other, '# draft');
  const added = await vault.getProblem(problem.id);
  assert.notEqual(added.fileRevision, saved.fileRevision);
  const solutions = [{ filename: 'extra.py', content: '# changed' }];
  await assert.rejects(vault.upsertProblem({ ...base, solutions }, saved), /extra.py/);
  await fs.unlink(other);
  assert.equal((await vault.getProblem(problem.id)).fileRevision, saved.fileRevision);
  await fs.utimes(path.join(dir, 'cases.json'), stamp, stamp);
  assert.equal((await vault.getProblem(problem.id)).updatedAt, stamp.toISOString());

  const tpl = await vault.upsertTemplate({ id: 'tpl', title: 'Template', content: 'notes' });
  const sheet = await vault.upsertContest({ id: 'sheet', title: 'Sheet', reflection: 'notes' });
  for (const doc of [tpl, sheet]) {
    const file = path.join(vault.rootDir, doc.filePath);
    await fs.appendFile(file, '\nexternal');
    await fs.utimes(file, stamp, stamp);
    const fresh = doc === tpl ? await vault.getTemplate(doc.id) : await vault.getContest(doc.id);
    assert.equal(fresh.updatedAt, stamp.toISOString());
    assert.notEqual(fresh.fileRevision, doc.fileRevision);
  }
  await assert.rejects(vault.upsertTemplate({ id: tpl.id, title: tpl.title, content: 'draft' }, tpl), /content/);
  await assert.rejects(vault.upsertContest({ id: sheet.id, title: sheet.title, reflection: 'draft' }, sheet), /reflection/);
  await vault.deleteProblem(problem.id);
  await assert.rejects(vault.upsertProblem(base, saved), /原文件/);
  console.log('    File revisions, external edits and guarded saves verified.');
}

async function main() {
  const coreMod = await import(
    pathToFileURL(path.join(REPO_ROOT, 'packages', 'core', 'dist', 'index.mjs')).href
  );
  const sampleHtml =
    '<div><h3>Problem Statement</h3><p>Given <var>N</var> integers $a_1, a_2, \\dots, a_N$ where 1 &le; <var>N</var> &le; 10<sup>5</sup>.</p><pre>4\n1 2 3 4</pre></div>';
  const mdConverted = coreMod.ojHtmlToMarkdown(sampleHtml);
  assert.ok(mdConverted.includes('$N$'), 'Expected <var>N</var> to convert to $N$');
  assert.ok(mdConverted.includes('10^5'), 'Expected 10<sup>5</sup> to convert to 10^5');

  const tmpVault = path.join(os.tmpdir(), `coderrec-e2e-${Date.now()}`);
  console.log(`[1/6] Using isolated clean workspace: ${tmpVault}`);

  const transport = new StdioClientTransport({
    command: 'node',
    args: [MCP_DIST, '--vault', tmpVault],
  });

  const client = new Client(
    { name: 'coderrec-verifier', version: '1.1.3' },
    { capabilities: {} }
  );

  try {
    await client.connect(transport);
    console.log('[2/6] Connected to @coderrec/mcp v1.1.3 over Stdio.');

    const { tools } = await client.listTools();
    assert.equal(tools.length, 14, `Expected 14 MCP tools, got ${tools.length}`);

    const listRes = await client.callTool({
      name: 'coderrec_list_problems',
      arguments: {},
    });
    const listPayload = JSON.parse(listRes.content[0].text);
    assert.equal(listPayload.count, 0, 'Expected brand-new workspace to start clean with 0 problems');
    console.log('[3/6] Clean empty workspace initialization verified.');

    await client.callTool({
      name: 'coderrec_upsert_template',
      arguments: {
        id: 'Dijkstra堆优化最短路',
        title: 'Dijkstra 堆优化最短路',
        category: '图论',
        complexity: 'O(M log M)',
        language: 'cpp',
        code: '// Dijkstra template',
      },
    });

    // Upsert problem WITHOUT touching solutions/ workbench; embed std inside editorial!
    const upsertRes = await client.callTool({
      name: 'coderrec_upsert_problem',
      arguments: {
        id: 'LG-P4779',
        problemCode: 'P4779',
        title: '【模板】单源最短路径（标准版）',
        oj: 'Luogu',
        difficulty: '普及+/提高',
        category: '图论/最短路',
        tags: ['图论/Dijkstra', '常用模板'],
        status: 'Upsolving',
        statement: '给定 $n$ 个点，$m$ 条有向边的非负权图，求从 $s$ 出发到每个点的最短路长度。',
        editorial: `## 核心思路\n\n直接调用 [[Dijkstra堆优化最短路]] 模板即可，$O(m \\log m)$ 通过。 #易错/距离开longlong\n\n## 参考代码 (Std)\n\n\`\`\`cpp\n${STD_CPP_CODE.trim()}\n\`\`\``,
        testCases: [
          {
            name: '官方样例',
            input: '4 6 1\n1 2 2\n2 3 2\n2 4 1\n1 3 5\n3 4 3\n1 4 4\n',
            expectedOutput: '0 2 4 3\n',
          },
        ],
      },
    });
    const upsertData = JSON.parse(upsertRes.content[0].text);
    assert.equal(upsertData.problem.id, 'LG-P4779');
    assert.ok(
      upsertData.problem.editorial.includes('## 参考代码 (Std)'),
      'Expected std reference code inside editorial'
    );
    assert.ok(
      !upsertData.problem.solutions[0].content.includes('priority_queue'),
      'Expected user coding workbench solutions/main.cpp to remain a clean blank template!'
    );

    // Verify std code ephemerally via codeOverride without writing to solutions/
    const judgeRes = await client.callTool({
      name: 'coderrec_run_tests',
      arguments: {
        problemId: 'LG-P4779',
        filename: 'std.cpp',
        codeOverride: STD_CPP_CODE,
      },
    });
    const judgeData = JSON.parse(judgeRes.content[0].text);
    console.log(
      `[4/6] Ephemeral C++20 Std Judge (codeOverride): ${judgeData.overallVerdict} (${judgeData.passedCount}/${judgeData.totalCount}, ${judgeData.maxRuntimeMs}ms)`
    );
    assert.equal(judgeData.overallVerdict, 'AC');

    const pyJudgeRes = await client.callTool({
      name: 'coderrec_run_tests',
      arguments: {
        problemId: 'LG-P4779',
        filename: 'std.py',
        codeOverride: STD_PY_CODE,
      },
    });
    const pyJudgeData = JSON.parse(pyJudgeRes.content[0].text);
    console.log(
      `      Ephemeral Python Std Judge (codeOverride): ${pyJudgeData.overallVerdict} (${pyJudgeData.passedCount}/${pyJudgeData.totalCount}, ${pyJudgeData.maxRuntimeMs}ms)`
    );
    assert.equal(pyJudgeData.overallVerdict, 'AC');

    // Confirm workbench solutions/ was STILL untouched after codeOverride tests!
    const reread = await client.callTool({
      name: 'coderrec_get_problem',
      arguments: { problemId: 'LG-P4779' },
    });
    const rereadData = JSON.parse(reread.content[0].text);
    assert.equal(
      rereadData.solutions.length,
      1,
      'Expected workbench to still only contain untouched starter main.cpp'
    );
    assert.ok(
      !rereadData.solutions[0].content.includes('priority_queue'),
      'Expected workbench main.cpp to remain untouched after ephemeral std verification'
    );

    // Verify deleting a problem
    const delRes = await client.callTool({
      name: 'coderrec_move_or_delete_problem',
      arguments: { problemId: 'LG-P4779', action: 'delete' },
    });
    assert.equal(JSON.parse(delRes.content[0].text).deleted, true);
    console.log('[5/6] Clean workbench preservation & problem deletion verified.');

    await verifySync(new coreMod.CoderRecVault(tmpVault));
    console.log('[6/6] All v1.1.3 MCP & Skill rules tests PASSED!');
  } finally {
    await client.close().catch(() => {});
    await fs.rm(tmpVault, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
