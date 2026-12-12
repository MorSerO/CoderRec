# CoderRec Workspace & Taxonomy Conventions

## 1. Recommended Universal Algorithm Category Tree

- `基础算法`: `二分与三分`, `贪心与构造`, `前缀和与差分`, `双指针与滑动窗口`
- `动态规划`: `背包DP`, `区间DP`, `树形DP`, `状压DP`, `数位DP`
- `图论`: `最短路`, `最小生成树`, `最近公共祖先LCA`, `强连通分量与Tarjan`, `网络流与二分图`
- `数据结构`: `并查集`, `树状数组`, `线段树`, `单调栈与单调队列`
- `数学与数论`: `快速幂与逆元`, `质数筛与分解`, `组合数学`, `博弈论`
- `字符串`: `KMP与字符串哈希`, `字典树Trie`, `AC自动机`
- `搜索与计算几何`: `DFS与回溯`, `BFS与最短步数`, `计算几何基础`

## 2. Reference Solution (`Std`) vs. Code & Judge Workbench

- **Editorial (`editorial.md`)**: The permanent home for problem analysis AND reference `std` code (`## 参考代码 (Std)` with fenced ` ```cpp ` / ` ```python ` / ` ```java ` code blocks). Whenever the user supplies a `std` solution or asks the model to write `std`, put it inside `editorial.md`.
- **Code & Judge Workbench (`solutions/`)**: Strictly a temporary practice editor and local test runner for the user to hand-code and test solutions themselves. Do NOT use `solutions/` to archive `std` code. When testing `std` via `coderrec_run_tests`, always use `codeOverride` so `solutions/` remains untouched.

## 3. Bidirectional Linking (`[[WikiLinks]]`)

- Reference an algorithm template inside a problem's editorial: `调用 [[懒标记线段树]] 维护区间修改`
- Reference a related problem: `与 [[LG-P1880]] 转移方程思路一致`
- Avoid broken links by checking `coderrec_list_templates` or `coderrec_list_problems` for exact IDs/titles.
