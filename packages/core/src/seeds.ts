import { UpsertContestInput, UpsertProblemInput, UpsertTemplateInput } from './types.js';

export const DEFAULT_XCPC_CATEGORIES: string[] = [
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
  '数学与数论/质数筛与莫比乌斯',
  '数学与数论/组合数学',
  '数学与数论/博弈论',
  '字符串/KMP与字符串哈希',
  '字符串/字典树Trie',
  '字符串/AC自动机',
  '搜索与计算几何/DFS与剪枝',
  '搜索与计算几何/BFS与最短步数',
  '搜索与计算几何/凸包与叉积',
];

export const STARTER_TEMPLATES: UpsertTemplateInput[] = [
  {
    id: '区间DP通用模板',
    title: '区间DP通用模板（破环成链）',
    category: '动态规划',
    tags: ['DP/区间DP', '套路/破环成链'],
    complexity: 'O(N^3)',
    language: 'cpp',
    summary: '先枚举区间长度 len，再枚举左端点 l 与分割点 k；环形问题将数组复制一倍开到 2N。',
    content: `## 算法要点

1. **枚举顺序**：必须**先枚举区间长度** \`len\`（从 \`2\` 到 \`n\`），保证转移时子区间 \`[l, k]\` 和 \`[k+1, r]\` 已经计算完毕。
2. **环形处理**：若题目是环形结构（如环形石子合并、能量项链），将原数组复制一份接在末尾（长度 $2n$），最后在所有长度为 $n$ 的区间 $[i, i+n-1]$ 中取最优解。
3. **四边形不等式优化**：若代价函数满足区间包含单调性与四边形不等式，可将复杂度从 $O(n^3)$ 优化至 $O(n^2)$。`,
    code: `// 区间 DP 标准框架 (支持破环成链，数组开 2N)
const int INF = 0x3f3f3f3f;
// a[1..n] 复制为 a[1..2n], 计算前缀和 s[1..2n]
for (int i = 1; i <= n; ++i) a[i + n] = a[i];
for (int i = 1; i <= 2 * n; ++i) {
    s[i] = s[i - 1] + a[i];
    dp[i][i] = 0;
}
for (int len = 2; len <= n; ++len) {
    for (int l = 1; l + len - 1 <= 2 * n; ++l) {
        int r = l + len - 1;
        dp[l][r] = INF;
        int cost = s[r] - s[l - 1];
        for (int k = l; k < r; ++k) {
            dp[l][r] = min(dp[l][r], dp[l][k] + dp[k + 1][r] + cost);
        }
    }
}`,
  },
  {
    id: 'Dijkstra堆优化最短路',
    title: 'Dijkstra 堆优化最短路',
    category: '图论',
    tags: ['图论/最短路', 'XCPC高频板子'],
    complexity: 'O(M log M)',
    language: 'cpp',
    summary: '非负权图单源最短路标准板子，使用小根堆 priority_queue 并通过 d > dist[u] 跳过过期节点。',
    content: `## 适用条件与易错点

- **仅适用于非负权边**：若存在负权边请改用 Bellman-Ford / SPFA 或 Johnson 全源最短路。
- **距离溢出**：边权和可能超过 \`int\` 时，\`dist\` 数组务必使用 \`long long\`，无穷大设为 \`1e18\`。`,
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
    tags: ['数据结构/线段树', 'XCPC高频板子', '蓝桥杯高频'],
    complexity: 'O(N + Q log N)',
    language: 'cpp',
    summary: '模块化封装 SegTree，支持区间加法修改与区间求和查询，易扩展为区间最值或乘加双标记。',
    content: `## 核心设计

- 封装为 \`struct SegTree\`，避免全局变量污染，方便多组测试数据（XCPC 多测无需手动 \`memset\`）。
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
  {
    id: '快速幂与组合数逆元',
    title: '快速幂与阶乘逆元求组合数',
    category: '数学与数论',
    tags: ['数学/组合数学', '数学/快速幂', '蓝桥杯必考'],
    complexity: 'O(N) 预处理 / O(1) 查询',
    language: 'cpp',
    summary: '模质数 P 下线性预处理阶乘与逆元阶乘，O(1) 计算组合数 C(n, k) % MOD。',
    content: `## 费马小定理求逆元

当模数 $P$ 为质数（如 $10^9+7$ 或 $998244353$）时，$a^{-1} \\equiv a^{P-2} \\pmod P$。
预处理 $N!$ 后仅需做一次快速幂求 $(N!)^{-1}$，随后倒推所有阶乘逆元：
$$\\text{invFact}[i-1] = \\text{invFact}[i] \\times i \\bmod P$$`,
    code: `const long long MOD = 1e9 + 7;

long long qpow(long long a, long long b, long long mod = MOD) {
    long long res = 1;
    a %= mod;
    while (b > 0) {
        if (b & 1) res = res * a % mod;
        a = a * a % mod;
        b >>= 1;
    }
    return res;
}

struct Comb {
    vector<long long> fact, inv;
    Comb(int n) : fact(n + 1), inv(n + 1) {
        fact[0] = 1;
        for (int i = 1; i <= n; ++i) fact[i] = fact[i - 1] * i % MOD;
        inv[n] = qpow(fact[n], MOD - 2);
        for (int i = n; i >= 1; --i) inv[i - 1] = inv[i] * i % MOD;
    }
    long long C(int n, int k) const {
        if (k < 0 || k > n) return 0;
        return fact[n] * inv[k] % MOD * inv[n - k] % MOD;
    }
};`,
  },
];

export const STARTER_PROBLEMS: UpsertProblemInput[] = [
  {
    id: 'LG-P1880',
    problemCode: 'P1880',
    title: '[NOI1995] 石子合并',
    oj: 'Luogu',
    source: 'NOI 1995 / 经典区间DP',
    url: 'https://www.luogu.com.cn/problem/P1880',
    difficulty: '普及+/提高',
    category: '动态规划/区间DP',
    tags: ['DP/区间DP', '套路/破环成链', '易错/数组开两倍'],
    status: 'AC',
    mastery: 4,
    timeLimitMs: 1000,
    memoryLimitMb: 125,
    statement: `## 题目描述

在一个圆形操场的四周摆放 $N$ 堆石子，现要将石子有次序地合并成一堆，规定每次只能选相邻的 $2$ 堆合并成新的一堆，并将新的一堆的石子数，记为该次合并的得分。

试设计出一个算法，计算出将 $N$ 堆石子合并成 $1$ 堆的**最小得分**和**最大得分**。

## 输入格式

数据的第 $1$ 行是正整数 $N$，表示有 $N$ 堆石子。
第 $2$ 行有 $N$ 个整数，第 $i$ 个整数 $a_i$ 表示第 $i$ 堆石子的个数。

## 输出格式

输出共 $2$ 行，第 $1$ 行为最小得分，第 $2$ 行为最大得分。

## 数据范围

$1 \\le N \\le 100$，$0 \\le a_i \\le 20$。`,
    editorial: `## 核心思路

经典的环形区间 DP 入门题，直接套用 [[区间DP通用模板]]。

1. **破环成链**：将长度为 $N$ 的环复制一份接在后面变成长度 $2N$ 的链，任意长度为 $N$ 的连续子段 $[i, i+N-1]$ 就对应一种环切开的方式。
2. **状态定义**：
   - $f_{min}[l][r]$：合并区间 $[l, r]$ 的最小得分；
   - $f_{max}[l][r]$：合并区间 $[l, r]$ 的最大得分。
3. **状态转移**：
   $$f_{min}[l][r] = \\min_{l \\le k < r} \\{ f_{min}[l][k] + f_{min}[k+1][r] \\} + \\sum_{i=l}^{r} a_i$$
   最大得分同理。

## 复杂度分析

- 时间复杂度：$O(N^3)$，$2N \\le 200$ 完全可以通过。
- 空间复杂度：$O(N^2)$。

## 踩坑复盘

- #易错/数组开两倍 ：破环成链后下标最大到 $2N$，DP 数组和前缀和数组必须开到 \`205\` 以上！
- 单堆石子 $N=1$ 时得分为 \`0\`，初始化 $f[i][i] = 0$。`,
    testCases: [
      {
        id: 'case-1',
        name: '样例 #1',
        input: '4\n4 5 9 4\n',
        expectedOutput: '43\n54\n',
      },
      {
        id: 'case-2',
        name: '边界 N=1',
        input: '1\n7\n',
        expectedOutput: '0\n0\n',
      },
    ],
    solutions: [
      {
        filename: 'main.cpp',
        content: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    if (!(cin >> n)) return 0;
    vector<int> a(2 * n + 1, 0), s(2 * n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        cin >> a[i];
        a[i + n] = a[i];
    }
    for (int i = 1; i <= 2 * n; ++i) {
        s[i] = s[i - 1] + a[i];
    }

    const int INF = 1e9;
    vector<vector<int>> fmin(2 * n + 1, vector<int>(2 * n + 1, 0));
    vector<vector<int>> fmax(2 * n + 1, vector<int>(2 * n + 1, 0));

    for (int len = 2; len <= n; ++len) {
        for (int l = 1; l + len - 1 <= 2 * n; ++l) {
            int r = l + len - 1;
            fmin[l][r] = INF;
            fmax[l][r] = -INF;
            int cost = s[r] - s[l - 1];
            for (int k = l; k < r; ++k) {
                fmin[l][r] = min(fmin[l][r], fmin[l][k] + fmin[k + 1][r] + cost);
                fmax[l][r] = max(fmax[l][r], fmax[l][k] + fmax[k + 1][r] + cost);
            }
        }
    }

    int ansMin = INF, ansMax = -INF;
    for (int i = 1; i <= n; ++i) {
        ansMin = min(ansMin, fmin[i][i + n - 1]);
        ansMax = max(ansMax, fmax[i][i + n - 1]);
    }
    if (n == 1) ansMin = ansMax = 0;
    cout << ansMin << "\\n" << ansMax << "\\n";
    return 0;
}
`,
      },
      {
        filename: 'main.py',
        content: `import sys

def solve():
    data = sys.stdin.read().split()
    if not data:
        return
    n = int(data[0])
    a = [0] + [int(x) for x in data[1:n + 1]] * 2
    if n == 1:
        print("0\\n0")
        return
    s = [0] * (2 * n + 1)
    for i in range(1, 2 * n + 1):
        s[i] = s[i - 1] + a[i]

    INF = 10**9
    fmin = [[0] * (2 * n + 1) for _ in range(2 * n + 1)]
    fmax = [[0] * (2 * n + 1) for _ in range(2 * n + 1)]

    for length in range(2, n + 1):
        for l in range(1, 2 * n - length + 2):
            r = l + length - 1
            cost = s[r] - s[l - 1]
            mn = INF
            mx = -INF
            for k in range(l, r):
                v1 = fmin[l][k] + fmin[k + 1][r] + cost
                v2 = fmax[l][k] + fmax[k + 1][r] + cost
                if v1 < mn: mn = v1
                if v2 > mx: mx = v2
            fmin[l][r] = mn
            fmax[l][r] = mx

    ans_min = min(fmin[i][i + n - 1] for i in range(1, n + 1))
    ans_max = max(fmax[i][i + n - 1] for i in range(1, n + 1))
    print(f"{ans_min}\\n{ans_max}")

if __name__ == "__main__":
    solve()
`,
      },
    ],
  },
  {
    id: 'CF-1999E',
    problemCode: '1999E',
    title: 'Triple Operations',
    oj: 'Codeforces',
    source: 'Codeforces Round 964 (Div. 4)',
    url: 'https://codeforces.com/problemset/problem/1999/E',
    difficulty: '1300',
    category: '数学与数论/快速幂与逆元',
    tags: ['数学/数位与进制', '基础算法/前缀和', '赛事/Codeforces'],
    status: 'Review',
    mastery: 3,
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    statement: `## 题目描述

黑板上写着区间 $[l, r]$ 内的所有整数（$1 \\le l < r \\le 2 \\times 10^5$）。
每次操作你可以任选黑板上的两个数 $x, y$，将它们擦去并写上 $\\lfloor x / 3 \\rfloor$ 和 $3y$。

求使黑板上所有数都变为 $0$ 所需的**最少操作次数**。

## 输入格式

第一行包含测试组数 $t$（$1 \\le t \\le 10^4$）。
每组数据一行包含两个正整数 $l, r$。

## 输出格式

每组测试数据输出一行一个整数，表示最少操作次数。`,
    editorial: `## 核心思路

贪心策略：必须**先把最小的数 $l$ 变成 $0$**！
为什么？因为在所有数变为 $0$ 之前，每次操作如果我们拿一个已经是 $0$ 的数去当 $y$（即 $3 \\times 0 = 0$），就不会让其他数变大！

1. 设 $f(x)$ 表示将正整数 $x$ 不断除以 $3$ 下取整直到变为 $0$ 所需的步数（即 $x$ 在三进制下的位数）。
2. 第一步：先把最小的 $l$ 经过 $f(l)$ 次除以 $3$ 变成 $0$。在这 $f(l)$ 次操作中，被迫挑选另一个数（比如 $l+1$）乘了 $f(l)$ 次 $3$，导致该数之后需要多花 $f(l)$ 次除以 $3$ 才能归零。
3. 当黑板上有了第一个 $0$ 之后，其余所有数 $i \\in [l+1, r]$ 都可以和这个 $0$ 配对（$0 \\times 3 = 0$），各自仅需 $f(i)$ 步！

因此总操作次数为：
$$\\text{ans} = 2 f(l) + \\sum_{i=l+1}^{r} f(i) = f(l) + \\sum_{i=l}^{r} f(i)$$

预处理 $1 \\sim 2 \\times 10^5$ 的 $f(i)$ 前缀和即可 $O(1)$ 回答每组询问。

## 踩坑记录

- #易错/多测超时 ：$t \\le 10^4$，绝不能每组询问暴力遍历 $[l, r]$，必须在 \`main\` 开头全局预处理前缀和！`,
    testCases: [
      {
        id: 'case-1',
        name: '官方样例',
        input: '4\n1 3\n2 4\n199999 200000\n19 84\n',
        expectedOutput: '5\n6\n36\n263\n',
      },
    ],
    solutions: [
      {
        filename: 'main.cpp',
        content: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 200005;
int f[MAXN], pref[MAXN];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    for (int i = 1; i < MAXN; ++i) {
        f[i] = f[i / 3] + 1;
        pref[i] = pref[i - 1] + f[i];
    }

    int t;
    if (!(cin >> t)) return 0;
    while (t--) {
        int l, r;
        cin >> l >> r;
        cout << (pref[r] - pref[l - 1]) + f[l] << "\\n";
    }
    return 0;
}
`,
      },
    ],
  },
  {
    id: 'LQ-2024A-C',
    problemCode: '2024省赛A-C',
    title: '训练士兵（贪心 + 前缀和）',
    oj: 'Lanqiao',
    source: '第十五届蓝桥杯省赛 C++ A组',
    url: 'https://www.lanqiao.cn/problems/',
    difficulty: '省赛中档',
    category: '基础算法/贪心与构造',
    tags: ['基础算法/贪心', '赛事/蓝桥杯省赛', '易错/不开longlong见祖宗'],
    status: 'Upsolving',
    mastery: 3,
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    statement: `## 题目描述

有 $n$ 名士兵，第 $i$ 名士兵单独训练一次的费用为 $p_i$，且需要完成 $c_i$ 次训练才能达标。
你也可以选择花费固定费用 $S$ 进行一次**组团集训**，使当前所有尚未达标的士兵同时完成 $1$ 次训练。

求使所有 $n$ 名士兵都达标的**最少总金币花费**。

## 输入格式

第一行包含两个正整数 $n, S$（$1 \\le n \\le 10^5, 1 \\le S \\le 10^{10}$）。
接下来 $n$ 行，每行两个正整数 $p_i, c_i$（$1 \\le p_i, c_i \\le 10^6$）。

## 输出格式

输出一行一个整数，表示最少总花费。`,
    editorial: `## 核心思路

按需训练次数 $c_i$ 从小到大排序：
只要当前还未达标的士兵单独训练总单价 $\\sum p_i > S$，那么买一次全员团购集训 $S$ 就比分别单独训练更划算！

一旦随着部分低次数士兵达标退出，剩余未达标士兵的 $\\sum p_i \\le S$，就不再团购，剩余次数全部单独训练即可。

## 踩坑记录

- #易错/不开longlong见祖宗 ：蓝桥杯传统陷阱，$S \\le 10^{10}$ 且总花费可达 $10^{16}$ 量级，全程必须使用 \`long long\`！`,
    testCases: [
      {
        id: 'case-1',
        name: '样例 #1',
        input: '3 6\n5 2\n2 4\n3 2\n',
        expectedOutput: '16\n',
      },
    ],
    solutions: [
      {
        filename: 'main.cpp',
        content: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    long long S;
    if (!(cin >> n >> S)) return 0;

    vector<pair<long long, long long>> a(n); // {c, p}
    long long sumP = 0;
    for (int i = 0; i < n; ++i) {
        long long p, c;
        cin >> p >> c;
        a[i] = {c, p};
        sumP += p;
    }
    sort(a.begin(), a.end());

    long long ans = 0, trained = 0;
    for (int i = 0; i < n; ++i) {
        auto [c, p] = a[i];
        if (c > trained) {
            long long need = c - trained;
            if (sumP >= S) {
                ans += need * S;
                trained = c;
            } else {
                ans += need * p;
            }
        }
        sumP -= p;
    }
    cout << ans << "\\n";
    return 0;
}
`,
      },
    ],
  },
];

export const STARTER_CONTESTS: UpsertContestInput[] = [
  {
    id: '第十五届蓝桥杯省赛C++A组',
    title: '第十五届蓝桥杯省赛 C++ A组 补题单',
    type: 'Lanqiao',
    date: '2024-04-13',
    durationMinutes: 240,
    problems: [
      { index: 'A', title: '艺术与篮球（日期枚举填空）', solvedInContest: true, upsolved: true, note: '签到枚举' },
      { index: 'B', title: '五子棋对弈（状压枚举填空）', solvedInContest: true, upsolved: true, note: '2^25 搜索平局' },
      { index: 'C', title: '训练士兵', problemId: 'LQ-2024A-C', solvedInContest: true, upsolved: true, note: '排序+贪心，注意 long long' },
      { index: 'D', title: '团建（树上同步 DFS）', solvedInContest: false, upsolved: false, note: '待补题：两棵树同时匹配前缀路径' },
      { index: 'E', title: '成绩统计（二分答案 + 方差前缀和）', solvedInContest: false, upsolved: false, note: '方差公式拆解避免精度误差' },
      { index: 'F', title: '零食采购（树上 LCA + 种类前缀和）', solvedInContest: false, upsolved: false, note: '20种零食开20倍树上前缀和' },
    ],
    reflection: `## 赛后复盘要点

1. **时间分配**：前两道填空题控制在 25 分钟以内完成，确保留足时间给后面的图论与数据结构大题。
2. **对拍习惯**：蓝桥杯为 **OI 赛制**（赛时无实时评测反馈），中档贪心与 DP 题务必写一份暴力 \`brute.cpp\` 在本地对拍验证边界与 \`long long\` 溢出！
3. **补题计划**：本周优先完成 D、E、F 三道省一核心题并归档至对应分类目录。`,
  },
];
