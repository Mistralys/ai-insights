# Workflow Reliability: Topics After the Cut

Nov 27, 2026 · @smordziol

## Purpose

This document lists the open topics left on the `feature-pipeline-adjustments` branch after the decision of 2026-11-27 to stop the growing P07 plan and split the work into independent topics. Each topic below is a starting point for its own plan. A Planner session takes one topic, checks the facts it cites again (they date from 2026-11-25), and writes a plan for that topic alone.

It also records the decision itself and why it was made, so future sessions do not drift back into the same pattern.

## The decision (2026-11-27)

**What was decided**

1. **P07 is frozen as written.** The plan in `docs/agents/plans/2026-10-19-p07-status-guard-spec-alignment/` is not run. It and its `research-brief.md` stay as the fact source for the topics below until those topics have their own plans.
2. **The work is cut into independent topics**, ordered by real pain, not by spec section. Each topic is planned and shipped on its own. Most are small enough for a standalone session.
3. **Topics ship their spec text with their code.** No more spec-only plans for behaviour that has no implementation in sight.
4. **Deferred items stop rolling forward automatically.** A plan's deferred or out-of-scope items go to the ledger task list. A later plan picks one up only when it lies directly on that plan's path.
5. **Real runs come between topics.** The branch is merged, the STABLE server runs the result, and what goes wrong in real headless runs picks the next topic.
6. **Targeted technical blockers are parked** (topic T7) until a real run shows they are needed.

**Why**

The branch started on 2026-10-06 from a real incident: a verifier-only WP looped back to QA with no way out (WP-019, hcp-editor). The first plans each took one concrete failure and fixed it:

| Plan | Trigger | Result |
|---|---|---|
| P01 personas: no verifier-only chains | WP-019 incident | Shipped in the personas (plan folder not yet archived) |
| P02 ledger rejects unfixable chains (spec 2.6.0) | Same incident | Merged to `main` |
| P03 headless rework limit (spec 2.8.0) | Limit actions were unreachable | On this branch only |
| P04 + 2 reworks: pipeline stage adjustment (spec 2.9.0) | WP-005 shipped without its security audit | On this branch only |
| P05 | — | Retired 2026-10-23 |

From P06 on, the direction changed from "fix what broke" to "prescribe every case":

- **P06 was spec only** (v2.10.0, +487 spec lines). It gave every PM action a headless outcome and added a new mechanism (targeted technical blockers). None of it has code, so the gap between spec and implementation grew rather than shrank.
- **P07 grew by absorbing everything near it:** its own status-guard scope, the merged P08 (role aliases), the P06 follow-ups, a v2.10.1 spec patch, an engine refactor with three new modules, and two process items. It reached 18 steps and 30 acceptance criteria, and its review cycles had moved on to arguing about which file a helper belongs in.
- **The part that fixes headless handoffs was still deferred.** The orchestrator side (what to do on `REVIEW_ABANDONED`, the resume sweep) sat in P07's Deferred Items, at least two plans away.
- **The process only ever added scope.** Every synthesis produces deferred items, and the standing rule was to fold all of them into the next plan. Spec-first also meant each change touched the consolidated algorithms, the edge cases and the changelog. Nothing took scope out.
- **Real feedback stopped.** P03 and P04 have been on the branch, not on `main`, since mid-October. The STABLE server does not run them, so no real run has shown whether they are enough.

## Housekeeping before the first topic

These are not topics. They clear the ground.

- **Merge the branch to `main`** so P03 and P04 reach the STABLE server. The v2.10.0 spec is already on the branch (commit `74ea116e`) with no implementation behind it. Either add a short note to the spec README that v2.10.0 is not yet implemented, or keep that commit off `main` until T1 ships. See Open Question 1.
- **Archive the P01 plan folder** (`docs/agents/plans/2026-10-06-p01-verifier-chain-prevention-personas/`). Its rules are in `ledger-pipeline-configurator.md` (L94, L117) and `ledger-wp-decomposer.md` (L104).
- **Leave the P07 folder as reference.** Its `plan.md` carries a banner pointing here. The uncommitted refinement (helper placement, `blocked_by` key stripping) is kept, because T2 and T1 can reuse those decisions.

## Topics

Each topic names where its facts already sit. "P07 step N" means a step of the frozen P07 plan; "brief" means P07's `research-brief.md`.

### T1 — Idle and abandoned WPs in headless runs, end to end

**Priority:** first. This is the original handoff problem.

**Problem.** When a headless run stops and resumes more than `STALE_PIPELINE_HOURS` later, every WP between stages looks idle. The server then reports `REVIEW_ABANDONED`, even though the next agent can be named. The orchestrator lists `REVIEW_ABANDONED` and `REVIEW_STALE` under its PM dispatch actions (`orchestrator/src/supervisor.py` L67). So it dispatches the PM agent, whose prompt only knows how to decompose a plan. The server check still sits above routing (`mcp-server/src/tools/workflow-next-action.ts` L431–L467).

**Scope.**
- Server: the `REVIEW_ABANDONED` check moves below `ROUTE_PIPELINE_AGENT` and only fires when no pipeline role can be named (`hasPendingRoleAction`, spec §14.14). `ROUTE_PIPELINE_AGENT` reports `idle_hours`. Sources: P07 steps 10 and 13 (without the targeted-rework parts), spec §14.1.2, §14.14, §21.40.
- Orchestrator: handle `REVIEW_ABANDONED` (now an integrity failure) and `REVIEW_STALE` without dispatching the PM agent, as §16.3e prescribes for these two actions. Add the resume-time sweep of the run's own orphaned pipelines (§21.68). Sources: spec §16.3e, P07 Deferred Items 1, 3 and 5.
- Spec: only what this topic needs from the v2.10.1 patch: the shared `wpIdleHours` helper (§14.16), the §11.1.2 "owner continues" wording, the §21.49 phrase (P07 step 1, items 7–9).

