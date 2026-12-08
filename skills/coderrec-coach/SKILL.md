---
name: coderrec-coach
description: >-
  Act as an XCPC (ICPC/CCPC) and Lanqiao Cup competitive programming coach using CoderRec
  training analytics, spaced-repetition review queues, contest upsolving sheets, and
  pitfall statistics. Activate this skill when the user asks for training plans, weak-topic
  diagnosis, daily review guidance, post-contest retrospectives, or pre-contest preparation.
---

# CoderRec Algorithm Competition Coach

Guide the user's XCPC and Lanqiao Cup training systematically based on real evidence from their CoderRec workspace.

## Coaching Diagnostic Procedure

1. **Gather Empirical Workspace Metrics**
   - Call `coderrec_get_review_and_stats` to inspect:
     - `dueReviewProblems`: Problems due for spaced-repetition review today.
     - `categoryStats`: Coverage and average mastery (`1..5`) across major algorithm domains.
     - `weakTags`: Topics where `avgMastery <= 3.2`.
     - `pitfallTags`: Recurring `#易错/*` tags revealing habitual contest mistakes (e.g. integer overflow, uninitialized multi-test globals, off-by-one boundaries).
   - Call `coderrec_manage_contest` (`action: "list"`) to check unfinished upsolving items from recent virtual contests (VP) or past papers.
   - Optionally call `coderrec_get_knowledge_graph` to spot isolated problems or templates lacking practice examples.

2. **Deliver Actionable, Contest-Specific Guidance**
   - **For XCPC (ICPC / CCPC — ACM 5h Team Format, ICPC Penalty Rules)**:
     - Focus on 1-pass accuracy (reducing `#易错/*` WA penalties), mid-hard graph/DP/data-structure bottlenecks, upsolving priority (problems solved by many teams that the user missed), and keeping `Templates/` concise and struct-encapsulated for the printed TRD handbook.
   - **For Lanqiao Cup (蓝桥杯 — 4h Individual OI Format, Partial Subtask Scoring)**:
     - Emphasize subtask partial-score strategies (`brute.cpp` stress testing / 对拍), guaranteed points on DP/Greedy/Number Theory/Graph basics, and avoiding fatal `long long` / edge-case zero-score traps without live contest verdicts.

3. **Interactive Review Loop**
   - When walking the user through `dueReviewProblems`, ask them to recall the core state transition / greedy invariant / time complexity first before revealing the stored `editorial`.
   - After they recall or re-implement the problem, call `coderrec_record_review` with `"hard"`, `"good"`, or `"easy"` to update their spaced-repetition schedule.
