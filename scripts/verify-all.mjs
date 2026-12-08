#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const mcpRequire = createRequire(path.join(REPO_ROOT, 'packages', 'mcp', 'package.json'));
const { Client } = mcpRequire('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = mcpRequire('@modelcontextprotocol/sdk/client/stdio.js');
const MCP_DIST = path.join(REPO_ROOT, 'packages', 'mcp', 'dist', 'index.js');

async function main() {
  const tmpVault = path.join(os.tmpdir(), `coderrec-e2e-${Date.now()}`);
  console.log(`[1/5] Using isolated test workspace: ${tmpVault}`);

  const transport = new StdioClientTransport({
    command: 'node',
    args: [MCP_DIST, '--vault', tmpVault],
  });

  const client = new Client(
    { name: 'coderrec-verifier', version: '1.0.0' },
    { capabilities: {} }
  );

  try {
    await client.connect(transport);
    console.log('[2/5] Connected to @coderrec/mcp over Stdio.');

    // Verify all 14 MCP tools are registered
    const { tools } = await client.listTools();
    console.log(`      Discovered ${tools.length} MCP tools.`);
    assert.equal(tools.length, 14, `Expected 14 MCP tools, got ${tools.length}`);

    // Verify starter seeding & listing
    const listRes = await client.callTool({
      name: 'coderrec_list_problems',
      arguments: {},
    });
    const listPayload = JSON.parse(listRes.content[0].text);
    assert.ok(listPayload.count >= 3, 'Expected at least 3 starter problems');
    console.log(`[3/5] Seeded workspace verified (${listPayload.count} starter problems).`);

    // Upsert a new XCPC graph problem + C++20 Dijkstra code and run real local g++ judge!
    const upsertRes = await client.callTool({
      name: 'coderrec_upsert_problem',
      arguments: {
        id: 'LG-P4779',
        problemCode: 'P4779',
        title: '【模板】单源最短路径（标准版）',
        oj: 'Luogu',
        difficulty: '普及+/提高',
        category: '图论/最短路',
        tags: ['图论/Dijkstra', 'XCPC高频板子'],
        status: 'Upsolving',
        statement: '给定 $n$ 个点，$m$ 条有向边的非负权图，求从 $s$ 出发到每个点的最短路长度。',
        editorial: '直接调用 [[Dijkstra堆优化最短路]] 板子即可，$O(m \\log m)$ 通过。 #易错/距离开longlong',
        testCases: [
          {
            name: '洛谷官方样例',
            input: '4 6 1\n1 2 2\n2 3 2\n2 4 1\n1 3 5\n3 4 3\n1 4 4\n',
            expectedOutput: '0 2 4 3\n',
          },
        ],
        solutions: [
          {
            filename: 'main.cpp',
            content: `#include <bits/stdc++.h>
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
`,
          },
        ],
      },
    });
    const upsertData = JSON.parse(upsertRes.content[0].text);
    assert.equal(upsertData.problem.id, 'LG-P4779');

    // Run real local C++20 g++ test via MCP!
    const judgeRes = await client.callTool({
      name: 'coderrec_run_tests',
      arguments: { problemId: 'LG-P4779', filename: 'main.cpp' },
    });
    const judgeData = JSON.parse(judgeRes.content[0].text);
    console.log(
      `[4/5] Local C++20 Judge result for LG-P4779: ${judgeData.overallVerdict} (${judgeData.passedCount}/${judgeData.totalCount}, ${judgeData.maxRuntimeMs}ms)`
    );
    assert.equal(judgeData.overallVerdict, 'AC', `Expected AC, got ${JSON.stringify(judgeData)}`);

    // Also test Python solution on LG-P1880 via MCP!
    const pyJudgeRes = await client.callTool({
      name: 'coderrec_run_tests',
      arguments: { problemId: 'LG-P1880', filename: 'main.py' },
    });
    const pyJudgeData = JSON.parse(pyJudgeRes.content[0].text);
    console.log(
      `      Local Python Judge result for LG-P1880: ${pyJudgeData.overallVerdict} (${pyJudgeData.passedCount}/${pyJudgeData.totalCount}, ${pyJudgeData.maxRuntimeMs}ms)`
    );
    assert.equal(pyJudgeData.overallVerdict, 'AC');

    // Verify bidirectional backlink from LG-P4779 -> [[Dijkstra堆优化最短路]]
    const graphRes = await client.callTool({
      name: 'coderrec_get_knowledge_graph',
      arguments: {},
    });
    const graphData = JSON.parse(graphRes.content[0].text);
    const hasWikiEdge = graphData.graph.edges.some(
      (e) =>
        e.kind === 'wikilink' &&
        e.source === 'prob:LG-P4779' &&
        e.target === 'tpl:Dijkstra堆优化最短路'
    );
    assert.ok(hasWikiEdge, 'Expected wikilink edge from LG-P4779 to Dijkstra template');

    // Verify review scheduling & training stats
    const revRes = await client.callTool({
      name: 'coderrec_record_review',
      arguments: { problemId: 'LG-P4779', rating: 'easy' },
    });
    const revData = JSON.parse(revRes.content[0].text);
    assert.ok(revData.nextReviewAt, 'Expected nextReviewAt timestamp');

    console.log('[5/5] All MCP tools, bidirectional graph links, C++20 & Python judge tests PASSED!');
  } finally {
    await client.close().catch(() => {});
    await fs.rm(tmpVault, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