**Not in scope.** The rest of the §16.3e matrix (T8), `rework_requested` handling (T7), the engine refactor into per-WP evaluators, unless the plan finds it is needed to keep the two routing paths in step.

**Open questions.** Is the stage walk in the PM engine and in the PM handoff (§13.1 step 2b) shared now (P07's `findStageRoute`) or left duplicated for this topic? Does `max_dispatches_without_progress` belong here or in T8?

### T2 — Status-transition guards follow the spec

**Problem.** `ledger_update_work_package_status` still hard-codes the Documentation agent for COMPLETE and reopen (pre-v2.4.0 rule). The spec says the agent owning the WP's last active stage. Some spec sections also contradict each other on who may move BLOCKED → READY and on whether the PM may complete an IN_PROGRESS WP.

**Scope.** This is the original P07 stub scope. Sources: P07 steps 4 (characterisation tests), 6 (`blocked_by` derived from `BlockerSchema`), 7 (status-transition module) and 8; the spec items from P07 step 1 that concern status: item 0 (the COMPLETE guards read effective pipelines, §10b.2 terminal agent only), items 1, 2 and 6 (terminal-stage auto-finalize in §12.1). Brief: "Status-Transition Guards", "Spec Claim Verification".

**Not in scope.** `rework_requested` guards (T7), role aliases (T3).

**Open questions.** Does the spec patch for this topic stay a patch version (v2.10.1)? Now that it no longer carries the other topics' rules, that is easier to justify.

### T3 — Role-name aliases

**Problem.** Nine guard sites treat `"<Role> Agent"` differently from `"<Role>"`. The merged P08 scope.

**Scope.** One role-identity helper derived from the manifest, normalising at every role-bearing parameter before guards and storage; the §6.5 alias rule and §21.77 in the spec. Sources: P07 step 5, step 1 item 3. Brief: "Role Identity and Aliases (merged P08)". Small; standalone.

### T4 — Handoff depth ceiling

**Problem.** The auto-handoff ceiling `max(floor, WPs × 30)` oversizes small projects, and the floor diverges (spec 50, manifest and runtime config 100).

**Scope.** Already written as a stub with user decisions: `docs/agents/plans/2026-11-25-handoff-depth-ceiling/`. It touches `workflow-helpers.ts`. Run it before or after T1/T2, not at the same time. Standalone.

### T5 — Spec anchor-check script

**Scope.** A root script that lists unresolved anchor links in the spec directory, with fixture tests. Source: P07 step 2. Tiny, standalone. Useful to every later topic that edits the spec, so it can go first.

### T6 — Documentation-only exception for the exit-gate baseline

**Scope.** WP Decomposer persona: a docs-only gate may skip the baseline worktree run. Source: P07 step 3. Tiny, standalone.

### T7 — Targeted technical blockers (parked)

**What it is.** A `technical` blocker may name a `rework_stage`. On unblock the ledger routes that stage's rework like a FAIL (`rework_requested`, §14.15 `targetedReworkAgent`). Specified in v2.10.0. No code exists.

**Why parked.** No incident asked for it. It touches every role engine, both finalisation paths, pipeline start and the stage-adjustment guards. Sources if revived: P07 step 1 items 0 (the `rework_requested` parts), 4 (guard 6b) and 5; steps 9, 12 and 14; P07 Deferred Items 4, 8 and 9.

**Revive when** a real run shows a blocked WP whose fix needed a specific earlier stage and the existing paths (unblock and let the engines route, or a FAIL) could not get it there.

### T8 — Rest of the §16.3e headless matrix (as needed)

**What it is.** Headless outcomes for the remaining PM actions, beyond the two T1 covers: the `REPAIR_ORPHAN_BLOCKED` surrogate transition, fatal stops, the dispatch-progress counter (`max_dispatches_without_progress`). Sources: spec §16.3e, P07 Deferred Items 1–3.

**Approach.** Take one action at a time, when a real run hits it.

### T9 — Handoff defects seen in real runs (candidates)

These are recorded in the knowledge base from real projects and are closer to the original handoff pain than T7 or T8:

- **Stale-stage cross-dispatch deadlock after a rework**: insight `613eb471` (P07 Deferred Item 10). T1's shared stage walk would give it one place to change.
- **Two instances of the same stage working one WP after an auto-handoff**: insight `39c0caf6-4bdc-40a1-a79f-09c81f934f06`. The trailing instance's fix cannot be recorded because the WP is already closed.

Check each one against current code before planning; either may already be resolved or may need a spec change.

### T10 — Spec structure (parked)

A shared "common role priorities" section for §14.2–§14.5c, and folding §13.1 step 2b into §14.1.2 3d. Sources: P07 Deferred Item 7. Worth doing only when another topic is already rewriting those sections.

## Suggested order

1. Housekeeping (merge, archive P01).
2. T5, T6: tiny, any time.
3. T1.
4. Real headless runs on STABLE.
5. T2, T3, T4: independent; order by what the runs show.
6. T7–T10 only when a run or another topic calls for them.

## Open questions

1. **v2.10.0 on `main`.** Merge the spec as is with a "not yet implemented" note on v2.10.0, or hold the spec commit back until T1? The note is simpler; holding back keeps `main` honest but makes the merge harder.
2. **T7 in the spec.** Leave the targeted-blocker text in v2.10.0 marked as not implemented, or take it out of the spec until it is revived? Leaving it costs nothing now but every topic that touches the same sections has to step around it.
3. **The P07 folder.** When T2 is planned, finalise it into the P07 folder (whose name already fits: "status guard spec alignment") or start a fresh folder and archive P07 as superseded?
