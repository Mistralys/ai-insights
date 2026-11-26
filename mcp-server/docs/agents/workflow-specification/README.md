# Agent Workflow Specification

> **Purpose:** This document is the **authoritative specification** of the 9-agent dynamic pipeline workflow. It defines all state machines, handoff logic, pipeline orchestration, edge cases, and invariants. Implementation code (TypeScript MCP server, Python orchestrator) and tests are **validated against this specification**. It also serves as a language-agnostic reference for porting the workflow logic to additional runtimes.

**Version:** 2.10.0
**Date:** 2026-11-24

---

## Changelog

### v2.10.0 - Abandoned-WP Detection Narrowed to Integrity Failures; Headless Resolution of PM Actions; Targeted Technical Blockers

- **Abandoned-WP detection narrowed (§3.3, §3.5, §6.2, §9.3, §11.1, §21.11, §21.18, §21.19, §21.24, §21.39, §21.40, §21.48, §21.56, §21.70, §21.74):** `ABANDONED_WP` now fires only on integrity failures, where no next actor can be derived. A claimed WP without a pipeline is no longer treated as abandoned. The §21.40 section is retitled "Abandoned WP Detection (No Derivable Next Actor)"; its new anchor is `#2140-abandoned-wp-detection-no-derivable-next-actor`.
- **Headless resolution of PM actions (new §16.3e, §14.1.2, §14.9, §15.4, §11.1.2, §21.49, Appendix B):** Every PM-emitted action now has a prescribed headless outcome in a single matrix in [§16.3e](dependencies-and-rework.md#163e-headless-resolution-of-pm-review-actions), including the bound `MAX_DISPATCHES_WITHOUT_PROGRESS` (Appendix A).
- **Targeted technical blockers (new §14.14, new §14.15, §13.1, §14.1.2, §14.2, §14.3, §14.4, §14.5, §14.5a, §14.5b, §14.5c, §21.43):** `hasPendingRoleAction` and `targetedReworkAgent` route a targeted technical blocker to the agent named by `rework_requested` without a PM decision. The §21.43 section is retitled "Post-Technical-Blocker Unblock Routing (Untargeted Blockers)"; its new anchor is `#2143-post-technical-blocker-unblock-routing-untargeted-blockers`.
- **New optional fields (§3.3, §3.5, Appendix C; Appendices A and B updated):** `Blocker.rework_stage` names the stage that owns the fix of a `technical` blocker (validated per §21.11, new §21.76); `WorkPackageDetail.rework_requested` carries it to the owning role after unblock.
- **Migration:** None needed. Spec text only; no stored data, tool schema, or role definition changes.
- **`shared/workflow-manifest.json` `spec_version`** bumped to `2.10.0` to match.

### v2.9.0 - Mid-Flight Pipeline Stage Adjustment

- **`active_pipeline_stages` becomes PM-mutable (§3.2, §3.3, new §12.3c, new §21.75):** The field is no longer write-once. A new PM-only operation, `ledger_update_pipeline_stages`, replaces the whole stage list in place under seven ordered guards — PM-only role, structural + fail-route validation (reusing [§9b.2](operations.md#9b2-active-pipeline-stages-validation) unchanged), not-CANCELLED, not-COMPLETE, no IN_PROGRESS pipeline, no removal of an executed stage, and a companion `assigned_to`-nulling mutation when a removed stage was the one `assigned_to`'s role owned. Every standing spec statement that the field is immutable after creation is revised.
- **§21.55 revised:** The "No mid-flight stage addition" bullet is replaced with a bullet pointing to the new mutable-field behaviour and §21.75.
- **New edge case §21.75 (Mid-Flight Pipeline Stage Adjustment):** Documents the reopen-then-restage recovery sequence for a COMPLETE WP, the reordered guard evaluation (COMPLETE checked ahead of the removal guard, so the reopen instruction is always reachable in one call), the downstream replay that re-engages `code-review` then `documentation` behind a newly-inserted stage's PASS, automatic `passed_stages`/`progress_pct` recomputation, the rule that a newly added stage needs no `rework_counts` initialisation, the rework-counter interaction with [§21.74](edge-cases.md#2174-rework-limit-reached-through-a-refused-start) (the operation never touches `rework_counts`), and the legacy-chain caveat (adding `implementation` alone is not a remedy for a decomposition defect, per §21.67/§21.72).
- **§9b.2 cross-reference (operations.md):** A new sentence states that the validation rules in this section apply to `ledger_update_pipeline_stages` as well as to WP creation — no separate validation logic exists for the mid-flight case.
- **`shared/workflow-manifest.json` `spec_version`** bumped to `2.9.0` to match.

### v2.8.0 - Rework Limit Persisted on Refused Start

- **Persist-on-trip circuit breaker (§11.1, §16.3, new §21.74):** The start that makes `rework_counts[type]` reach `MAX_REWORK_COUNT` is refused as before but now persists the incremented counter (and, for `ledger_begin_work`, the claim); a stored count already at or above the maximum writes nothing. `MAX_REWORK_COUNT - 1` reworks run. `ledger_begin_work` applies the same guard chain after its claim phase.
- **Auto-cancelled prerequisite filter (§11.1, §21.27):** The prerequisite guard excludes auto-cancelled pipelines; §21.27 names both `startPipeline` and `ledger_begin_work`.
- **Headless escalation (§16.3c):** An orchestrator handles `REVIEW_REWORK_LIMIT` itself (cancel as Project Manager, log, best-effort project comment, re-query PM in the same pass) without dispatching the PM node.
- **PM action payload (§14.1.2):** `REVIEW_REWORK_LIMIT` carries `pipeline_type`, `rework_count` and `max_rework_count`.
- **Legacy chains (§21.72):** One sentence links the `MAX_REWORK_COUNT` bound on legacy verifier-only self-loops to §21.74.

### v2.7.0 - Artifact Declaration Policy & Visible Criteria Append

- **Policy-driven artifact declaration (§9b.3, §12.1, §21.64):** `ARTIFACT_EXPECTED_PIPELINE_TYPES` (a yes/no set) is replaced by `ARTIFACT_DECLARATION_POLICY`, an exhaustive `Record<PipelineType, ArtifactDeclarationPolicy>` map with three values — `'exempt'` (`qa`, `security-audit`), `'non-empty'` (`implementation`), and `'declare'` (`code-review`, `release-engineering`, `documentation`). A pure `evaluateArtifactDeclaration(policy, filesModified)` function maps a `(policy, filesModified)` pair to `'ok'` / `'undeclared'` / `'empty'`; only `'ok'` suppresses the soft warning. This lets a `'declare'`-policy stage accept an explicit `[]` as "ran this stage, changed nothing" — a signal the former set-based check could not express.
- **Visible unmatched acceptance-criterion append (§12.3, new §21.73):** `completePipeline`'s acceptance-criteria exact-match-and-append behaviour is unchanged, but every unmatched update is now collected and surfaced: the response payload gains `appended_criteria: string[]`, the response text gains a verbatim-copy recommendation note, and a non-PM caller additionally receives a low-priority `"warning"` project comment naming the WP and quoting each appended text.
- **Response notes accumulator (§12.1):** The former single `artifactsWarning` string is replaced by an ordered `notes: string[]` accumulator (criteria note first, then the artifact note), joined after `guidance` in the final response text — giving callers and tests a fixed order to assert against.

### v2.6.0 - Fail-Route Coverage Validation

- **New Hard Reject 5 — Fail-route coverage (§9b.2):** `validateActiveStages` now rejects any chain where an active stage's FAIL target (`FAIL_ROUTING_MAP`) owns a pipeline stage (`AGENT_PIPELINE_MAP`) that is not active at or before that stage in `CANONICAL_PIPELINE_ORDERING`. Expressed entirely over manifest-derived maps, with no hard-coded stage or role names. A work package whose chain contains a verifier stage but no stage able to fix what that verifier flags is now rejected at creation time instead of silently accepted. The rule applies to every operation that sets `active_pipeline_stages`, and stored chains are never re-validated on read (§9b.2).
- **`resolveFailAgent` fallback re-labelled legacy-only (§9.3.1):** Since Rule 5 rejects every new chain that would trigger the fallback, it is now reachable only by WPs created before v2.6.0. The pseudocode and behavior are unchanged; only the documentation is updated.
- **§8 qualified (pipeline-routing.md):** "Any valid subsequence" now reads "...that passes §9b.2."
- **§3.3 and §4.2 updated (data-model.md):** Both notes now reference Rule 5, and a new sentence after the composition-patterns table states that a chain lacking its verifiers' fix stage is invalid (e.g. `["qa", "code-review"]`).
- **New edge case §21.72 (Unfixable Verifier Chain Rejection):** Documents the defect, the pre-existing `["qa", "code-review"]` self-loop (QA ↔ QA, bounded by `MAX_REWORK_COUNT`), the rule, the error message shape, the self-routing stages that pass trivially, and legacy-WP treatment.
- **Legacy-chain edge cases re-labelled:** §21.55 gains a legacy-chains bullet. §21.60's FAIL and Validation bullets updated for Rule 5 interaction. §21.63, §21.66, and §21.67 are now marked "legacy chains only — see §21.72," since Rule 5 prevents every new WP from reaching the scenarios they describe; the fixes they document remain required for WPs created before v2.6.0.
- **§21.65 narrowed:** The opening bullet and example now cover only chains of self-fixing stages (e.g. `["documentation"]`, `["release-engineering", "documentation"]`) — the set of chains that can still exclude `implementation` for new WPs under Rule 5.
- **Appendix C updated (walkthrough.md):** The "Invalid active stages" row now names the fail-route-coverage condition as a rejection cause.
- **Overview sentence amended (§1):** Notes that composing a subsequence is subject to the fail-route coverage requirement.

### v2.5.1 - Mixed-Routing Forward Progress

- **Next-stage routing clarified (§13.1):** When multiple ready WPs route to different next agents (e.g., QA handoff with one WP routing to Security Auditor and another to Reviewer), the handoff returns the first ready WP's `READY_FOR_*` status rather than `WAIT`. Remaining WPs are dispatched via subsequent per-agent handoff calls — each agent's `getNextAction` is role-scoped, so dispatching the first agent never misroutes the other WPs. This eliminates false WAIT states that caused IDE stalls in mixed-stage projects.
- **Design notes added (§13.1):** Added mixed-routing design notes to the QA and Reviewer handoff pseudocode blocks documenting the first-match dispatch behavior and its safety guarantees.

### v2.5.0 - Cross-WP Dispatch from Non-PM Agents

- **`findNextReadyDispatch()` helper (§13.5):** Introduced as the shared implementation for cross-WP dispatch used by the five non-PM pipeline agent handoff functions (QA, Security Auditor, Reviewer, Release Engineer, Documentation). The helper scans all READY, non-dependency-blocked WPs and routes to `PIPELINE_AGENT_MAP[firstActiveStage(wp)]`, preventing IDE workflow stalls when a non-PM agent's role-specific work is done but other READY WPs have not yet started any pipelines. Returns `READY_FOR_SYNTHESIS` when all WPs are terminal; returns `null` when no deterministic dispatch is possible (caller falls through to WAIT).
- **Five handoff functions updated (§13.1):** QA, Security Auditor, Reviewer, Release Engineer, and Documentation handoff functions each call `findNextReadyDispatch()` as the penultimate step (immediately before their final `return WAIT`). This closes the IDE stall gap documented in §21.71.
- **Spec pseudocode updated (§13.5):** Corrected the `findNextReadyDispatch` pseudocode to match the implementation: (a) the helper does NOT consult `wp.assigned_to` — routing is always via `PIPELINE_AGENT_MAP[firstActiveStage(wp)]`; (b) the helper accepts a `currentRole` parameter used only for the diagnostic `reason` string; (c) the all-terminal branch is guarded by a non-empty `wpDetails` check to prevent false `READY_FOR_SYNTHESIS` on empty projects; (d) dependency-blocked WPs are excluded from the READY scan via `!isBlockedByDependencies(wp)`.
- **Release Engineer all-terminal asymmetry documented (§13.1):** Added a design note explaining that `getReleaseEngineerHandoff` scopes its all-terminal early-exit to `releaseWps` (not `wpDetails`), unlike the other four handoff functions. `findNextReadyDispatch()` serves as a safety net for zero-release-stage projects. Behaviour is functionally correct in all non-degenerate configurations.
- **New edge case:** §21.71 (Cross-WP Dispatch from Non-PM Agents) — documents the stall scenario, the `findNextReadyDispatch` resolution, self-routing design decision, and invariants. *(Note: §21.71 was pre-populated in the spec prior to implementation; this version marks it as the authoritative implementation record.)*

### v2.4.3 - PM Pipeline-Routing for IN_PROGRESS WPs
- **PM Handoff step 2b (§13.1):** Added a new step 2b to the Project Manager Handoff algorithm, positioned between step 2 (READY WPs) and step 3 (all terminal). Step 2b scans non-terminal, non-dependency-blocked IN_PROGRESS WPs for pipeline stage transitions and routes to `PIPELINE_AGENT_MAP[nextStage]`. This closes the auto-handoff gap where the PM returned WAIT after a pipeline stage PASSed but no READY WPs remained, leaving no agent to dispatch to.
- **PM Action priority 3d (§14.1.2):** Added `ROUTE_PIPELINE_AGENT` as priority 3d in the PM recommendation engine, positioned after `REPAIR_ORPHAN_BLOCKED` (3c) and before `CREATE_WORK_PACKAGES` (4). Applies the same stage-scanning logic as §13.1 step 2b to the recommendation path.
- **Design notes (§13.1):** Added two design notes to the PM Handoff section explaining (a) the PM's prior blindness to intra-WP pipeline transitions and how step 2b resolves it, and (b) freshly-claimed WP coverage — WPs with zero pipelines are routed immediately to their first-active-stage agent, with REVIEW_ABANDONED still covering the staleness-threshold fallback.
- **New edge case:** §21.70 (PM Pipeline-Routing for IN_PROGRESS WPs) — documents both covered scenarios (stage PASS → next stage, and zero-pipeline freshly-claimed WP), the four guards applied, and the priority ordering rationale.

### v2.4.2 - Handoff Handler Active-Stage Scoping
- **Handoff scope filters (§13.1):** Added explicit `active_pipeline_stages` scoping to Developer, QA, Reviewer, and Documentation handoff functions. Pipeline-specific conditions now include `with "<type>" in activeStages`, matching the pattern established by Security Auditor and Release Engineer handlers in v2.4.0. Without this scoping, non-default WP compositions (e.g., documentation-only) were misclassified as `IN_PROGRESS` by pipeline handlers that have no work on those WPs, suppressing auto-handoff.
- **Documentation handoff null-prerequisite (§13.1):** Defined `hasPassEffectiveUpstream` as vacuously true when `resolvePrerequisite` returns `null` (documentation is the first or only active stage), consistent with `canStartPipeline` (§8.2).
- **PM handoff dynamic routing (§13.1):** Replaced hardcoded `READY_FOR_DEVELOPER` fallback for unassigned READY WPs with `readyStatusForAgent(PIPELINE_AGENT_MAP[firstActiveStage(wp)])`, routing to the agent owning the WP's first active stage.
- **New edge case:** §21.69 (Handoff Handler Active-Stage Scoping) — documents the invariant, consequences of violation, and correct pattern.

### v2.4.1 - Spec-Implementation Sync Fixes
- **Re-validation guard fix (§11.1):** Made the upstream rework check unconditional — it now fires regardless of whether the current pipeline type has prior runs. Previously, first-run scenarios were short-circuited, allowing stage-skipping (e.g., code-review starting for the first time while a new implementation pipeline is in progress). The two-layer guard structure is preserved: layer 1 (unconditional upstream rework) fires first, layer 2 (temporal consistency for same-type re-runs) handles self-rework allowance.
- **Downstream fail active-stages fix (§11.1):** `hasDownstreamFail` in `startPipeline` rework detection now receives the WP's `activeStages`, ensuring rework is correctly detected for WPs with optional stages (security-audit, release-engineering) active.
- **Artifact soft warning persisted (§12.1):** `completePipeline` now persists the empty-artifacts soft warning as a project comment (in addition to the response text), matching the §12.1 specification.
- **Handoff depth multiplier increased (§18.2.1):** Updated formula from `total_work_packages × 20` to `total_work_packages × 30`, matching the implementation. Operational experience showed the original multiplier was insufficient for projects with complex rework patterns and wasted handoff cycles.
- **`getDownstreamTypes`/`getUpstreamTypes` default aligned (§8.4, §8.5):** Spec pseudocode updated to default to `DEFAULT_PIPELINE_STAGES` (not `CANONICAL_PIPELINE_ORDERING`) when `activeStages` is omitted, matching the implementation's backward-compatible behavior.

### v2.4.0 - PM-Composable Pipeline Stages
- **Breaking conceptual change:** Removed the mandatory/optional pipeline stage distinction. All six stages are now PM-composable — the Project Manager selects any valid subsequence of the canonical ordering per WP. The former `MANDATORY_PIPELINE_TYPES` and `OPTIONAL_PIPELINE_TYPES` constants are retired and replaced by `DEFAULT_PIPELINE_STAGES` (§4.2).
- **Generalized COMPLETE guard:** The `IN_PROGRESS → COMPLETE` transition is no longer hardcoded to the Documentation agent. The agent owning the WP's **last active stage** is now the terminal agent. Added `firstActiveStage`/`lastActiveStage` helpers (§6.2.1). Freshness check generalized from documentation-vs-implementation to lastActiveStage-vs-firstActiveStage.
- **Generalized FAIL routing:** Added `resolveFailAgent` function (§9.3.1) with fallback rule — when the standard FAIL target's stage is not active, route to the first active stage's agent.
- **Soft guardrails:** `validateActiveStages` (§9b.2) no longer rejects non-mandatory compositions. Instead, hard rejects catch structural errors (invalid types, duplicates, out-of-order, empty) while soft guardrails emit warning project comments for unusual compositions (implementation without QA, single-stage chains, non-default compositions).
- **Artifact declaration:** `completePipeline` (§12.1) now emits a soft warning when a PASS result declares no `artifacts.files_modified`.
- **New edge cases:** §21.60 (single-stage WP semantics), §21.61 (documentation-only WP), §21.62 (verification-only WP), §21.63 (FAIL routing fallback semantics), §21.64 (artifact declaration soft warning).
- **Updated edge cases:** §21.10 generalized from "Documentation-Only COMPLETE Guard" to "Generalized COMPLETE Guard". §21.55 renamed from "Optional Pipeline Stage Backward Compatibility" to "Pipeline Stage Backward Compatibility".
- **Updated appendices:** Appendix A adds `DEFAULT_PIPELINE_STAGES` and `CANONICAL_PIPELINE_ORDERING` constants. Appendix C adds soft warning conditions table.

### v2.3.0 - Synthesis Timestamp, Ledger Versioning, Cross-WP Staleness
- Added `synthesis_generated_at` timestamp to root index (§3.1, §19.1, §21.57): records when synthesis was last completed, enabling staleness detection and observability. Cleared alongside `synthesis_generated` on all reset paths (§6.2, §15.5, §21.51).
- Added `ledger_version` field to root index (§3.1, §21.58): records the specification version that created the ledger, enabling forward-compatible migrations when the spec evolves.
- Added §21.59 (Cross-WP Staleness After Dependency Reopens): documents the compounding staleness gap in transitive dependency chains after a WP reopen, and recommends a `completePipeline` dependency freshness check as a lightweight mitigation.

### v2.2.0 - Audit Fixes
- Fixed first-run stage-skipping exploit: upstream rework check is now unconditional, no longer gated by `effectiveSamePipelines` being non-empty (§11.1, §11.1.1).
- Fixed dangling `IN_PROGRESS` pipelines on `COMPLETE`: added guard rejecting the transition when any pipeline is still `IN_PROGRESS` (§10b.1).
- Removed `hasDownstreamFail` wrapper from re-validation guard: `hasUpstreamRework` alone correctly distinguishes self-rework from genuine upstream invalidation, eliminating the documented "Known limitation — WP reopen scenario" (§11.1, §11.1.1, §21.22).
- Updated §21.42 and §21.48 references to reflect the improved re-validation guard coverage.

### v2.1.0 - Agent Extension
- Additional agents in the workflow.
- Review cycle 1.

### v2.0.0 - Fully Reviewed
- Fully LLM-reviewed and solid after 20+ cycles.

### v1.0.0 - Initial Version
- As extracted from the Ledger MCP logic.

---

## Table of Contents

| # | Document | Sections |
|---|----------|----------|
| 1 | [Data Model](data-model.md) | Glossary, Entities & Data Model, Agent Roles |
| 2 | [State Machines](state-machines.md) | Project Lifecycle, Work Package State Machine, Pipeline State Machine |
| 3 | [Pipeline Routing](pipeline-routing.md) | Pipeline Ordering & Prerequisites, Pipeline Routing Maps |
| 4 | [Operations](operations.md) | Work Package Creation, Work Package Claiming, Updating Work Package Status, Starting a Pipeline, Completing a Pipeline |
| 5a | [Handoff Logic](handoff.md) | Per-Agent Handoff Functions, Evaluation Order, Dependency-Blocked WP Exclusion, Next Agent Resolution |
| 5b | [Recommendation Engine](recommendations.md) | Common Pre-checks, Role-Specific Action Logic, Helper Algorithms |
| 6 | [Dependencies & Rework](dependencies-and-rework.md) | Dependency Management, Rework & Circuit Breaker |
| 7 | [Auxiliary Systems](auxiliary-systems.md) | Self-Healing, Auto-Handoff Depth Counter, Synthesis Completion, Concurrency Model |
| 8 | [Edge Cases](edge-cases.md) | Edge Cases & Invariants |
| 9 | [Walkthrough](walkthrough.md) | Complete Workflow Walkthrough, Appendices (Constants, Action Types, Error Conditions) |

---

## Quick Section Reference

Use the original section numbers to find content across the split files:

| § | Title | File |
|---|-------|------|
| 1 | Overview | This README |
| 2 | Glossary | [data-model.md](data-model.md) |
| 3 | Entities & Data Model | [data-model.md](data-model.md) |
| 4 | Agent Roles | [data-model.md](data-model.md) |
| 5 | Project Lifecycle | [state-machines.md](state-machines.md) |
| 6 | Work Package State Machine | [state-machines.md](state-machines.md) |
| 7 | Pipeline State Machine | [state-machines.md](state-machines.md) |
| 8 | Pipeline Ordering & Prerequisites | [pipeline-routing.md](pipeline-routing.md) |
| 9 | Pipeline Routing Maps | [pipeline-routing.md](pipeline-routing.md) |
| 9b | Work Package Creation | [operations.md](operations.md) |
| 10 | Work Package Claiming | [operations.md](operations.md) |
| 10b | Updating Work Package Status | [operations.md](operations.md) |
| 11 | Starting a Pipeline | [operations.md](operations.md) |
| 12 | Completing a Pipeline | [operations.md](operations.md) |
| 13 | Handoff Logic | [handoff.md](handoff.md) |
| 14 | Next-Action Recommendation Engine | [recommendations.md](recommendations.md) |
| 15 | Dependency Management | [dependencies-and-rework.md](dependencies-and-rework.md) |
| 16 | Rework & Circuit Breaker | [dependencies-and-rework.md](dependencies-and-rework.md) |
| 17 | Self-Healing | [auxiliary-systems.md](auxiliary-systems.md) |
| 18 | Auto-Handoff Depth Counter | [auxiliary-systems.md](auxiliary-systems.md) |
| 19 | Synthesis Completion | [auxiliary-systems.md](auxiliary-systems.md) |
| 20 | Concurrency Model | [auxiliary-systems.md](auxiliary-systems.md) |
| 21 | Edge Cases & Invariants | [edge-cases.md](edge-cases.md) |
| 22 | Complete Workflow Walkthrough | [walkthrough.md](walkthrough.md) |
| A | Constant Reference | [walkthrough.md](walkthrough.md) |
| B | Action Types Reference | [walkthrough.md](walkthrough.md) |
| C | Error Conditions Summary | [walkthrough.md](walkthrough.md) |

---

## 1. Overview

The workflow orchestrates **nine specialized agent roles** to execute software development tasks. A **centralized ledger** persists project state, enabling agents to collaborate across independent sessions without losing context.

The core progression is:

```
Planner → Project Manager → [ Developer → QA → Security Auditor → Reviewer → Release Engineer → Documentation ] → Synthesis
```

All six pipeline stages are **PM-composable** — the Project Manager selects which stages are active for each work package at creation time via the `active_pipeline_stages` field. The default set (`DEFAULT_PIPELINE_STAGES`) is `["implementation", "qa", "code-review", "documentation"]`, providing backward compatibility. The PM may compose any valid subsequence of the canonical ordering, from a single stage (e.g., documentation-only) to all six stages, provided every verifier stage in the chain has an active stage at or before it able to fix what that verifier flags (§9b.2 Rule 5, v2.6.0).

Work is organized into **work packages** (WPs), each of which progresses through a configurable sequence of **pipelines**:

```
implementation → qa → security-audit → code-review → release-engineering → documentation
```

Each pipeline is owned by a single agent role. Failures route back for rework (to Developer for QA/security-audit/code-review FAILs; to self for documentation/release-engineering FAILs; with a fallback to the first active stage's agent when the standard target's stage is not active). The system enforces ordering, validates transitions, and manages handoffs automatically. Dynamic routing functions (`resolvePrerequisite`, `resolveNextAgent`, `resolveFailAgent`) adapt the pipeline chain per WP based on its active stages.

---

## Machine-Readable Vocabulary

`shared/workflow-manifest.json` is the **machine-readable encoding** of this specification's vocabulary. It captures the specification-derived constructs that must be consistent across all implementations (TypeScript MCP server, Python orchestrator, persona build system):

| Construct | Manifest field | Consumers |
|-----------|---------------|----------|
| Agent role names & IDs | `roles[].name`, `roles[].id` | `src/utils/constants.ts` → `AGENT_ROLES`, `ROLE_IDS`; `scripts/sync-personas.js` → `KNOWN_ROLES`; persona YAML `role` fields (validated by `build-personas.js`) |
| Orchestrating roles | `roles[].orchestrating` | `src/utils/constants.ts` → `ORCHESTRATING_ROLES` |
| Pipeline types & canonical order | `pipelines.canonical_order` | `src/utils/pipeline-maps.ts` → `PIPELINE_TYPES`, `CANONICAL_PIPELINE_ORDERING` |
| Default pipeline stages | `pipelines.default_stages` | `src/utils/pipeline-maps.ts` → `DEFAULT_PIPELINE_STAGES` |
| Pipeline → agent mapping | `pipelines.agent_map` | `src/utils/pipeline-maps.ts` → `PIPELINE_AGENT_MAP` |
| Specification version | `spec_version` | `src/utils/constants.ts` → `SPEC_VERSION` |
| Status enums | `statuses.*` | `src/schema/enums.ts` |

When this specification changes vocabulary (e.g., adding a role, renaming a pipeline type), update `shared/workflow-manifest.json` first — all consumers derive their constants from it at build/load time.

The manifest is validated structurally by `shared/workflow-manifest.schema.json` (JSON Schema Draft-07) and semantically by `scripts/validate-workflow-manifest.js`.

---

## Compliance Model

> **This specification is the single source of truth for all workflow logic.**

### Authority Hierarchy

| Layer | Document | Authority |
|-------|----------|-----------|
| **Specification** | This document (all sections) | Defines how the workflow **must** behave. Authoritative. |
| **Implementation** | `mcp-server/src/` (TypeScript) | Implements the specification. Must conform to it. |
| **Tests** | `mcp-server/tests/` | Validates that the implementation conforms to the specification. |
| **Project Manifest** | `mcp-server/docs/agents/project-manifest/` | Documents how the implementation currently works. Descriptive, not prescriptive for workflow logic. |
| **Orchestrator** | `orchestrator/src/` (Python) | Alternate implementation. Must also conform to this specification. |

### Rules

1. **Spec-first development.** All changes to pipeline types, routing maps, state machines, operational algorithms, edge-case behavior, and constant values MUST be made in this specification first. Implementation follows.
2. **Code ≠ truth.** When implementation code contradicts this specification, the **code is wrong** unless the specification is explicitly amended first.
3. **Tests validate the spec, not the code.** Test assertions must reflect the behavior defined in this specification. A passing test that diverges from the spec is a **false positive** and must be corrected.
4. **Spec-section traceability.** Test descriptions SHOULD reference the specification section they validate (e.g., `§8.2`, `§14.13 row 1`). This enables automated auditing of spec coverage and makes the test's authority explicit.
5. **Implementation notes within the spec.** Where the specification references implementation details (e.g., specific TypeScript exports), these are illustrative, not authoritative. If the implementation changes its internal structure, the spec's algorithmic definitions remain the authority; the implementation notes should be updated to match. *Example: if `CLAIMABLE_ROLES` is refactored into a different module, the algorithm defined in §10.1 remains authoritative — only the implementation note pointing to its location needs updating.*
6. **Manifest documents the implementation.** The project manifest (`api-surface.md`, `constraints.md`, etc.) describes the current state of the code. When the specification changes, the implementation changes, and the manifest is updated to reflect the new implementation — in that order.
