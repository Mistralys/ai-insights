# Plan

> **FROZEN — do not run.** On 2026-11-27 this plan was stopped and its scope split into independent topics. See `docs/agents/projects/workflow-reliability-topics.md` for the topics and the reasons. This plan and its `research-brief.md` remain the fact source for those topics (facts verified 2026-11-25). The v2.10.0 spec text it builds on was removed from the spec on 2026-11-27 and is kept in `docs/agents/projects/workflow-spec-v2.10.0.patch`.

## Plan Audit Cycles
- Audits: 1 (Sonnet 5.5 ×1) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Strategy:** The repository's long-term secondary goal is operational reliability of the headless orchestrator workflow.
  - Spec v2.10.0 defined the headless outcome of every PM action and the targeted-technical-blocker routing, but none of it exists in code.
  - This plan implements the server side, which the deferred orchestrator §16.3e work needs before it can start.
- **Origin of the scope:**
  - **The P07 stub.** `updateWorkPackageStatus` still enforces the pre-v2.4.0 Documentation-only COMPLETE and reopen rules.
  - **The merged P08 stub** (formerly `docs/agents/plans/2026-10-19-p08-role-alias-alignment/`). Role aliases are handled inconsistently across nine guard sites. The user agreed on 2026-11-25 to merge it, and the P08 folder was deleted on 2026-11-26 after its facts were moved into this plan's `research-brief.md`.
  - **The server-side actionable items of the P06 synthesis** (`docs/agents/plans/2026-11-24-p06-spec-headless-pm-review-actions/synthesis.md`, Next Steps 1 and 3, the process items, and the deferred spec wording items).
  - P06's Deferred item 2 already named this plan as the home of the v2.10.0 status-transition rules.
- **User decisions (2026-11-25):**
  1. Server-side v2.10.0 implementation only (option a). The orchestrator §16.3e work and the persona `rework_stage` guidance stay deferred.
  2. Merge P08.
  3. The §21.10 absent-first-active-stage case keeps the spec default (passes vacuously).
  4. Spec text fixes ship as v2.10.1, as the first work package, so the spec is final before implementation.
  5. Include the process items (scripted anchor sweep; docs-only exit-gate baseline relaxation).
- **Precedent:** P02–P04 and P06 were spec-first. Spec v2.4.1 ("Spec-Implementation Sync Fixes") is the precedent for a patch version that both corrects spec text and records implementation-facing rules.
- **Insights applied:**
  - `48ddd1e0-…` (§21.11 is order-dependent): the guard module validates `rework_stage` against a pipeline snapshot taken before auto-cancel, and the targeted-rework predicate lives in exactly one helper.
  - `613eb471-…` (cross-dispatch deadlock after a rework): this motivates one shared stage-walk helper and the integrity reason on `REVIEW_ABANDONED`. This plan does **not** fix that deadlock, and the insight stays accurate.
  - `e832d2f4-…` (script logic in `scripts/lib/` with fixture tests) shapes the anchor-check script.
  - `f389f9ce-…` (plain-function modules for stateless helpers) shapes every new `src/utils/` module.
  - `ab304b5b-…` (LedgerStore fixture paths need a dated basename) applies to the new tool-level tests.
- **Pending reconciliation not caused by this plan:** `53454e24-4329-4946-ab9f-3b94cd682f17` was flagged by P06 for the Knowledge Curator and is still unreconciled. It is listed under Human Actions so it is not lost.

## Summary

This plan brings the MCP server in line with the workflow specification in four ways:

- **Status transitions.** `ledger_update_work_package_status` stops hard-coding the Documentation agent. The agent owning a WP's last active stage completes and reopens it, the freshness check compares the last active stage's PASS with the first active stage's start, and the PM may replace a `dependency` blocker.
- **Targeted technical blockers (spec v2.10.0).** The server accepts `rework_stage` on a technical blocker, validates it in the order §21.11 prescribes, turns it into `rework_requested` on unblock, and counts the targeted rework once at pipeline start. Every role engine, the PM engine, the PM handoff and both finalisation paths then honour it.
- **Abandoned-WP detection (spec v2.10.0).** `REVIEW_ABANDONED` becomes a defensive integrity check, evaluated after `ROUTE_PIPELINE_AGENT`, which now carries `idle_hours`.
- **Role identity (merged P08).** One role-identity helper accepts the `"<Role> Agent"` long form on every role-bearing tool parameter and normalises it before any guard or storage.

Before any of this, a v2.10.1 spec patch closes the gaps found while verifying the code against v2.10.0. Each was re-verified against the spec text on 2026-11-25 (see `research-brief.md`, "Spec claim verification"):

- **v2.10.0 omission (P06):** the consolidated algorithms §10b.1/§10b.2 (`updateWorkPackageStatus`) and §15.4 (`propagateDependencyUnblock`) carry none of the v2.10.0 transition rules that P06 added to the §6.2 table. These are the sections an implementer codes from.
- **Pre-existing contradictions:**
  - BLOCKED → READY is system-only in §6.2, §6.5, §10b.2 and §21.21, but §14.1.2 3c and the §16.3e matrix make it a PM action.
  - §10b.2 lets the PM complete an IN_PROGRESS WP, which §6.5 forbids.
  - §6.1 says COMPLETE is reopened by "PM or Documentation".
- **Unspecified:** terminal-stage auto-finalize. §21.75 cites it as "(§6.2.1)", but neither §6.2.1 nor §12.1 describes it.
- **Narrow v2.10.0 edge case:** removing a never-run stage inserted ahead of passed stages (§21.75) after a targeted rework names it strands `rework_requested`.
- **P06 synthesis items:** the §21.49 phrase, the §11.1.2 wording, the `idle_hours` duplication; plus the merged P08 alias rule (a design decision, not a defect).

The plan also turns the per-plan anchor sweep into a root script and relaxes the exit-gate baseline rule for documentation-only changes.

## Architectural Context

- **Specification** (`mcp-server/docs/agents/workflow-specification/`) is authoritative (README Compliance Model). The root `AGENTS.md` order for workflow logic is spec → code → tests → `mcp-server/docs/agents/project-manifest/constraints-workflow.md`.
  - `shared/workflow-manifest.json` `spec_version` must equal the README `**Version:**` line, asserted by `mcp-server/tests/utils/workflow-manifest.test.ts`.
- **Status transitions** live inline in `updateWorkPackageStatus` (`mcp-server/src/tools/work-package.ts` L661–L995), as about 240 lines of guards and mutations inside one `LedgerStore.updateWorkPackageWithSync` callback.
  - Throwing inside the callback aborts the write.
  - Post-write cascades (`propagateDependencyUnblock` L997+, `propagateDependencyReblock` L1070+) run after the lock is released.
  - The pattern for extracting such a chain already exists: `mcp-server/src/utils/pipeline-start.ts` `applyPipelineStart()` is a pure guard chain shared by `ledger_start_pipeline` and `ledger_begin_work`, and returns a typed `PipelineStartOutcome`.
- **Other status-mutating paths:**
  - Auto-finalize in `completePipeline` (`mcp-server/src/tools/pipeline.ts` L494–L523).
  - `ledger_reopen_cancelled_wp` and `ledger_update_pipeline_stages` (`mcp-server/src/tools/work-package-admin.ts`).
  - Project reset (`mcp-server/src/utils/project-reset.ts` L402–L440).
- **Role checks** are spread over:
  - `requirePmRole()` (`mcp-server/src/utils/pm-role-guard.ts`).
  - `CLAIMABLE_ROLES` (`work-package.ts` L495).
  - Five hand-written lists in `updateWorkPackageStatus`.
  - Exact matches in `pipeline-start.ts` L86, `pipeline.ts` L368/L501, `project-lifecycle.ts` L843 and the claim override (`work-package.ts` L550).
  - Roles come from `shared/workflow-manifest.json` via `mcp-server/src/utils/constants.ts` (`AGENT_ROLES`, `ORCHESTRATING_ROLES`).
- **Recommendation engines** (`mcp-server/src/tools/workflow-next-action.ts`):
  - One PM engine (L351) and six role engines (L568–L1642). Each loops over WPs and returns early per priority.
  - The batch path (`mcp-server/src/tools/workflow-next-action-batch.ts` `getNextActionsCollector`, L221–L366) is a separate simplified re-implementation that has drifted from all six engines, despite spec §14.9.
  - Shared helpers live in `mcp-server/src/utils/workflow-helpers.ts`.
- **PM handoff** (`mcp-server/src/tools/workflow-handoff.ts` `getProjectManagerHandoff`, L479–L599): step 2b repeats the PM 3d stage walk.
- **Schemas:** `mcp-server/src/schema/work-package.ts` (`BlockerSchema` L13, `WorkPackageDetailSchema` L113). Tool-input helpers live in `mcp-server/src/schema/common.ts` (`numericInput()` is the field-level `z.preprocess` precedent).
- **Personas** state the guards in `personas/ledger/src/content/3-developer.md` L129, `personas/ledger/src/content/5-security-auditor.md` L209 and `personas/ledger-support/src/content/ledger-doctor.md` L380–L396. The exit-gate baseline rule lives in `personas/ledger-support/src/content/ledger-wp-decomposer.md` L150–L152.

## Approach / Architecture

1. **Spec first (v2.10.1).** One work package corrects and completes the specification. Every later step implements a rule that already exists in the spec, so the spec is final before implementation starts.
2. **Role identity at the boundary.** A new `mcp-server/src/utils/role-identity.ts` derives each role's accepted names from the manifest: the canonical name plus `"<name> Agent"`.
   - `roleInput()`, a field-level `z.preprocess` in the `numericInput()` style, rewrites a long form to the canonical name on every role-bearing tool parameter.
   - Guards and storage therefore only ever see canonical names, and every hand-written alias list disappears.
3. **Pure status-transition module.** A new `mcp-server/src/utils/status-transition.ts`, modelled on `pipeline-start.ts`, owns:
   - every `ledger_update_work_package_status` guard and mutation;
   - `validateReworkStage` (§21.11, snapshot first);
   - one `enterReady` side-effect helper, used by every path that moves a WP to READY.

   The tool handler keeps only resolution, the locked write and the post-write cascades. The read-only lookups the guards share with the engines do **not** live in the guard module (design review, Decisions 2 and 3):
   - `terminalAgent(stages)` sits in `mcp-server/src/utils/pipeline-maps.ts` beside `firstActiveStage` / `lastActiveStage`, the helpers it composes.
   - The shared completion predicate `evaluateCompletion(wp)` and the §14.5a payload builder `evaluateTerminalAction(wp, role)` sit in `mcp-server/src/utils/workflow-helpers.ts`, beside the existing payload builders `extractStalePipelineAction` and `extractReworkAction`.
   - Dependencies therefore point one way: `pipeline-maps.ts` ← `workflow-helpers.ts` ← {`wp-routing.ts`, `status-transition.ts`} ← tools. No engine or routing helper imports the guard module.
4. **Routing helpers in one place.** A new `mcp-server/src/utils/wp-routing.ts` holds the predicates that several engines share:
   - `targetedReworkAgent` (§14.15) and `hasPendingRoleAction` (§14.14);
   - the stage walk shared by PM 3d, handoff step 2b and §14.14;
   - `wpClaimedDurationMs` (§14.12) and `wpIdleHours` (new §14.16).
5. **Engines as per-WP evaluators.** Each role engine's loop body becomes an exported `evaluate<Role>ForWp(wp, context)` that returns one action payload or `null`.
   - The single-action path returns the first non-null result.
   - The batch collector collects them up to `max_results`.
   - This removes the drifted re-implementation and makes §14.9 true by construction. The new REWORK (requested) priority and the generalised §14.5a finalisation are then added once per engine, plus one shared `evaluateTerminalAction` helper in `workflow-helpers.ts`.
