# CoderRec Workspace & Taxonomy Conventions

## 1. Recommended Category Tree (XCPC & Lanqiao Cup)

- `基础算法`: `二分与三分`, `贪心与构造`, `前缀和与差分`, `双指针与滑动窗口`
- `动态规划`: `背包DP`, `区间DP`, `树形DP`, `状压DP`, `数位DP`
- `图论`: `最短路`, `最小生成树`, `最近公共祖先LCA`, `强连通分量与Tarjan`, `网络流与二分图`
- `数据结构`: `并查集`, `树状数组`, `线段树`, `单调栈与单调队列`
- `数学与数论`: `快速幂与逆元`, `质数筛与莫比乌斯`, `组合数学`, `博弈论`
- `字符串`: `KMP与字符串哈希`, `字典树Trie`, `AC自动机`
- `搜索与计算几何`: `DFS与剪枝`, `BFS与最短步数`, `凸包与叉积`

## 2. Solution File Naming Conventions

- `main.cpp` — Primary C++ optimal solution (`g++ -std=c++20 -O2`)
- `brute.cpp` — Brute-force / stress-testing reference solution (crucial for OI-format contests like Lanqiao Cup)
- `main.py` — Python solution or verification script
- `Main.java` — Java solution

## 3. Bidirectional Linking (`[[WikiLinks]]`)

- Reference an algorithm template inside a problem's editorial: `套用 [[懒标记线段树]] 维护区间修改`
- Reference a related problem: `与 [[LG-P1880]] 破环成链思路一致`
- Avoid broken links by checking `coderrec_list_templates` or `coderrec_list_problems` for exact IDs/titles.
