import { UpsertContestInput, UpsertProblemInput, UpsertTemplateInput } from './types.js';

export const DEFAULT_ALGORITHM_CATEGORIES: string[] = [
  '基础算法/二分与三分',
  '基础算法/贪心与构造',
  '基础算法/前缀和与差分',
  '基础算法/双指针与滑动窗口',
  '动态规划/背包DP',
  '动态规划/区间DP',
  '动态规划/树形DP',
  '动态规划/状压DP',
  '动态规划/数位DP',
  '图论/最短路',
  '图论/最小生成树',
  '图论/最近公共祖先LCA',
  '图论/强连通分量与Tarjan',
  '图论/网络流与二分图',
  '数据结构/并查集',
  '数据结构/树状数组',
  '数据结构/线段树',
  '数据结构/单调栈与单调队列',
  '数学与数论/快速幂与逆元',
  '数学与数论/质数筛与分解',
  '数学与数论/组合数学',
  '数学与数论/博弈论',
  '字符串/KMP与字符串哈希',
  '字符串/字典树Trie',
  '字符串/AC自动机',
  '搜索与计算几何/DFS与回溯',
  '搜索与计算几何/BFS与最短步数',
  '搜索与计算几何/计算几何基础',
];

export const STARTER_TEMPLATES: UpsertTemplateInput[] = [
  {
    id: 'Dijkstra堆优化最短路',
    title: 'Dijkstra 堆优化最短路',
    category: '图论',
    tags: ['图论/最短路', '常用模板'],
    complexity: 'O(M log M)',
    language: 'cpp',
    summary: '非负权图单源最短路标准模板，使用小根堆 priority_queue 并通过 d > dist[u] 跳过过期节点。',
    content: `## 适用条件与易错点

- **仅适用于非负权边**：若存在负权边请改用 Bellman-Ford 或 Johnson 全源最短路。
- **数值溢出**：边权累加可能超过 \`int\` 时，\`dist\` 数组应使用 \`long long\`。`,
    code: `using ll = long long;
const ll INF = (1LL << 60);

struct Edge { int to; ll w; };

vector<ll> dijkstra(int n, int src, const vector<vector<Edge>>& adj) {
    vector<ll> dist(n + 1, INF);
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> pq;
    dist[src] = 0;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (d > dist[u]) continue;
        for (const auto& e : adj[u]) {
            if (dist[u] + e.w < dist[e.to]) {
                dist[e.to] = dist[u] + e.w;
                pq.push({dist[e.to], e.to});
            }
        }
    }
    return dist;
}`,
  },
  {
    id: '懒标记线段树',
    title: '懒标记线段树（区间加 + 区间和）',
    category: '数据结构',
    tags: ['数据结构/线段树', '常用模板'],
    complexity: 'O(N + Q log N)',
    language: 'cpp',
    summary: '模块化封装 SegTree，支持区间加法修改与区间求和查询，易扩展为区间最值。',
    content: `## 核心设计

- 封装为 \`struct SegTree\`，避免全局变量污染，方便多组测试数据复用。
- \`push_down\` 在访问子节点前下传懒标记，\`push_up\` 在子节点更新后合并答案。`,
    code: `struct SegTree {
    int n;
    vector<long long> sum, tag;
    SegTree(int n) : n(n), sum(4 * n + 4, 0), tag(4 * n + 4, 0) {}

    void apply(int p, int l, int r, long long v) {
        sum[p] += 1LL * (r - l + 1) * v;
        tag[p] += v;
    }
    void push_down(int p, int l, int r) {
        if (tag[p] != 0) {
            int mid = (l + r) >> 1;
            apply(p << 1, l, mid, tag[p]);
            apply(p << 1 | 1, mid + 1, r, tag[p]);
            tag[p] = 0;
        }
    }
    void update(int p, int l, int r, int ql, int qr, long long v) {
        if (ql <= l && r <= qr) { apply(p, l, r, v); return; }
        push_down(p, l, r);
        int mid = (l + r) >> 1;
        if (ql <= mid) update(p << 1, l, mid, ql, qr, v);
        if (qr > mid) update(p << 1 | 1, mid + 1, r, ql, qr, v);
        sum[p] = sum[p << 1] + sum[p << 1 | 1];
    }
    long long query(int p, int l, int r, int ql, int qr) {
        if (ql <= l && r <= qr) return sum[p];
        push_down(p, l, r);
        int mid = (l + r) >> 1;
        long long res = 0;
        if (ql <= mid) res += query(p << 1, l, mid, ql, qr);
        if (qr > mid) res += query(p << 1 | 1, mid + 1, r, ql, qr);
        return res;
    }
};`,
  },
];

export const STARTER_PROBLEMS: UpsertProblemInput[] = [];
export const STARTER_CONTESTS: UpsertContestInput[] = [];