6. **Everything else follows the existing seams:**
   - `applyPipelineStart` gains `isTargetedRework`.
   - `updatePipelineStages` gains guard 6b.
   - Reopen-cancelled and project reset clear `rework_requested`.
7. **Manifests, help text and persona sentences** describe the enforced behaviour last, per Compliance Rule 6.

## Rationale

- **Merge P08 into P07.** Both rewrite the same guard lists. Doing P08 separately would mean either touching the extracted module twice or extracting it around lists that are about to vanish. Normalising at the boundary also answers both P08 open questions:
  - Aliases are accepted on every role-bearing guard parameter.
  - They are stored canonical, so `assigned_to` comparisons keep working.
- **Normalise with a field-level preprocess, not per handler.**
  - *Current consumers:* the thirteen role-bearing parameters listed in step 5.
  - A preprocess on the field cannot be forgotten by a new handler, and `numericInput()` proves the MCP SDK still advertises the field correctly.
  - `constraints-code-style.md` forbids effects only on the outer `z.object()`.
- **`status-transition.ts` (new module).**
  - *Current consumers:* `updateWorkPackageStatus` (the whole guard chain). `enterReady` is also used by `propagateDependencyUnblock`, `reopenCancelledWp` and the unclaim branch.
  - *Growth:* §16.3e's PM-surrogate transitions in the deferred orchestrator work call the same tool, and any future transition rule lands in one tested module.
  - It follows `pipeline-start.ts` exactly, including the typed-outcome and throw-to-abort contract.
- **Read-only lookups live below the guard module** (design review, Decisions 2 and 3). A guard module mutates; it is not a lookup library. Each lookup goes to the lowest module that already owns its vocabulary:
  - `terminalAgent(stages)` is `PIPELINE_AGENT_MAP[lastActiveStage(stages)]`. Both parts already live in `pipeline-maps.ts`, the leaf of the utils graph (it imports no other utils module). *Consumers:* `status-transition.ts` (COMPLETE and reopen guards), `evaluateTerminalAction` and `wp-routing.ts`. Placing it there also removes the step 10 → step 7 dependency, so the routing helpers and the guard module can be built in parallel.
  - `evaluateCompletion(wp)` is a read-only predicate with three consumers: the status guard, auto-finalize in `pipeline.ts`, and `evaluateTerminalAction`. Leaving it in `status-transition.ts` would make the engines import the guard module, which is the coupling Decision 2 removes.
  - `evaluateTerminalAction(wp, role)` returns an action payload, so it joins the existing payload builders in `workflow-helpers.ts`. It is not placed in `wp-routing.ts`, which holds only the spec's routing predicates (§14.12, §14.14–§14.16), nor in `workflow-next-action.ts` (1,908 lines).
  - Placing both in `workflow-helpers.ts` is also forced by the import graph: `wp-routing.ts` and `status-transition.ts` import `workflow-helpers.ts`, so a helper there may not import either of them. `evaluateTerminalAction` therefore reads the pending targeted rework through `evaluateCompletion`'s `rework-pending` reason (`wp.rework_requested` present), not through `targetedReworkAgent`. The two are equivalent, because `targetedReworkAgent` is non-null exactly when `rework_requested` is set.
- **`wp-routing.ts` (new module).**
  - *Current consumers:* PM 3d, PM 3b, handoff step 2b, six role engines, the batch path and the finalisation guard.
  - It is a new module rather than more of `workflow-helpers.ts` (617 lines, a mix of constants, maps and payload builders) because these are the spec's routing predicates (§14.12, §14.14–§14.16). Keeping them together keeps the citation map one-to-one with the spec.
- **Per-WP evaluators and a derived batch path.** The batch collector already disagrees with the single path on:
  - rework limits;
  - re-engagement;
  - security-audit and release-engineering FAILs;
  - finalisation.

  Adding REWORK (requested) there by hand would be the seventh copy of a priority the spec deliberately states once (§14.15). Deriving both paths from one evaluator is the only shape in which the batch path cannot drift again.
- **Generalised §14.5a finalisation is in scope.** The P07 change lets a non-Documentation terminal agent complete a WP. Without §14.5a in the engines, that agent is never told to (only auto-finalize covers it), and `next_steps` would keep naming the Documentation agent.
- **Spec v2.10.1 before code.** The user asked for the spec to be final before implementation. Each spec item has an implementation consumer in this plan:

  | Spec item | Consumer |
  |---|---|
  | §10b.1/§10b.2/§15.4 carry v2.10.0 | steps 7 and 8 |
  | BLOCKED → READY guard | step 7 |
  | §12.3c guard 6b | step 8 |
  | §21.1a clear | step 8 |
  | §12.1 auto-finalize | step 8 |
  | §6.5 alias rule and §21.77 | step 5 |
  | §14.16 | step 10 |

  The remaining items (§6.1, §11.1.2 and §21.49 wording) are pure corrections.
- **BLOCKED → READY becomes "PM or system".** §14.1.2 3c and the §16.3e matrix already prescribe the PM transition, and the orchestrator will perform it as a PM surrogate. Keeping "system-only" would make the prescribed repair impossible.
  - Today the code accepts any agent. The change tightens it to the PM. The behaviour change is named in the changelog.
