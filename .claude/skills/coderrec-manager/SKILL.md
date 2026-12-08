---
name: coderrec-manager
description: >-
  Manage algorithm competition problems, editorials, multi-language code solutions,
  local sample testing, taxonomy categories, bidirectional [[WikiLinks]], and
  algorithm code templates in CoderRec. Activate this skill whenever the user wants
  to add, organize, classify, solve, upsolve, test, or document competitive programming
  problems (XCPC / ICPC / CCPC / Lanqiao Cup / Codeforces / Luogu / AtCoder / NowCoder)
  or maintain their algorithm template library.
---

# CoderRec Problem & Template Manager

Use the `coderrec` MCP server tools (`coderrec_*`) to keep the user's competitive programming knowledge base clean, structured, verified, and richly interconnected.

## Standard Workflow for Adding or Upsolving a Problem

1. **Inspect Existing Taxonomy & Templates First**
   - Call `coderrec_manage_categories` (`action: "list"`) to check the existing nested category tree before choosing a category path. Reuse existing categories whenever appropriate rather than inventing near-duplicate folder names.
   - Call `coderrec_list_templates` to check which reusable algorithm templates (`算法板子`) exist so you can link them via `[[Template ID]]` inside the editorial.

2. **Structure Metadata & Five-Dimensional Classification**
   - **ID & Code**: Use clean prefix conventions (`CF-1999E`, `LG-P1880`, `AT-ABC350E`, `LQ-2024A-C`, `NC-...`).
   - **Category**: Place the problem in the most specific leaf folder (e.g. `动态规划/区间DP`, `图论/最短路`, `数据结构/线段树`).
   - **Hierarchical Tags**: Attach orthogonal tags without `#` in the `tags` array:
     - Technique tags: `套路/二分答案`, `套路/破环成链`, `套路/离线处理`
     - Pitfall tags: `易错/不开longlong`, `易错/多测未清空`, `易错/边界n等于1`
     - Contest tags: `赛事/ICPC区域赛`, `赛事/蓝桥杯省赛`
   - See [workspace-and-taxonomy-guide.md](./references/workspace-and-taxonomy-guide.md) for detailed formatting conventions.

3. **Format Statement & Editorial cleanly**
   - Use KaTeX math (`$...$` inline and `$$...$$` display) for variables, constraints ($1 \le n \le 2 \times 10^5$), and recurrences.
   - Structure `editorial` into:
     - `## 核心思路` (Key Insight & Derivation, with `[[板子ID]]` or `[[关联题ID]]` bidirectional links)
     - `## 复杂度分析` (Time & Space complexity)
     - `## 踩坑与复盘记录` (Contest mistakes, edge cases, inline `#易错/...` tags)

4. **Verify Code Locally Before Marking `AC`**
   - Save the solution via `coderrec_upsert_problem` or `coderrec_save_solution` (`main.cpp`, `brute.cpp`, `main.py`, `Main.java`).
   - Always run `coderrec_run_tests` when sample test cases are available to verify `overallVerdict === "AC"`.
   - If `CE`, `WA`, `TLE`, or `RE` occurs, inspect `compileError` or `actualOutput` vs `expectedOutput`, fix the bug, and re-verify before setting `status: "AC"`.

## Maintaining Algorithm Templates ("算法板子库")

- When the user extracts or refines a reusable template (e.g. Segment Tree, Dinic Max Flow, Suffix Automaton), call `coderrec_upsert_template`:
  - Keep `code` self-contained (prefer `struct` encapsulation over global mutable arrays so multi-testcase XCPC problems don't suffer from forgotten `memset`).
  - Document time/space `complexity` and `summary` (applicability & common traps).
  - Link back to classic example problems using `[[Problem ID]]` in `content`.
