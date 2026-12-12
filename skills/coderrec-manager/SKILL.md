---
name: coderrec-manager
description: >-
  Manage algorithm and data-structure problems, editorials (with embedded reference/std code),
  local sample testing, taxonomy categories, bidirectional [[WikiLinks]], and
  reusable code templates in CoderRec. Activate this skill whenever the user wants
  to add, organize, classify, solve, test, delete, or document programming and algorithm
  problems (LeetCode / Codeforces / Luogu / AtCoder / NowCoder / Interviews)
  or maintain their algorithm template library.
---

# CoderRec Problem & Template Manager

Use the `coderrec` MCP server tools (`coderrec_*`) to keep the user's algorithm and programming knowledge base clean, structured, verified, and richly interconnected.

## Mandatory Separation Rule: Reference Code (`std`) vs. Code & Judge Workbench

1. **Always Attach `std` Reference Code Inside the Editorial (`editorial`)**
   - Whenever the user provides a reference/optimal solution (**正解 / std**) OR asks you to write a reference solution (**正解 / std**), you **MUST** embed the complete `std` code directly inside the problem's **Editorial (`editorial`)** as a fenced Markdown code block (for example under `## 参考代码 (Std)`).
2. **Never Use the Code & Judge Workbench (`solutions/`) to Record Code**
   - The Code & Judge Workbench (`solutions/main.cpp`, etc.) exists **solely for the user to write practice code themselves and run local judge tests** — it is **NOT** used to archive or record solution code.
   - **Do NOT** call `coderrec_save_solution` and **do NOT** pass `solutions` in `coderrec_upsert_problem` to store `std` reference code. Leave the workbench untouched as a clean coding scratchpad for the user!
3. **Verify `std` Ephemerally via `codeOverride`**
   - To compile and test `std` code against the problem's stored sample cases without writing to `solutions/`, call `coderrec_run_tests` passing `codeOverride: "<std code>"` and `filename: "std.cpp"` (or `"std.py"` / `"Main.java"` for language detection). Once verified `AC`, embed that verified `std` block into `editorial`.

## Standard Workflow for Adding or Documenting a Problem

1. **Inspect Existing Taxonomy & Templates First**
   - Call `coderrec_manage_categories` (`action: "list"`) to check the existing nested category tree before choosing a category path. Reuse existing categories whenever appropriate rather than inventing near-duplicate folder names.
   - Call `coderrec_list_templates` to check which reusable algorithm templates exist so you can link them via `[[Template ID]]` inside the editorial.

2. **Structure Metadata & Five-Dimensional Classification**
   - **ID & Code**: Use clean prefix conventions (`LC-300`, `CF-1999E`, `LG-P1880`, `AT-ABC350E`, `NC-...`).
   - **Category**: Place the problem in the most specific leaf folder (e.g. `动态规划/区间DP`, `图论/最短路`, `数据结构/线段树`).
   - **Hierarchical Tags**: Attach orthogonal tags without `#` in the `tags` array:
     - Technique tags: `套路/二分答案`, `套路/滑动窗口`, `套路/离线处理`
     - Pitfall tags: `易错/整数溢出`, `易错/边界遗漏`, `易错/未初始化`
     - Source tags: `题单/动态规划专项`, `面试高频`
   - See [workspace-and-taxonomy-guide.md](./references/workspace-and-taxonomy-guide.md) for detailed formatting conventions.

3. **Format Statement & Editorial Cleanly**
   - If `url` is provided without `statement`, CoderRec automatically fetches the concrete problem statement from supported OJ pages; or pass clean Markdown with KaTeX math (`$...$` inline and `$$...$$` display) for variables, constraints ($1 \le n \le 2 \times 10^5$), and recurrences.
   - Structure `editorial` into:
     - `## 核心思路` (Key Insight & Derivation, with `[[模板ID]]` or `[[关联题ID]]` bidirectional links)
     - `## 复杂度分析` (Time & Space complexity)
     - `## 踩坑与复盘记录` (Mistakes, edge cases, inline `#易错/...` tags)
     - `## 参考代码 (Std)` (Fenced code block ` ```cpp ... ``` ` containing the user-provided or model-written verified `std` reference solution!)

4. **Verify `std` Locally Before Finalizing**
   - When sample test cases exist and `std` code is provided or generated, run `coderrec_run_tests` with `codeOverride` (e.g. `filename: "std.cpp"`, `codeOverride: "..."`) to confirm `overallVerdict === "AC"` without modifying the user's workbench scratchpad.
   - If `CE`, `WA`, `TLE`, or `RE` occurs, inspect `compileError` or `actualOutput` vs `expectedOutput`, fix the bug, re-verify via `codeOverride`, and then write the verified `std` into `editorial` via `coderrec_update_editorial` or `coderrec_upsert_problem`.

## Maintaining Algorithm Code Templates

- When the user extracts or refines a reusable template (e.g. Segment Tree, Dijkstra, Disjoint Set, Trie), call `coderrec_upsert_template`:
  - Keep `code` modular and self-contained (prefer class/`struct` encapsulation over mutable global state).
  - Document time/space `complexity` and `summary` (applicability & common traps).
  - Link back to classic example problems using `[[Problem ID]]` in `content`.