- **Clear `rework_requested` on project reset.** The spec does not cover project reset. A reset restarts the WP's pipeline history (pipelines auto-cancelled), so a pending targeted rework from before the reset is stale by the same reasoning as §21.1a. This is an implementation rule recorded in `constraints-workflow.md`, not a spec rule.
- **Unknown `blocked_by` keys are stripped, as they are on disk today** (design review, Decision 10). Today the input's `.passthrough()` lets unknown keys through, but `updateWorkPackageWithSync` parses the WP with `WorkPackageDetailSchema` and writes the parsed value (`ledger-store.ts` L385–L389), and `BlockerSchema` is in Zod's default strip mode. Unknown keys have therefore never been persisted. Deriving the input from `BlockerSchema` without `.passthrough()` keeps exactly that observable result, so the change carries no behaviour change for callers. Rejecting unknown keys (`.strict()`) was weighed and refused: it would turn calls that succeed today into errors for no stored-data gain, and no in-repo caller builds a `blocked_by` object to show it is safe.
- **The spec patch stays v2.10.1, but its changelog separates the two kinds of change** (design review, Decision 11). The user approved a patch version, and v2.4.1 is the precedent. Guard 6b, the normative alias rule and the BLOCKED → READY tightening are new rules rather than corrections, so the README entry lists them under their own sub-heading. An implementer scanning versions then sees them without reading every corrected section.
- **The §21.10 absent-first-stage case passes vacuously** (the user's choice, the spec default). The guard module documents it with a test.
- **Speculative structure:** none. Every new module, helper and parameter above names its current consumer.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| P08 handling | Merge into this plan | Run P08 first; run P08 after | Both rewrite the same lists. Merging touches each guard once and lets the extracted module start with canonical names only. |
| Where aliases are normalised | Field-level `roleInput()` preprocess on every role-bearing parameter | `isRole()` called inside each guard; normalise in each handler body | Per-guard checks keep nine comparison sites and still store long forms in `assigned_to`. Per-handler normalisation can be forgotten by the next tool. The field-level preprocess has an in-repo precedent (`numericInput`). |
| Which parameters accept aliases | Every role-bearing guard or routing parameter; free-text authorship fields (observation and comment `agent`) left untouched | Only the guards §6.5 lists | The §6.5 note is general, and storing canonical names requires normalising wherever a role is persisted or compared. Authorship text is not a guard. |
| Status guard shape | Pure `applyStatusTransition` module with a typed outcome | Keep inline and patch each rule; class-based state machine | Inline patching leaves 240 untestable lines and a duplicated completion predicate. A class adds lifecycle with no state (insight `f389f9ce`). The module mirrors `pipeline-start.ts`. |
| Completion predicate | One `evaluateCompletion(wp)` used by the status guard, auto-finalize and `evaluateTerminalAction` | Patch auto-finalize separately | Two copies already diverged (auto-finalize checks criteria only). A pending targeted rework must block both paths identically. |
| `terminalAgent` placement | `pipeline-maps.ts`, beside `lastActiveStage` | `status-transition.ts` (original plan); `wp-routing.ts` with the guard importing it | In the guard module, the routing helpers and engines import a mutation module for a lookup and step 10 waits on step 7. In `wp-routing.ts`, the guard depends on a routing module. `pipeline-maps.ts` is the leaf every consumer already depends on (design review, Decision 2). |
| `evaluateCompletion` and `evaluateTerminalAction` placement | `workflow-helpers.ts`, beside the existing payload builders | `wp-routing.ts`; the evaluator module `workflow-next-action.ts`; `evaluateCompletion` kept in `status-transition.ts` | `wp-routing.ts` would mix predicates with payload construction. The evaluator module is already 1,908 lines. Keeping `evaluateCompletion` in the guard module would make every engine import it. `workflow-helpers.ts` sits below both new modules, so no import cycle forms (design review, Decision 3). |
| Unknown `blocked_by` keys | Stripped (Zod default on the derived schema) | Rejected with `.strict()`; kept with `.passthrough()` | Stripping matches what is persisted today, because the validated write already strips them. Rejecting turns today's successful calls into errors. Passthrough keeps a looseness that never reached disk anyway (design review, Decision 10). |
| BLOCKED → READY authority | PM or system (spec v2.10.1) | Keep system-only and rewrite §14.1.2 3c / §16.3e; allow any agent (today's code) | System-only makes the prescribed orphan repair impossible. Any-agent lets a non-owner silently drop a PM-held blocker. |
| Stranded `rework_requested` after stage removal | Reject the removal (§12.3c guard 6b) | Clear `rework_requested` silently on removal; re-validate at unblock and drop the target | Silent clearing discards a recorded routing decision. Rejecting keeps the PM in control and matches guard 6's "refuse, don't mutate" stance. |
| Batch next-action path | Derived from per-WP evaluators | Add the new priority to the existing collector; deprecate batch | Patching keeps a drifted seventh copy. Deprecation removes a documented feature (§14.9). Evaluators make single and batch identical by construction. |
| Stage walk | One `findStageRoute(wp)` helper shared by PM 3d, handoff step 2b and §14.14 | Three local loops | P06 kept two spec sections and accepted the duplication on the spec side, but code duplication has no traceability cost. One helper keeps the three sites aligned. |
| Version of the spec patch | v2.10.1, with the changelog entry separating corrections from new normative rules | v2.11.0 | The user approved a patch. Precedent v2.4.1 combined corrections with implementation-facing rules under a patch version. The separate "New normative rules" sub-heading gives downstream implementers the signal a minor version would have given (design review, Decision 11). |

## Pattern Alignment

- **Follows** pure guard-chain modules with throw-to-abort and typed outcomes — `mcp-server/src/utils/pipeline-start.ts`.
- **Follows** manifest-derived role constants — `mcp-server/src/utils/constants.ts`.
- **Follows** field-level tool-input preprocessing — `numericInput()` in `mcp-server/src/schema/common.ts`, and the outer-object prohibition in `mcp-server/docs/agents/project-manifest/constraints-code-style.md`.
- **Follows** plain-function modules for stateless helpers — insight `f389f9ce`.
- **Follows** spec-first amendments with a README changelog entry and the `spec_version` bump in the same change — `README.md` v2.9.0 / v2.10.0.
- **Follows** helper-algorithm sections `### 14.N \`name\` Algorithm` — `recommendations.md` §14.11–§14.15, for the new §14.16.
- **Follows** edge cases with `**Introduced:**` and `**Related:**` lines — `edge-cases.md` §21.76, for the new §21.77.
- **Follows** root-script logic in `scripts/lib/` with fixture tests in `scripts/tests/` — insight `e832d2f4`, `scripts/lib/insight-validation.js`.
- **Follows** persona edits with a version bump, date and changelog entry — `personas/docs/agents/project-manifest/constraints.md` rule 25.
- **Departs** from per-role engines as self-contained loops (`workflow-next-action.ts`): each loop body becomes an exported per-WP evaluator. The batch path cannot stay consistent with the single path otherwise. The single path's observable behaviour is pinned by characterisation tests before the refactor.
- **Follows** manifest-derived Zod enums in the schema layer — `mcp-server/src/schema/enums.ts`. `PipelineTypeEnum` moves there (step 6) so that `src/schema/` never imports from `src/utils/`.
- **Departs** from the inline `blocked_by` input object with `.passthrough()` (`work-package.ts` L636–L644): the input is derived from `BlockerSchema`, so the stored and accepted shapes are one definition. Unknown keys are stripped, which is what the validated write in `ledger-store.ts` L385–L389 already does to them.
- **Follows** stage-vocabulary helpers in `mcp-server/src/utils/pipeline-maps.ts` (`firstActiveStage`, `lastActiveStage`, "Per §6.2.1: named helper…"), for the new `terminalAgent`.
- **Follows** shared payload builders in `mcp-server/src/utils/workflow-helpers.ts` (`extractStalePipelineAction`, `extractReworkAction`), for `evaluateTerminalAction`, and keeps `workflow-helpers.ts` free of imports from the new modules.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `mcp-server/src/tools/work-package.ts` `updateWorkPackageStatus` | About 240 lines of inline guards with five role lists | Promoted to step 7 | Every guard in it changes; extraction makes each rule unit-testable and mirrors `pipeline-start.ts`. |
| Role checks across six files | Three conventions (hand lists, generated alias list, exact match); long forms persisted | Promoted to step 5 | The source of the P08 asymmetry; one helper plus boundary normalisation removes it. |
| `mcp-server/src/tools/pipeline.ts` auto-finalize | Duplicates the completion predicate without the rework guard | Promoted to step 8 | Must honour `rework_requested`; sharing the predicate prevents a second divergence. |
| "Enter READY" side effects | Scattered over four sites | Promoted to steps 7 and 8 (`enterReady`) | Adding `rework_requested` clearing to four sites by hand would recreate the drift. |
| `blocked_by` input schema (`work-package.ts` L636–L644) | Inline object with `.passthrough()`, cast with `as Blocker` | Promoted to step 6 | `rework_stage` must be typed; one definition stops input and storage drifting. |
| `mcp-server/src/tools/workflow-next-action-batch.ts` `getNextActionsCollector` | Drifted re-implementation of six engines | Promoted to step 11 | The new priority would otherwise be added a seventh time; §14.9 requires identical logic. |
| Role engines in `workflow-next-action.ts` | Monolithic loops with early returns | Promoted to step 11 | Prerequisite for the derived batch path. |
| PM 3d and handoff step 2b | The same stage walk twice; §14.14 needs it a third time | Promoted to step 10 | One helper, three consumers. |
| Finalisation in the Documentation engine only | §14.5a unimplemented; `next_steps` hard-code Documentation | Promoted to step 12 | Required by the generalised COMPLETE guard this plan enables. |
| Spec: `operations.md` §10b.1/§10b.2, `dependencies-and-rework.md` §15.4 | The consolidated algorithms lack every v2.10.0 rule from the §6.2 table, and §10b.2 admits the PM to IN_PROGRESS → COMPLETE against §6.5 | Promoted to step 1 (item 0) | These are the sections implementers code from; step 7 follows them. |
| Spec: BLOCKED → READY contradiction | §6.2/§6.5/§21.21 vs §14.1.2 3c and §16.3e | Promoted to step 1 | The code needs one rule to enforce. |
| Spec: §12.3c can strand `rework_requested` | Stage removal ignores the target fields | Promoted to step 1 (spec) and step 8 (code) | Otherwise a WP can deadlock with finalisation suppressed. |
| Spec: `idle_hours` written twice (§14.1.2 3b and 3d) | P06 QA finding | Promoted to step 1 (§14.16) | The code gets one helper too (step 10). |
| Spec: §6.5 alias note | No rule for where aliases are accepted or how they are stored | Promoted to step 1 | Step 5 needs a normative rule. |
| `mcp-server/tests/utils/pm-role-guard.test.ts` | Pins the old exact-match contract | Promoted to step 5 | The contract changes by design. |
| `mcp-server/src/utils/pipeline-maps.ts` `PIPELINE_TYPES` / `PipelineTypeEnum` | The pipeline-type enum lives in the utils layer, while every other manifest-derived enum lives in `src/schema/enums.ts`. The new schema fields need it, and importing it would create the first schema→utils dependency | Promoted to step 6 | Moves the enum to its layer's home before the schema needs it; the re-export keeps all fifteen importers unchanged. |
| `mcp-server/src/utils/pipeline-maps.ts` `validateActiveStages` | Rules 1–4 and Rule 5 in one body; §14.14 needs Rules 1–4 alone | Promoted to step 10 | `hasPendingRoleAction` must accept legacy Rule 5 chains; a split with an unchanged wrapper is the only shape that serves both callers. |
| `mcp-server/src/tools/workflow-handoff.ts` non-PM handoff functions | Do not consult `rework_requested` | Rejected | Spec §13.1 names only PM step 2b for targeted rework. Non-PM handoff routing follows the engines' actions on the next call. Changing it would exceed v2.10.0 and needs a spec change first. |
| `mcp-server/src/utils/workflow-helpers.ts` size and mix | 617 lines of constants, maps and builders | Rejected (beyond moving nothing out) | New routing predicates go into `wp-routing.ts`; reorganising existing exports would churn many imports with no behaviour gain. The file does gain `evaluateCompletion` and `evaluateTerminalAction` (step 7 and step 12): they are a read-only predicate and a payload builder of the kind it already holds, and the import graph puts them there (Rationale). |
| Spec "common role priorities" section (P06 deferred) | Six engines repeat the priority skeleton in prose | Rejected — kept in Deferred Items | It restructures spec anchors that implementations trace to; the code-side duplication is already removed by step 11. |
| Spec §13.1 step 2b folded into §14.1.2 3d (P06 deferred) | Two spec sections, one walk | Rejected — kept in Deferred Items | Spec boundary change; the code shares the walk anyway (step 10). |

## Detailed Steps

1. **Specification v2.10.1 (first work package).** In `mcp-server/docs/agents/workflow-specification/`:
   0. **Carry v2.10.0 into the consolidated algorithms** (`operations.md` §10b.1 and §10b.2, `dependencies-and-rework.md` §15.4). The §6.2 table is the source; the pseudocode must state the same rules:
      - In `updateWorkPackageStatus` (§10b.1), on every → BLOCKED path (READY, IN_PROGRESS, and the same-state `BLOCKED_HANDLING` branch), call `validateReworkStage` (§21.11) **before** the IN_PROGRESS auto-cancel loop.
      - On BLOCKED → IN_PROGRESS with a `technical` blocker carrying `rework_stage`: set `wp.rework_requested` and append the `HandoffNote` before the "Clear blocker" step. Leave `rework_counts` unchanged.
      - Clear `wp.rework_requested` in the unclaim branch and on BLOCKED → READY.
      - Add `wp.rework_requested` absent to the COMPLETE guards, with the Appendix C "Rework pending" error.
      - **Effective pipelines in the COMPLETE guards:** the last-stage PASS check and the freshness check read effective pipelines only, i.e. excluding `auto_cancelled` (the §14.11 notion), not raw `wp.pipelines`.
        - Add "the COMPLETE guard (§6.2, §10b.1, §21.10)" to the §21.27 list of decisions that exclude auto-cancelled pipelines.
        - Restate the §21.27 principle in one sentence: auto-cancelled pipelines are kept as an audit record of the interruption and never count as evidence for any decision.
        - Keep the §10b.1 "no IN_PROGRESS pipeline on COMPLETE" guard unchanged.
        - User decision, 2026-11-25.
      - In `validateAgentGuard` (§10b.2):
        - the `to == "COMPLETE"` branch admits only `terminalAgent` (the PM case remains the same-state COMPLETE → COMPLETE handled in §10b.1), matching §6.5;
        - the BLOCKED → READY branch admits `"system"` and `PM` (item 2).
      - In `propagateDependencyUnblock` (§15.4), clear `wpDetail.rework_requested` next to `wpDetail.blocked_by = null`.
   1. `state-machines.md` §6.1: the COMPLETE row reads "May be reopened by the PM or the agent owning the WP's last active stage (see §6.2)".
   2. BLOCKED → READY becomes **"Project Manager or system"**.
      - Update the §6.2 row ("System or Project Manager: auto-unblock §15.4, or the PM's orphan repair §14.1.2 3c / §21.20"), the §6.3 summary bullet, the §6.5 table row, §10b.2 (item 0) and the `edge-cases.md` §21.21 last bullet.
      - Name §16.3e's PM-surrogate transition as the headless case.
   3. §6.5 alias rule. Replace the "Implementations should accept…" sentence with a normative note:
      - every role-bearing parameter that participates in a guard, routing or storage accepts the canonical role name (§4) or the canonical name followed by `" Agent"`, case-sensitive;
      - implementations normalise to the canonical name before evaluating any guard and before persisting it (e.g. `assigned_to`);
      - free-text authorship fields are not role parameters;
      - "system" is never a valid external value.

      Add new `edge-cases.md` §21.77 "Role Name Aliases" (`**Introduced:** spec v2.10.1`, `**Related:**` §4, §6.5, §10.1, §11.1.2, §12.4).
   4. `operations.md` §12.3c:
      - Add **Guard 6b**: reject when a removed stage equals `wp.rework_requested` or `wp.blocked_by.rework_stage`. The error names the field and the recovery: start the requested rework, or re-block without the target first.
      - Add the guard-table row and the rationale. Guard 6 already protects every stage that has run; the gap is a never-run stage inserted ahead of passed stages (§21.75), named as a target and then removed. `targetedReworkAgent` would then route to a stage whose start is refused, finalisation stays suppressed, and §14.14 still reports `pending` (the stage has an owner), so the WP idles without an integrity signal.
      - Mention 6b in `edge-cases.md` §21.75.
   5. `edge-cases.md` §21.1a side-effect list and `dependencies-and-rework.md` §16.3d: `rework_requested` is cleared on reopen, whichever status (READY or BLOCKED) results.
      - The READY outcome is arguably already covered by §3.3's "every transition to READY".
      - The BLOCKED outcome is not. A WP cancelled with a pending targeted rework, reopened to BLOCKED and then manually unblocked to IN_PROGRESS would carry the stale request.
      - Narrow, but §21.1a already lists `rework_counts` as cleared, and this is the matching field.
   6. `operations.md` §12.1: specify the terminal-stage auto-finalize that the implementation already performs.
      - It runs when the agent owning the WP's last active stage completes that stage with PASS (not under PM override), all criteria are met after the updates are applied, and `rework_requested` is absent.
      - Otherwise the WP stays IN_PROGRESS and the response names the reason.
      - Cite it from §6.2.1 and correct the §21.75 reference.
   7. `operations.md` §11.1.2: replace the "Owner continues" bullet with the brief's full wording (`docs/agents/projects/revise-specification.md` L199). Keep the existing "No new guard is needed…" sentence.
   8. `edge-cases.md` §21.49: remove "(e.g., re-claiming an abandoned WP)". The PM-claim sentence keeps its override-pattern reference.
   9. `recommendations.md`:
      - Add **new §14.16 `wpIdleHours` Algorithm**: hours since `mostRecentEffectivePipeline(wp).completed_at`, else `wpClaimedDuration(wp)` in hours, with a "Used by: §14.1.2 3b, 3d" line.
      - The §14.1.2 3d and 3b pseudocode call `wpIdleHours(wp)` instead of restating the expression, and the 3d notes cite §14.16.
   10. `walkthrough.md`:
       - Appendix C gains `Update Status | BLOCKED → READY not permitted` (non-PM caller) and `Update Pipeline Stages | Rework target removed` (guard 6b).
       - Appendix B `REPAIR_ORPHAN_BLOCKED` names the PM transition to READY.
   11. `README.md`:
       - Set `**Version:** 2.10.1` and `**Date:**` to the run date.
       - Add a `### v2.10.1 - …` changelog entry naming every touched section (§6.1, §6.2, §6.3, §6.5, §10b.1, §10b.2, §11.1.2, §12.1, §12.3c, §14.1.2, §14.16, §15.4, §16.3d, §21.1a, §21.21, §21.27, §21.49, §21.75, §21.77, Appendices B–C) and stating that no ledger migration is needed. The entry states plainly that §10b.1/§10b.2/§15.4 complete v2.10.0, which had updated only the §6.2 table.
       - The entry groups its bullets under two bold sub-headings (design review, Decision 11):
         - **Corrections and completions:** §10b.1/§10b.2/§15.4 carrying v2.10.0, the §10b.2 PM-on-COMPLETE fix, §6.1, §11.1.2, §21.49, §14.16 (de-duplication of `idle_hours`), §21.27, §12.1 (specifying behaviour the implementation already has), §21.1a/§16.3d.
         - **New normative rules:** BLOCKED → READY tightened to "PM or system", the §6.5 alias rule with §21.77, and §12.3c guard 6b. Each bullet names what an implementation must now enforce.
       - Add no TOC rows (the existing per-document rows cover them).
   12. `shared/workflow-manifest.json`: `spec_version` `"2.10.1"`. No other field changes.
   13. Changelogs: one `Docs:` bullet in the open `mcp-server/changelog.md` WIP entry and one in the root `changelog.md` WIP entry. Where the user has released those versions before the run, open the next WIP version per the Changelog Convention.
   14. Run an anchor sweep over the spec directory (the step 2 script when it already exists, otherwise a throwaway script in the session scratch directory). On 2026-11-25 the spec had zero unresolved anchors across about 200 links, so any finding was introduced by this step and is fixed here.

2. **Spec anchor-check script (process item; no dependency).**
   - New `scripts/lib/spec-anchors.js` (pure: slugify headings with GitHub rules, extract `](file.md#anchor)` and `](#anchor)` links, return unresolved links).
   - New `scripts/check-spec-anchors.js`: CLI over a directory, default `mcp-server/docs/agents/workflow-specification/`; exits 1 and lists unresolved links. Node-only, no shell utilities (Cross-Platform Policy).
   - New `scripts/tests/spec-anchors.test.js` with fixtures: resolving and broken in-file links, cross-file links, duplicate-heading suffixes (`-1`), backticks and punctuation in headings.
   - Add the check to the hub `docs/agents/project-manifest/development-commands.md` "Workflow logic" row of Verification by Change Type.
   - Document the script in hub `docs/agents/project-manifest/root-tooling.md` and the root `README.md`.

3. **Exit-gate baseline relaxation for documentation-only gates (process item; no dependency).** In `personas/ledger-support/src/content/ledger-wp-decomposer.md`, add to the "No new failures against a recorded baseline" bullet (L152) a **documentation-only exception**:
   - The exception applies when every WP the gate covers changes only Markdown, changelogs or version fields, and the gate commands contain no test that the changed files can break apart from parity tests that the gate names explicitly.
   - The gate may then read "all listed commands exit 0" and skip the baseline worktree.
   - The WP Notes must state that the exception was applied.

   Mirror the wording in the matching checklist line (L295) and quality-table row 8 (L190). Bump `personas/ledger-support/src/meta/ledger-wp-decomposer.yaml` version, date and changelog per rule 25, add a `personas/changelog.md` WIP bullet, and run the persona build and `--check`.

4. **Characterisation tests before refactoring** (`mcp-server/tests/tools/`). Audit `work-package.test.ts`, `cancelled-status.test.ts`, `claim-guard.test.ts`, `workflow-next-action.test.ts`, `workflow-batch-actions.test.ts` and `workflow-handoff.test.ts`, and add the missing cases that pin behaviour **this plan keeps**:
   - transition validity;
   - the READY → IN_PROGRESS redirect;
   - → CANCELLED PM-only;
   - the BLOCKED requires-blocker rule;
   - IN_PROGRESS → READY guards and assignment clearing;
   - auto-cancel on → BLOCKED and → CANCELLED;
   - reopen side effects (revision, `rework_counts`, synthesis invalidation, cascade);
   - `pending_work_packages` arithmetic;
   - a `blocked_by` with an unknown extra key is accepted and the key is not stored (step 6 keeps this);
   - for each role engine, one case per existing priority on the single-action path.

   Record in the pipeline summary which existing assertions encode behaviour this plan **changes**. Those are updated in the step that changes them, never silently.

5. **Role identity (merged P08).**
   - New `mcp-server/src/utils/role-identity.ts` with:
     - `canonicalRoleName(input: string): AgentRole | null`, which accepts a canonical name or `"<canonical> Agent"`, derived from `AGENT_ROLES`;
     - `isRole(input, role): boolean`;
     - `roleInput()`, a field-level `z.preprocess` that rewrites a recognised long form to the canonical name and passes every other value through unchanged, so existing guards keep producing their specific errors.
   - Apply `roleInput()` to:
     - `agent` in `ClaimWorkPackageSchema` (`work-package.ts` L485) and `UpdateWorkPackageStatusSchema` (L633);
     - `agent_role` in `begin-work.ts` L31, `pipeline.ts` L134 (start) and L270 (complete), `project-lifecycle.ts` L807, and `work-package-admin.ts` L55, L175, L327 and L454 (`CancelPipelineSchema`, L616, has no role parameter);
     - `current_agent` in `workflow-handoff.ts` L82, and `agent_role` in `workflow-next-action.ts` L72.
   - Leave `observations.ts` L120 and comment authorship fields unchanged.
   - Simplify the role checks:
     - `requirePmRole()` uses `isRole(agentRole, 'Project Manager')`.
     - `CLAIMABLE_ROLES` keeps the canonical names only.
     - The claim override (`work-package.ts` L550), `pipeline-start.ts` L86, `pipeline.ts` L368 and `project-lifecycle.ts` L843 compare canonical values.
   - Update `mcp-server/tests/utils/pm-role-guard.test.ts`: `'Project Manager Agent'` is now accepted, and `'project manager'`, `''` and `'system'` are still rejected.
   - Update the long-form usages in the existing tests (listed in `research-brief.md`, Area: Role Identity and Aliases) only where an assertion now changes.

6. **Data model.**
   - **Move the pipeline-type vocabulary to the schema layer first.** Move `PIPELINE_TYPES`, `PipelineTypeEnum` and `PipelineType` from `mcp-server/src/utils/pipeline-maps.ts` (L43–L57) to `mcp-server/src/schema/enums.ts`. That module already holds every other manifest-derived enum (`WorkPackageStatus`, `PipelineStatus`, `BlockerType`) and already imports `workflowManifest`. Keep the docblocks.
     - `pipeline-maps.ts` imports them from `enums.ts` and re-exports them, so the twelve existing source importers and three test files keep their import path. The re-export is the pipeline-vocabulary hub's public surface, not a compatibility shim; document it in the `pipeline-maps.ts` docblock.
     - Result: `src/schema/` keeps importing nothing from `src/utils/`.
   - **Add `terminalAgent` to `pipeline-maps.ts`** (design review, Decision 2). New export `terminalAgent(stages?: readonly PipelineType[] | null): string`, returning `PIPELINE_AGENT_MAP[lastActiveStage(stages)]`, directly after `lastActiveStage`. It takes the same argument and has the same default-chain fallback, with a docblock citing §6.2.1 ("the agent owning the WP's last active stage"). Callers pass `wp.active_pipeline_stages`. Every later step that needs the terminal agent imports it from here: `status-transition.ts` (step 7), `evaluateTerminalAction` (step 12) and `wp-routing.ts` (step 10) where it needs it.
   - In `mcp-server/src/schema/work-package.ts`, import `PipelineTypeEnum` from `./enums.js` alongside the existing enums:
     - `BlockerSchema` gains `rework_stage: PipelineTypeEnum.optional()`.
     - `WorkPackageDetailSchema` gains `rework_requested: PipelineTypeEnum.optional()`.
   - The `blocked_by` input of `UpdateWorkPackageStatusSchema` is derived from `BlockerSchema`. Describe `rework_stage` as "technical blockers only: the earlier active stage that must redo its work; validated per spec §21.11".
   - **Unknown keys are stripped** (design review, Decision 10; decided here, not left to the run). The derived input has no `.passthrough()` and no `.strict()`, so Zod's default strip mode drops unknown keys at the tool boundary. This equals today's persisted result: the validated write (`mcp-server/src/storage/ledger-store.ts` L385–L389) parses with `WorkPackageDetailSchema`, whose `blocked_by` is the strip-mode `BlockerSchema`, so unknown keys never reached disk. Callers see no behaviour change.
     - Pin it with a test (Test Plan): a status update with an extra `blocked_by` key succeeds and stores no such key, both before and after the change. The before half is part of step 4's characterisation tests.
     - State the rule in `constraints-workflow.md` (step 17) and in the `blocked_by` parameter help (step 15): "unknown keys are ignored".
   - Replace the `as Blocker` casts with the parsed value.

7. **Status-transition module.** New `mcp-server/src/utils/status-transition.ts`. The design:
   - **Inputs and outcome:** `applyStatusTransition({ wp, root, workPackageId, newStatus, agent, blockedBy }): StatusTransitionOutcome`, mutating in place and throwing to abort.
   - **Exported from the guard module:**
     - `validateReworkStage(wp, blocker)`, which follows the §21.11 pseudocode with a snapshot copy of the pipelines;
     - `enterReady(wp, root)`, which clears `blocked_by`, `assigned_to` (where the transition requires it) and `rework_requested`, and syncs the summary.
   - **Shared completion predicate, in `mcp-server/src/utils/workflow-helpers.ts`** (design review, Decisions 2 and 3; see Rationale): new export `evaluateCompletion(wp)`.
     - It returns `{ ok: true } | { ok: false, failures: CompletionFailure[] }`, where each `CompletionFailure` is `{ reason: 'criteria' | 'terminal-not-pass' | 'stale' | 'rework-pending', detail }`.
     - It reports **every** failing reason, in that fixed order. The order matches today's status guard, which checks criteria (`work-package.ts` L778–L786) before freshness (L835–L857). Callers choose which failure to act on, so the guard keeps today's first error message and `evaluateTerminalAction` can tell "rework pending" apart from "criteria unmet" when both hold.
     - The criteria part reuses `canCompleteWorkPackage` (`mcp-server/src/schema/validators.ts` L114); `workflow-helpers.ts` already imports from that module. The terminal-stage part uses `terminalAgent`'s stage, `lastActiveStage` and `firstActiveStage` from `pipeline-maps.ts`, reading effective (non-auto-cancelled) pipelines only.
     - It imports nothing from `status-transition.ts` or `wp-routing.ts`.
   - `status-transition.ts` imports `terminalAgent` from `pipeline-maps.ts` and `evaluateCompletion` from `workflow-helpers.ts`. It does not re-export them.
   - **`updateWorkPackageStatus`** calls it inside the existing `updateWorkPackageWithSync` and keeps the post-write cascades.
   - **Rules to implement**, each with the spec citation in a code comment:
     - **IN_PROGRESS → COMPLETE**, following §10b.1 as amended in step 1:
       - the caller must be `terminalAgent(wp.active_pipeline_stages)` (§6.5);
       - all criteria met;
       - the most recent **effective** (non-auto-cancelled) pipeline of the last active stage is PASS;
       - that PASS post-dates the most recent effective first-active-stage start (vacuous when the stages are the same or when no effective first-stage pipeline exists, §21.10 default). Today's code already excludes auto-cancelled pipelines here, so this is unchanged;
       - no pipeline is IN_PROGRESS (§10b.1 guard; not enforced by today's code, so a behaviour change listed in the pipeline summary);
       - `rework_requested` absent, refused with the Appendix C "Rework pending" message.
       - The criteria, last-stage PASS, freshness and rework conditions come from `evaluateCompletion`. The guard throws on its first failure, so the criteria message stays first when several fail.
     - **COMPLETE → COMPLETE:** identity check only (terminal agent or PM); no field changes.
     - **COMPLETE → IN_PROGRESS:** PM or terminal agent. The existing side effects are unchanged.
     - **BLOCKED → BLOCKED:** PM or assignee. A `dependency` blocker may be replaced by a non-dependency blocker only by the PM.
     - **BLOCKED → READY:** PM only through this tool (spec v2.10.1). Applies `enterReady`.
     - **Every → BLOCKED** (READY, IN_PROGRESS, BLOCKED): `validateReworkStage` runs before `autoCancelActivePipelines`. The error uses the Appendix C "Invalid rework_stage" condition and names which §21.76 case failed.
     - **BLOCKED → IN_PROGRESS:** when `blocked_by.type === 'technical'` and `rework_stage` is set, set `wp.rework_requested` and append a `HandoffNote` (`from_agent`: the caller's canonical role; `to_agent`: `PIPELINE_AGENT_MAP[rework_stage]`; `notes`: the blocker description) before clearing `blocked_by`. No rework-count change.
     - **IN_PROGRESS → READY:** existing guards, plus `enterReady`.
   - Update the `agent` parameter description (`work-package.ts` L635) and the error texts that name the Documentation agent.
   - Unit tests in a new `mcp-server/tests/utils/status-transition.test.ts`, and `evaluateCompletion` cases in the existing `mcp-server/tests/utils/workflow-helpers.test.ts`. Update existing assertions only where the behaviour changes, noting each one.

8. **Other status-mutating paths.**
   - `propagateDependencyUnblock` (`work-package.ts` L1037): BLOCKED → READY uses `enterReady`, so `rework_requested` is cleared.
   - `reopenCancelledWp` (`work-package-admin.ts` L203–L235): clear `rework_requested` for both outcomes (§21.1a v2.10.1).
   - `updatePipelineStages` (same file): add guard 6b after the existing removal guard, with the spec error text.
   - `project-reset.ts` L402–L440: clear `rework_requested` on the `reset` action.
   - `completePipeline` auto-finalize (`pipeline.ts` L494–L523): use `evaluateCompletion` (imported from `workflow-helpers.ts`). When its failures include `rework-pending`, do not finalise, and add a response note naming the pending rework stage and its owner (`targetedReworkAgent`, imported from `wp-routing.ts`). The criteria-unmet message is unchanged and still appears when criteria are also unmet.

9. **Targeted rework at pipeline start.** In `mcp-server/src/utils/pipeline-start.ts`:
   - Define `isTargetedRework = wp.rework_requested === type`. The branch becomes `isDirectRework || isDownstreamRework || isTargetedRework`, with exactly one increment.
   - After the pipeline is appended (never on a throw or a `tripped` outcome), clear `wp.rework_requested` when it equals `type`.
   - Update the module docblock's guard list. Both `ledger_start_pipeline` and `ledger_begin_work` inherit the change.

10. **Routing helpers.** New `mcp-server/src/utils/wp-routing.ts` with:
    - `targetedReworkAgent(wp)` (§14.15);
    - `findStageRoute(wp)`, the stage walk with the FAIL, IN_PROGRESS and upstream-IN_PROGRESS guards, returning `{ stage, agent } | { blockedBy: 'fail' | 'in-progress' | 'upstream' } | { allPassed: true }`;
    - `hasPendingRoleAction(wp)` (§14.14: Rules 1–4 via the structural part of `validateActiveStages`, where Rule 5 must be excluded; `rework_requested`; then the walk with `resolveFailAgent`; returns `{ pending, reason? }`);
    - `wpClaimedDurationMs(wp, root)` (§14.12, including both fallbacks);
    - `wpIdleHours(wp, root)` (§14.16).

    `wp-routing.ts` imports from `pipeline-maps.ts` (including `terminalAgent`, step 6) and `workflow-helpers.ts` only; it never imports `status-transition.ts` (design review, Decision 2).

    `validateActiveStages` (`mcp-server/src/utils/pipeline-maps.ts` L460) runs Rules 1–4 and then Rule 5 (`findFailRoutingGaps`, L512) in one body, so it cannot run Rules 1–4 alone. Split it: extract Rules 1–4 into a new exported `validateActiveStagesStructure(stages)` with the same `{ errors, warnings }` result, and have `validateActiveStages` call it and then run Rule 5 only when the structural part returned no errors. `validateActiveStages`' signature, messages and result stay unchanged, and its existing tests in `mcp-server/tests/utils/pipeline-maps.test.ts` must pass untouched. Unit tests go in a new `mcp-server/tests/utils/wp-routing.test.ts`.

11. **Engines as per-WP evaluators.** In `workflow-next-action.ts`:
    - Convert each role engine's loop body into an exported `evaluate<Role>ForWp(wpDetail, ctx)` that returns a payload object or `null`. The existing `get<Role>Action` functions return the first non-null result in the same WP order.
    - Rebuild `getNextActionsCollector` (`workflow-next-action-batch.ts`) on the same evaluators, collecting up to `limit`, and delete the simplified re-implementation.
    - `buildBatchNextSteps` stays for actions whose evaluator payload lacks `next_steps`.
    - The step 4 characterisation tests must pass unchanged on the single path.
    - Batch-output changes are expected wherever the old collector diverged from §14.9. List each in `workflow-batch-actions.test.ts`, with the spec priority that now applies.

12. **Role-engine behaviour (spec v2.10.0 and §14.5a).** In each of the six evaluators:
    - Insert **REWORK (requested)** after CONTINUE_PIPELINE: when `targetedReworkAgent(wp)` equals the role, return `REWORK` with reason "targeted rework", `pipeline_type: wp.rework_requested` and the handoff notes addressed to the role.
    - Add a shared `evaluateTerminalAction(wp, role)` in `mcp-server/src/utils/workflow-helpers.ts`, beside `extractStalePipelineAction` and `extractReworkAction` (design review, Decision 3; see Rationale). It implements §14.5 priorities 5/5b generalised by §14.5a, built on `evaluateCompletion` (step 7):
      - It applies only when `terminalAgent(wp.active_pipeline_stages) === role` and the failures include neither `terminal-not-pass` nor `stale`. Otherwise it returns `null`.
      - It returns `null` while the failures include `rework-pending`, whether or not criteria are also unmet.
      - It returns UPDATE_CRITERIA when the only failure is `criteria`.
      - It returns FINALIZE_WP when `evaluateCompletion` is `ok`.
      - It imports nothing from `wp-routing.ts` or `status-transition.ts`; the `rework-pending` failure stands in for `targetedReworkAgent(wp) !== null`, which is equivalent.
      - Unit tests go in `mcp-server/tests/utils/workflow-helpers.test.ts`.
    - Every engine calls it at its terminal priority. The Documentation engine's current P5/P5b are replaced by it.
    - `next_steps` and `buildBatchNextSteps` name the terminal agent rather than "Documentation". The UPDATE_CRITERIA guidance recommends a `technical` blocker with `rework_stage` for code-level gaps (§14.5 5b).

13. **PM engine (spec v2.10.0).** In `getProjectManagerAction`:
    - Order the priorities 1, 2, 3, 3c, 3d, 3b.
    - **3d:** for each eligible WP, route a targeted rework first (`ROUTE_PIPELINE_AGENT`, `pipeline_type: wp.rework_requested`, `next_agent`, reason "targeted rework"), otherwise `findStageRoute`. Every 3d payload carries `idle_hours` (`wpIdleHours`).
    - **3b:** IN_PROGRESS with no IN_PROGRESS pipeline, idle beyond `STALE_PIPELINE_HOURS`, claimed for at least `STALE_PIPELINE_HOURS` (`wpClaimedDurationMs`), and `hasPendingRoleAction(wp).pending === false`. The payload carries `assigned_to`, `idle_hours` and `integrity_reason`.
    - Update the `REVIEW_ABANDONED` `next_steps` in `buildBatchNextSteps` and the single path: repair the active stages via `ledger_update_pipeline_stages`, or cancel. Do not "cancel the abandoned pipeline".

14. **PM handoff step 2b.** In `getProjectManagerHandoff` (`workflow-handoff.ts` L524–L572):
    - Route a WP whose `targetedReworkAgent(wp)` is non-null to that agent first (reason names the targeted rework).
    - Then use `findStageRoute(wp)` in place of the local loop.
    - Update the docblock (L465–L478).

15. **Tool help text.** In `mcp-server/src/tools/help-content.ts`:
    - Rewrite L424 and the L430–L436 example: COMPLETE by the last-active-stage agent, with an example for a default WP and a note for verification-only chains.
    - Add `blocked_by.rework_stage` to the status-update parameters, with one example of a targeted technical blocker, and state that unknown `blocked_by` keys are ignored (step 6).
    - Document the BLOCKED → READY PM rule, the alias acceptance, `rework_requested` on the WP and `idle_hours` / `integrity_reason` on the PM actions.
    - Update the `ledger_update_pipeline_stages` help for guard 6b.

    `mcp-server/tests/tools/help-content-coverage.test.ts` must stay green.

16. **Persona sentences that state the changed guards.**
    - `personas/ledger/src/content/3-developer.md` L129 and `personas/ledger/src/content/5-security-auditor.md` L209: "only the agent owning the WP's last active stage marks it complete (normally via auto-finalize)".
    - `personas/ledger-support/src/content/ledger-doctor.md` L380–L396: "COMPLETE → IN_PROGRESS (PM or terminal-stage agent…)" stays. "BLOCKED → READY" reads "(auto-unblock when dep completes, or PM orphan repair)".
    - Bump the version, date and changelog in `personas/ledger/src/meta/3-developer.yaml`, `personas/ledger/src/meta/5-security-auditor.yaml` and `personas/ledger-support/src/meta/ledger-doctor.yaml`, and add one `personas/changelog.md` WIP bullet.
    - Run `node scripts/build-personas.js` and the `--check`.
    - Recommending `rework_stage` in persona guidance is out of scope (Deferred Items).

17. **Manifests and changelogs.**
    - `mcp-server/docs/agents/project-manifest/constraints-workflow.md`:
      - Replace "Only the Documentation Agent Can Set COMPLETE" (L67) and "Reopening a COMPLETE Work Package Requires PM or Documentation" (L167) with last-active-stage rules.
      - Rewrite "→ COMPLETE Freshness Check" (L153) to first and last active stages.
      - Extend "BLOCKED → BLOCKED Replaces the Blocker with Guards" (L123) with the PM exception, `rework_stage` validation, and the rule that unknown `blocked_by` keys are stripped at the tool boundary (step 6).
      - Add new entries:
        - "Targeted Technical Blockers (`rework_stage` / `rework_requested`)", covering validation order, set, clear on READY, reopen and reset, counting at start, and the finalisation guard;
        - "BLOCKED → READY Is PM or System Only";
        - "Role Names Are Normalised at the Tool Boundary";
        - "Stage Removal Refuses a Pending Rework Target".
      - Update "Auto-Finalize on Terminal-Stage Pipeline PASS" (L79), "Only CLAIMABLE_ROLES Can Claim" (L210), "`active_pipeline_stages` Mutation: PM-Only, Guarded" (L416), "Rework Count Increments on Pipeline Retry" (L483) and "PM Handoff Detects Pending Pipeline Stages" (L595).
    - `api-surface.md`:
      - `ledger_update_work_package_status` (L290–L327);
      - `ledger_update_pipeline_stages`;
      - `ledger_complete_pipeline` (auto-finalize);
      - `ledger_get_next_action` payload fields (`idle_hours`, `integrity_reason`, targeted REWORK and ROUTE_PIPELINE_AGENT, generalised FINALIZE_WP);
      - the new modules `role-identity.ts`, `status-transition.ts` and `wp-routing.ts`, and the evaluator exports;
      - the new exports `terminalAgent` (`pipeline-maps.ts`) and `evaluateCompletion` / `evaluateTerminalAction` (`workflow-helpers.ts`), with the one-way dependency direction between the utils modules (Approach 3).
    - `data-flows.md`: the status-update flow (L383+), the batch next-action flow, and the targeted-blocker lifecycle as a new flow.
    - `file-tree.md`: the three new `src/utils/` modules and the new test files.
    - `constraints-testing.md`: one entry stating that single and batch next-action paths share evaluators and must be tested through both.
    - `mcp-server/changelog.md` (open WIP entry): `Tools:` bullets for:
      - the generalised COMPLETE and reopen guards;
      - the PM `dependency`-blocker exception;
      - BLOCKED → READY PM-only;
      - role aliases normalised;
      - targeted technical blockers;
      - abandoned detection after routing with `idle_hours`;
      - generalised FINALIZE_WP;
      - batch next-actions sharing the single-action logic.
    - Root `changelog.md`: one `MCP:` summary bullet and one `Scripts:` bullet (anchor check).

18. **Exit gate.** Covering steps 1–17, on the final authoring WP:
    - **Gate commands:**
      - `cd mcp-server && npm run build`;
      - `cd mcp-server && npx tsc --noEmit`;
      - `cd mcp-server && npm test`;
      - `cd mcp-server && npm run check:roles`;
      - `node scripts/validate-workflow-manifest.js`;
      - `node scripts/check-version-sync.js`;
      - `npm test` (workspace root);
      - `node scripts/check-spec-anchors.js`;
      - `node scripts/build-personas.js --check`.
    - **Baseline:** these code-bearing steps are not documentation-only, so the baseline is the result of the same commands at the run's base commit, run in a temporary git worktree. The pass criterion is no new failures against that baseline.
    - **Exceptions:** the anchor check (new in step 2; expected to pass outright after step 1's fixes) and the behaviour assertions the plan changes on purpose (listed per step).

## Dependencies

- Step 1 has no dependency and is the first work package. Steps 4–17 depend on it.
- Steps 2 and 3 have no dependency. Step 1 uses the step 2 script when it already exists.
- Step 5 depends on step 4 (characterisation first).
- Step 6 depends on step 1.
- Step 7 depends on steps 4, 5 and 6.
- Step 8 depends on step 7 (`enterReady`, `evaluateCompletion`) and step 10 (`targetedReworkAgent` for the auto-finalize note).
- Step 9 depends on step 6.
- Step 10 depends on step 6 only (`terminalAgent` now lives in `pipeline-maps.ts`; design review, Decision 2). Steps 7 and 10 can run in parallel.
- Step 11 depends on step 4.
- Step 12 depends on steps 7 (`evaluateCompletion`), 9, 10 and 11.
- Step 13 depends on steps 10 and 11.
- Step 14 depends on step 10.
- Step 15 depends on steps 5, 7, 8, 12 and 13.
- Step 16 depends on step 7.
- Step 17 depends on steps 2 and 5–16.
- Step 18 depends on all steps.

## Required Components

- `mcp-server/docs/agents/workflow-specification/{state-machines,operations,recommendations,dependencies-and-rework,edge-cases,walkthrough,README}.md` (modified)
- `shared/workflow-manifest.json` (modified; `spec_version` only)
- `scripts/lib/spec-anchors.js` (**new**), `scripts/check-spec-anchors.js` (**new**), `scripts/tests/spec-anchors.test.js` (**new**)
- `mcp-server/src/utils/role-identity.ts` (**new**), `mcp-server/src/utils/status-transition.ts` (**new**), `mcp-server/src/utils/wp-routing.ts` (**new**)
- `mcp-server/src/utils/pm-role-guard.ts`, `mcp-server/src/utils/pipeline-start.ts`, `mcp-server/src/utils/pipeline-maps.ts` (enum move with re-export and new `terminalAgent`, step 6; Rules 1–4 split, step 10), `mcp-server/src/utils/workflow-helpers.ts` (new `evaluateCompletion`, step 7; new `evaluateTerminalAction`, step 12), `mcp-server/src/utils/project-reset.ts` (modified)
- `mcp-server/src/schema/enums.ts`, `mcp-server/src/schema/work-package.ts` (modified)
- `mcp-server/src/tools/{work-package,work-package-admin,pipeline,begin-work,project-lifecycle,workflow-next-action,workflow-next-action-batch,workflow-handoff,help-content}.ts` (modified)
- `mcp-server/tests/utils/status-transition.test.ts` (**new**), `mcp-server/tests/utils/wp-routing.test.ts` (**new**), `mcp-server/tests/utils/role-identity.test.ts` (**new**), and the existing test files named in the Test Plan (modified)
- `personas/ledger/src/content/3-developer.md`, `personas/ledger/src/content/5-security-auditor.md`, `personas/ledger-support/src/content/ledger-doctor.md`, `personas/ledger-support/src/content/ledger-wp-decomposer.md` and their `src/meta/*.yaml` (modified)
- `mcp-server/docs/agents/project-manifest/{constraints-workflow,api-surface,data-flows,file-tree,constraints-testing}.md`, hub `docs/agents/project-manifest/{development-commands,root-tooling}.md`, root `README.md` (modified)
- `mcp-server/changelog.md`, `changelog.md`, `personas/changelog.md` (modified)

## Assumptions

- Spec v2.10.0 (`README.md` L5) is the current version when the run starts, and the P06 synthesis's v2.10.0 content is final.
- The open WIP changelog entries (`mcp-server` v2.14.0, root v2.17.0, personas v3.40.0) may or may not have been released by the user before the run. Step 1.13 and step 17 add to whichever WIP entry is open, per the Changelog Convention.
- No external caller relies on sending a long-form role and getting it stored verbatim. `research-brief.md` records that no persona, orchestrator or root-script source sends one.
- No caller other than the PM legitimately uses BLOCKED → READY. The orchestrator only cancels via `_PM_ROLE` today (`orchestrator/src/supervisor.py` L169–L174), and §16.3e's future surrogate call uses the PM role.
- The persona build (`node scripts/build-personas.js`) runs in this workspace (DEV), as for previous persona changes.

## Constraints

- Spec first: no code step changes behaviour that step 1 has not specified.
- No new action names. Targeted rework reuses `REWORK` (roles) and `ROUTE_PIPELINE_AGENT` (PM). The new payload fields are `idle_hours` and `integrity_reason`.
- Effects (`z.preprocess`) only at field level on tool schemas (`constraints-code-style.md`).
- The §21.11 validation runs on a snapshot taken before any transition side effect.
- Utils dependencies point one way: `pipeline-maps.ts` ← `workflow-helpers.ts` ← {`wp-routing.ts`, `status-transition.ts`}. Only tool modules import `status-transition.ts`, and `workflow-helpers.ts` imports neither new module.
- `rework_requested` is cleared only by: pipeline creation of that type, any transition to READY, reopen-cancelled, project reset.
- Root scripts are Node-only (Cross-Platform Policy).
- Changelog lines ≤ 100 characters after unwrapping (insight `3f54a7a7`), category-prefixed, in the open WIP entry.
- The live Ledger server runs from the STABLE workspace. This plan runs in DEV (`live-workspace.md`).

## Out of Scope

- **Orchestrator:**
  - the §16.3e matrix (fatal stops, the automatic targeted unblock, the `REPAIR_ORPHAN_BLOCKED` surrogate call);
  - the resume-time §21.68 sweep;
  - the dispatch-progress counter;
  - `MAX_DISPATCHES_WITHOUT_PROGRESS` with its `shared/workflow-manifest.json` constant, schema and validator;
  - `orchestrator/docs/supervisor-routing.md`.
- **Persona guidance recommending `rework_stage`** (Documentation, Release Engineer) and the Ledger Doctor Repair 10 ladder.
- **GUI display** of `rework_stage` / `rework_requested` (`mcp-server/gui/`).
- **Non-PM handoff functions** consulting `rework_requested` (not specified in §13.1).
- **The cross-dispatch deadlock** recorded in insight `613eb471`.
- **Spec structure:** a shared "common role priorities" section; folding §13.1 step 2b into §14.1.2 3d.
- **The `MAX_HANDOFF_DEPTH` 50 vs 100 divergence** (spec Appendix A vs manifest) — stub plan `docs/agents/plans/2026-11-25-handoff-depth-ceiling/`.
- **Releasing** any WIP changelog entry.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Commit the changes (Git Committer) | After the run | Agents in this workflow do not run git write operations. |
| 2 | Release the open WIP changelog entries (mcp, root, personas) | After the run | Releases belong to the user. |
| 3 | Ask the Ledger Knowledge Curator to reconcile `53454e24-4329-4946-ab9f-3b94cd682f17` (still describes the removed CTX tooling; flagged by P06) | After the run | Insight mutation belongs to the Curator, and the request is the user's to make. |
| 4 | Commission the orchestrator §16.3e follow-up plan and the persona `rework_stage` guidance plan from Deferred Items | After the run | Starting a planning cycle is the user's call. |
| 5 | Restart the STABLE Ledger server after integrating this branch | After the run | The live server is operated by the user (`live-workspace.md`). |

## Acceptance Criteria

- AC-01: Spec README `**Version:**` reads 2.10.1. The v2.10.1 changelog entry names every touched section and lists guard 6b, the alias rule and the BLOCKED → READY tightening under a "New normative rules" sub-heading, apart from the corrections. `shared/workflow-manifest.json` `spec_version` is `"2.10.1"`, with no other manifest field changed.
- AC-02: The spec states BLOCKED → READY as "PM or system" consistently in §6.2, §6.3, §6.5, §10b.2 and §21.21, consistent with §14.1.2 3c and §16.3e.
- AC-02b: §10b.1, §10b.2 and §15.4 carry every v2.10.0 rule of the §6.2 table: `rework_stage` validation before auto-cancel on all three → BLOCKED paths, setting `rework_requested` plus the handoff note on targeted unblock, clearing on both → READY paths, and the COMPLETE refusal while it is set. `validateAgentGuard` no longer admits the PM for IN_PROGRESS → COMPLETE. The §10b.1 COMPLETE guards read effective (non-auto-cancelled) pipelines, and §21.27 lists the COMPLETE guard and states the audit-record principle.
- AC-03: The spec carries the normative alias rule in §6.5 and the new §21.77.
- AC-04: §12.3c defines guard 6b, with a table row, an Appendix C row and a §21.75 mention.
- AC-05: §21.1a and §16.3d clear `rework_requested` on reopen. §12.1 specifies terminal-stage auto-finalize, including the `rework_requested` suppression.
- AC-06: §6.1, §11.1.2 (the brief's full wording) and §21.49 (no "re-claiming an abandoned WP") are corrected. §14.16 `wpIdleHours` exists, and both §14.1.2 3b and 3d call it instead of restating the expression.
- AC-07: `node scripts/check-spec-anchors.js` exists, is backed by `scripts/lib/spec-anchors.js` with fixture tests, exits 0 on the spec directory after step 1, is documented in `root-tooling.md` and the root `README.md`, and is named in the Verification by Change Type "Workflow logic" row.
- AC-08: The WP Decomposer persona states the documentation-only baseline exception in its exit-gate bullet, checklist line and quality-table row 8. Its version, date and changelog are bumped, and the persona `--check` passes.
- AC-09: Every role-bearing tool parameter listed in step 5 accepts `"<Role> Agent"` and is normalised to the canonical name. A long-form claim stores the canonical name in `assigned_to`. `requirePmRole` accepts `"Project Manager Agent"` and rejects `"system"`, `""` and case variants. No hand-written alias list remains in `mcp-server/src/`.
- AC-10: `BlockerSchema` has an optional `rework_stage`, and `WorkPackageDetailSchema` has an optional `rework_requested`, both typed as pipeline types. The `blocked_by` tool input is derived from `BlockerSchema`, and an unknown `blocked_by` key is accepted and not stored, as before the change. Existing ledgers without either field load unchanged. `PIPELINE_TYPES`, `PipelineTypeEnum` and `PipelineType` are defined in `mcp-server/src/schema/enums.ts` and re-exported unchanged from `pipeline-maps.ts`; no file under `mcp-server/src/schema/` imports from `mcp-server/src/utils/`.
- AC-11: IN_PROGRESS → COMPLETE through the tool succeeds only for the last-active-stage agent, with criteria met, a most recent effective (non-auto-cancelled) last-active-stage pipeline that is PASS, freshness against the first active stage's most recent effective start (vacuous for single-stage chains and absent first-stage pipelines), no IN_PROGRESS pipeline, and `rework_requested` absent. Each refusal names its reason.
- AC-12: COMPLETE → COMPLETE is an identity check only (terminal agent or PM) and changes no field. COMPLETE → IN_PROGRESS is allowed for the PM or the terminal agent. A Reviewer can reopen a verification-only WP; Documentation cannot.
- AC-13: The PM can replace a `dependency` blocker with a non-dependency blocker; the assignee cannot. BLOCKED → READY through the tool is refused for non-PM callers.
- AC-14: Every → BLOCKED transition validates `rework_stage` per §21.11 against the pre-auto-cancel snapshot. All four §21.76 rejection cases are refused, and the §21.11 worked example (a `code-review` target accepted while documentation is IN_PROGRESS) passes.
- AC-15: BLOCKED → IN_PROGRESS on a targeted technical blocker sets `rework_requested`, appends a handoff note to the target's owner carrying the blocker description, clears `blocked_by` and leaves `rework_counts` unchanged.
- AC-16: `rework_requested` is cleared on IN_PROGRESS → READY, BLOCKED → READY (tool and `propagateDependencyUnblock`), reopen-cancelled (both outcomes) and project reset, and on no other transition.
- AC-17: `ledger_update_pipeline_stages` refuses to remove a stage named by `rework_requested` or `blocked_by.rework_stage`.
- AC-18: Auto-finalize uses the shared completion predicate and does not finalise while `rework_requested` is set; its response names the pending stage and owner.
- AC-19: A start of the requested pipeline type increments that type's rework count exactly once, even when a direct or downstream FAIL also applies. It clears `rework_requested` only when a pipeline is appended. A refused or tripped start keeps it. This holds for both `ledger_start_pipeline` and `ledger_begin_work`.
- AC-20: `pipeline-maps.ts` exports `validateActiveStagesStructure` (Rules 1–4), and `validateActiveStages` returns the same results as before. `wp-routing.ts` exports `targetedReworkAgent`, `findStageRoute`, `hasPendingRoleAction` (Rules 1–4 only, `{pending, reason}`), `wpClaimedDurationMs` and `wpIdleHours`. PM 3d, PM 3b, handoff step 2b and the six role engines use them; no other module restates the stage walk or the `PIPELINE_AGENT_MAP[wp.rework_requested]` lookup. `pipeline-maps.ts` exports `terminalAgent`, and `workflow-helpers.ts` exports `evaluateCompletion` and `evaluateTerminalAction`. No module under `mcp-server/src/utils/` imports `status-transition.ts`, and `workflow-helpers.ts` imports neither `status-transition.ts` nor `wp-routing.ts`.
- AC-21: Each role engine is an exported per-WP evaluator. The single-action path's characterisation tests from step 4 pass unchanged, and `getNextActionsCollector` derives its actions from the same evaluators, with no separate priority logic.
- AC-22: Every role engine returns `REWORK` with reason "targeted rework" when `targetedReworkAgent(wp)` is that role, after CONTINUE_PIPELINE and before FAIL-driven rework.
- AC-23: The terminal agent of any chain (Documentation, Reviewer, Release Engineer and the other roles) receives FINALIZE_WP / UPDATE_CRITERIA per §14.5/§14.5a. No FINALIZE_WP is returned while a targeted rework is pending, and `next_steps` name the terminal agent.
- AC-24: The PM engine evaluates 3d before 3b. 3d routes a targeted rework first and carries `idle_hours` on every `ROUTE_PIPELINE_AGENT`. 3b fires only when `hasPendingRoleAction` is false and carries `assigned_to`, `idle_hours` and `integrity_reason`. A legacy pre-v2.6.0 chain idle beyond 24 h is routed, not flagged.
- AC-25: PM handoff step 2b routes a pending targeted rework before the stage walk.
- AC-26: Tool help text, the `agent` parameter description and error texts no longer say only Documentation can complete. They document `rework_stage`, the BLOCKED → READY rule and the alias acceptance, and `help-content-coverage.test.ts` passes.
- AC-27: The three persona sentences are corrected, with version bumps and changelog entries, and the persona build `--check` passes.
- AC-28: `constraints-workflow.md`, `api-surface.md`, `data-flows.md`, `file-tree.md` and `constraints-testing.md` describe the enforced behaviour, and none still states the Documentation-only rules. The module and root changelogs carry the step 17 bullets, and `node scripts/check-version-sync.js` passes.
- AC-29: The step 18 gate commands show no new failures against the base-commit baseline, apart from the assertions this plan changes on purpose, each listed in its step's pipeline summary.

## Testing Strategy

The work is tested at four levels:

- **Characterisation first (step 4):** pin the behaviour that must survive the extraction and engine refactor.
- **Pure unit tests:** for the three new modules (`role-identity`, `status-transition`, `wp-routing`), using in-memory WP fixtures with no I/O, mirroring `mcp-server/tests/utils/pipeline-start.test.ts`.
- **Tool-level tests:** through the registered handlers, with `LedgerStore` fixtures on dated plan paths (insight `ab304b5b`), for every transition, the start path parity and the engines (single and batch).
- **One end-to-end scenario:** in `mcp-server/tests/integration/full-workflow.test.ts`, walking the §21.24 targeted-escalation lifecycle.

Every spec rule implemented here cites its section in the test name or `describe` block (Compliance Rule 4). Documentation-side checks are mechanical: the anchor script, version sync, the manifest validator and the persona `--check`.

## Test Plan

- `scripts/tests/spec-anchors.test.js` — slugify and resolve fixtures; broken in-file and cross-file links are reported; duplicate-heading suffixes resolve — AC-07
- `node scripts/check-spec-anchors.js` — exits 0 on `mcp-server/docs/agents/workflow-specification/` — AC-07, AC-01–AC-06
- `cd mcp-server && npx vitest run tests/utils/workflow-manifest.test.ts` — the `spec_version` parity tests pass at 2.10.1 — AC-01
- `node scripts/validate-workflow-manifest.js` — exits 0 — AC-01
- Spec review (QA) — §10b.1/§10b.2/§15.4 pseudocode checked line by line against every §6.2 row (AC-02b); §6.1/§6.2/§6.3/§6.5/§10b.2/§21.21 consistency on BLOCKED → READY; §6.5 + §21.77 alias rule; §12.3c guard 6b with its table and Appendix C rows; §21.1a/§16.3d clear; §12.1 auto-finalize; §11.1.2 wording matches brief L199; §21.49 phrase gone; §14.16 present, and the 3b/3d pseudocode call it; the README v2.10.1 entry lists guard 6b, the alias rule and the BLOCKED → READY tightening under "New normative rules", apart from the corrections — AC-01–AC-06
- `grep -rn "re-claiming an abandoned" mcp-server/docs/agents/workflow-specification/` — no match — AC-06
- `node scripts/build-personas.js --check` — exits 0 after steps 3 and 16 — AC-08, AC-27
- `mcp-server/tests/utils/role-identity.test.ts` (**new**) — `canonicalRoleName` for every manifest role in both forms; rejects `system`, case variants, `""` and unknown names; `roleInput()` rewrites long forms and passes other values through — AC-09
- `mcp-server/tests/utils/pm-role-guard.test.ts` — `"Project Manager Agent"` accepted; `"project manager"`, `""`, `"Developer"`, `"system"` rejected — AC-09
- `mcp-server/tests/tools/claim-guard.test.ts` / `begin-work.test.ts` — a long-form claim stores the canonical `assigned_to`; the override with `"Project Manager Agent"` is accepted — AC-09
- `mcp-server/tests/tools/pm-only-guard-order.test.ts` — the four admin tools accept the PM long form — AC-09
- `grep -rn "'Project Manager Agent'\|'Documentation Agent'" mcp-server/src` — no match outside `role-identity.ts` docs — AC-09
- `mcp-server/tests/schema/` (existing schema tests, extended) — a WP detail without the new fields parses; `rework_stage` / `rework_requested` reject non-pipeline strings — AC-10
- `mcp-server/tests/schema/work-package-schema.test.ts` (extended) — `PipelineTypeEnum` imported from `src/schema/enums.ts` and from `src/utils/pipeline-maps.ts` is the same object, and its options equal the manifest's `pipelines.canonical_order` — AC-10
- `mcp-server/tests/utils/pipeline-maps.test.ts` (extended) — `validateActiveStagesStructure` returns the Rules 1–4 errors and accepts a legacy chain with a Rule 5 gap; the existing `validateActiveStages` cases pass unmodified; §6.2.1 `terminalAgent` returns Documentation for the default chain and an absent/null argument, Reviewer for a verification-only chain, Release Engineer for a chain ending in `release-engineering` — AC-20
- `mcp-server/tests/utils/workflow-helpers.test.ts` (extended) — §10b.1 `evaluateCompletion`: `ok` on a complete fresh WP; each failure reason alone; several failures reported together in the fixed order (criteria first); auto-cancelled pipelines ignored. §14.5a `evaluateTerminalAction`: `null` for a non-terminal role, a non-PASS or stale last stage, and a pending targeted rework (also when criteria are unmet); UPDATE_CRITERIA when only criteria fail; FINALIZE_WP when `ok` — AC-11, AC-18, AC-20, AC-23
- `grep -rn "status-transition" mcp-server/src/utils` and `grep -n "wp-routing\|status-transition" mcp-server/src/utils/workflow-helpers.ts` — no import of `status-transition.ts` from any utils module, and no import of either new module from `workflow-helpers.ts` — AC-20
- `mcp-server/tests/tools/work-package.test.ts` (step 4 characterisation, kept through step 6) — a status update whose `blocked_by` carries an unknown extra key succeeds, and the stored WP has no such key — AC-10
- `mcp-server/tests/utils/status-transition.test.ts` (**new**):
  - §21.10 / §10b.1 — terminal-agent COMPLETE on default, verification-only (Reviewer) and documentation-only chains; non-terminal agent and PM refused; last-stage FAIL refused; an auto-cancelled most recent last-stage pipeline ignored (the earlier PASS counts); an auto-cancelled first-stage start ignored by the freshness check; IN_PROGRESS pipeline present refused; stale PASS refused; vacuous freshness for single-stage and absent first-stage pipelines; refusal reasons distinct — AC-11
  - §6.2 COMPLETE → COMPLETE — PM and terminal agent accepted with no field change; others refused; criteria not re-evaluated — AC-12
  - §6.5 reopen — PM and terminal agent accepted; Documentation refused on a Reviewer-terminal WP — AC-12
  - §6.2 replacement rule — PM replaces a `dependency` blocker with a `decision` blocker; the assignee is refused — AC-13
  - §6.2 v2.10.1 BLOCKED → READY — PM accepted, assignee refused — AC-13
  - §21.11 / §21.76 — non-technical with target; target not active; no pipeline yet; self-rework; forward target — each refused; worked example accepted; the snapshot-before-auto-cancel order proven by the `code-review` target case — AC-14
  - §6.2 targeted unblock — `rework_requested` set, handoff note to `PIPELINE_AGENT_MAP[stage]` with the description, `blocked_by` cleared, `rework_counts` unchanged; untargeted unblock sets nothing — AC-15
  - §6.2 / §3.3 clears — IN_PROGRESS → READY and BLOCKED → READY clear; → BLOCKED and COMPLETE → IN_PROGRESS keep — AC-16
  - Rework pending — IN_PROGRESS → COMPLETE refused with the Appendix C message — AC-11
- `mcp-server/tests/tools/work-package.test.ts` — tool-level versions of the transitions above; updated assertions for the changed guards (listed); `propagateDependencyUnblock` clears `rework_requested` — AC-11–AC-16
- `mcp-server/tests/tools/reopen-cancelled-wp.test.ts` — `rework_requested` cleared for the READY and BLOCKED outcomes — AC-16
- `mcp-server/tests/utils/project-reset.test.ts` — `rework_requested` cleared on reset — AC-16
- `mcp-server/tests/tools/update-pipeline-stages.test.ts` — guard 6b refuses removal of the `rework_requested` stage and of the `blocked_by.rework_stage` stage; other removals unaffected — AC-17
- `mcp-server/tests/tools/complete-pipeline-guards.test.ts` (or `pipeline.test.ts`) — auto-finalize suppressed while `rework_requested` is set, with a note naming the stage and owner; finalises once cleared — AC-18
- `mcp-server/tests/utils/pipeline-start.test.ts` — §11.1 `isTargetedRework` single increment (alone and combined with a direct FAIL); cleared on append; kept on refused and tripped starts — AC-19
- `mcp-server/tests/tools/start-path-parity.test.ts` — `ledger_start_pipeline` and `ledger_begin_work` agree on targeted rework — AC-19
- `mcp-server/tests/utils/wp-routing.test.ts` (**new**) — §14.15 null/agent; `findStageRoute` for the PASS-advance, zero-pipeline, FAIL-break, IN_PROGRESS-break and upstream-break cases; §14.14 Rules 1–4 failure reasons, legacy Rule 5 chain still pending, `rework_requested` pending, all-PASS pending; §14.12 fallbacks; §14.16 — AC-20, AC-24
- `mcp-server/tests/tools/workflow-next-action.test.ts`:
  - Step 4 characterisation cases unchanged — AC-21
  - §14.2–§14.5c REWORK (requested) — each of the six roles receives `REWORK` (targeted rework) for its stage, ordered after CONTINUE_PIPELINE and before FAIL rework — AC-22
  - §14.5a — Reviewer finalises a verification-only chain; Release Engineer a chain ending in `release-engineering`; Documentation the default chain; UPDATE_CRITERIA for unmet criteria; no FINALIZE_WP while a targeted rework is pending; `next_steps` name the terminal agent — AC-23
  - §14.1.2 — 3d before 3b; targeted ROUTE_PIPELINE_AGENT; `idle_hours` on every ROUTE_PIPELINE_AGENT; 3b only on a hand-corrupted chain, with `integrity_reason`; a legacy chain idle > 24 h routed, not flagged — AC-24
- `mcp-server/tests/tools/workflow-batch-actions.test.ts` — the batch and single paths return the same first action for each role on shared fixtures; the listed former divergences now follow the spec; `idle_hours` and `integrity_reason` carried unchanged (§14.9) — AC-21, AC-24
- `mcp-server/tests/tools/workflow-handoff.test.ts` — §13.1 step 2b targeted routing precedes the stage walk — AC-25
- `mcp-server/tests/tools/help-content-coverage.test.ts` — passes; new assertions that the status-update help names the last-active-stage rule and `rework_stage` — AC-26
- `mcp-server/tests/integration/full-workflow.test.ts` — §21.24 lifecycle: documentation blocks with `rework_stage: "implementation"` → PM unblocks → Developer gets targeted REWORK → implementation restart counted once → QA, code-review and documentation re-run → Documentation finalises; auto-finalize suppressed before the rework — AC-15, AC-18, AC-19, AC-22, AC-23
- `node scripts/check-version-sync.js` — exits 0 — AC-28
- Manifest review (Documentation and Reviewer) — no remaining "Only the Documentation Agent" or "PM or Documentation" reopen rule in `mcp-server/docs/agents/project-manifest/`; new entries present — AC-28
- Step 18 gate commands against the base-commit worktree baseline — AC-29

## Documentation Updates

- `mcp-server/docs/agents/workflow-specification/` (README, state-machines, operations, recommendations, dependencies-and-rework, edge-cases, walkthrough) — v2.10.1 (step 1)
- `shared/workflow-manifest.json` — `spec_version` (step 1; Machine-Readable Vocabulary parity)
- `mcp-server/docs/agents/project-manifest/constraints-workflow.md` — enforced rules (step 17; root `AGENTS.md` workflow-logic order and `mcp-server/AGENTS.md` "Add new status transition")
- `mcp-server/docs/agents/project-manifest/api-surface.md` — tool signatures, payload fields, new modules (step 17; "Modify public method signature", "Add new class/service")
- `mcp-server/docs/agents/project-manifest/data-flows.md` — status update, batch next-action, targeted-blocker lifecycle (step 17; "Change data flow")
- `mcp-server/docs/agents/project-manifest/file-tree.md` — new modules and tests (step 17; "Add new file")
- `mcp-server/docs/agents/project-manifest/constraints-testing.md` — evaluator test convention (step 17; "Add/change a test convention")
- `mcp-server/src/tools/help-content.ts` — tool help (step 15)
- Hub `docs/agents/project-manifest/development-commands.md` — Verification by Change Type, workflow-logic row (step 2; root `AGENTS.md` "Add or change a check")
- Hub `docs/agents/project-manifest/root-tooling.md` and root `README.md` — new root script (step 2; root `AGENTS.md` "Add or change a root-level script")
- Persona sources and `src/meta/*.yaml` — 3-developer, 5-security-auditor, ledger-doctor, ledger-wp-decomposer (steps 3 and 16; personas rule 25), regenerated output via the persona build
- `mcp-server/changelog.md`, `changelog.md`, `personas/changelog.md` — WIP bullets (steps 1, 3, 16, 17; hub Changelog Convention)

## Deferred Items

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | Orchestrator §16.3e matrix: fatal stops, automatic targeted unblock, `REPAIR_ORPHAN_BLOCKED` surrogate transition, resume-time §21.68 sweep, dispatch-progress counter and halted handling | P06 synthesis Next Step 2; P06 Deferred 4 | User chose server-side scope (option a) | Depends on this plan's server behaviour (BLOCKED → READY PM rule, `rework_requested`, `idle_hours`, `integrity_reason`). |
| 2 | `constants.max_dispatches_without_progress` in `shared/workflow-manifest.json`, with schema, validator and `orchestrator/src/config.py` consumer | P06 Deferred 5 / WP-006 | No consumer before item 1 | Add together with item 1. |
| 3 | `orchestrator/docs/supervisor-routing.md` update | P06 Deferred 6 | Follows item 1 | — |
| 4 | Persona guidance recommending `rework_stage` (Documentation, Release Engineer) and the Ledger Doctor Repair 10 ladder | P06 Deferred 7 | Excluded by the user's option (a) | Can start once this plan ships. The behaviour then exists. |
| 5 | Verify that orchestrator dispatch prompts follow the role engine rather than re-running a stage on a re-claimed WP | P06 Deferred 8 | Belongs with item 1 | — |
| 6 | `MAX_HANDOFF_DEPTH` divergence (spec 50, manifest 100) | P06 Deferred 9, synthesis Out-of-scope | Unrelated topic; the user's standing preference is a slim stub plan per spec divergence | Stub created: `docs/agents/plans/2026-11-25-handoff-depth-ceiling/` (additive ceiling, floor removed). Runs after this plan. |
| 7 | Spec-structure plan: shared "common role priorities" section for §14.2–§14.5c, and folding §13.1 step 2b into §14.1.2 3d | P06 Deferred 10, synthesis Next Step 5 | Restructures spec anchors that implementations trace to | The code side shares evaluators and the stage walk after this plan, which lowers the cost of the spec change. |
| 8 | GUI display of `rework_stage` / `rework_requested` on the WP detail view | Found during this plan | GUI has its own manifest and no display requirement exists | Consider together with item 4. |
| 9 | Non-PM handoff functions consulting `rework_requested` | Found during this plan | Not specified in §13.1; would need a spec change first | Reconsider if headless runs show a wasted handoff cycle after a targeted unblock. |
| 10 | Routing fix for the post-rework stale-stage cross-dispatch deadlock | Insight `613eb471` | Separate routing defect, not part of v2.10.0 | Candidate for its own plan; `hasPendingRoleAction` and `findStageRoute` give it a single place to change. |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **The engine refactor changes single-path behaviour unnoticed** | Characterisation tests come first (step 4) and must pass unchanged after step 11 (AC-21). Behavioural additions come only in steps 12–13. |
| **Batch output changes surprise a consumer** | The changes align batch with the documented §14.9 contract. Each changed case is listed in `workflow-batch-actions.test.ts` and named in the changelog. The orchestrator uses the single path (`_query_next_action`). |
| **Tightening BLOCKED → READY to the PM breaks a caller** | Only the PM (orphan repair) and the system path use it per the spec. The changelog names the change, and the error message names the PM as the allowed caller. |
| **The §21.11 snapshot order is implemented the wrong way round** | `validateReworkStage` takes an explicit copy before any mutation, and the worked-example test fails if auto-cancel runs first (AC-14). |
| **`rework_requested` deadlocks a WP** | Guard 6b blocks the only known stranding path. Clears on READY, reopen and reset cover the rest. `hasPendingRoleAction` reports any remaining case as `integrity_reason` instead of silently idling. |
| **The field-level preprocess blanks a tool signature** | Applied only per field, like `numericInput()`. The registry-derived schema tests (`schema-integrity.test.ts`) fail if a signature empties. |
| **Long-form roles were stored verbatim in existing ledgers** | No known sender (`research-brief.md`). Engines compare canonical names; a stored long-form `assigned_to` only affects the `CLAIM_WP` checks, and the next pipeline start overwrites it. Documented in `constraints-workflow.md`. |
| **Changelog WIP entries are released before the run** | Steps 1.13 and 17 target whichever WIP entry is open (Assumptions). |
| **Work-package count makes the run long** | The ledger workflow with formal QA and review. Steps 2 and 3 run in parallel with step 1, and steps 9, 11 and 14 parallelise after their dependencies. |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** The plan changes authorisation rules, the state machine, routing engines and the specification across several modules and persona sources, and depends on cross-module consistency that needs separate QA, code-review and documentation stages.
