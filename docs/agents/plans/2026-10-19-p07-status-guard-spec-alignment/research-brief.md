# Research Brief

> Re-verified and expanded on 2026-11-25, when the stub was fleshed out. The scope now covers the original P07 divergences, the merged P08 role-alias stub (its folder was deleted on 2026-11-26; every fact from its brief is carried below), and the server-side actionable items of `docs/agents/plans/2026-11-24-p06-spec-headless-pm-review-actions/synthesis.md` (spec v2.10.0 implementation). Line numbers refer to the working tree on 2026-11-25.

## Scope Sketch

- Workflow specification patch (v2.10.1) — `mcp-server/docs/agents/workflow-specification/` — modification
- Role identity and alias normalisation (merged P08) — `mcp-server/src/utils/pm-role-guard.ts`, `mcp-server/src/utils/constants.ts`, every role-bearing tool parameter — modification, plus a new utility module
- Data model (`rework_stage`, `rework_requested`) — `mcp-server/src/schema/work-package.ts`, the `blocked_by` input schema in `mcp-server/src/tools/work-package.ts` — modification
- Status-transition guards — `mcp-server/src/tools/work-package.ts` `updateWorkPackageStatus`, plus a new pure guard module in `mcp-server/src/utils/` — modification and new code
- Other status-mutating paths — `propagateDependencyUnblock` (`work-package.ts`), `ledger_reopen_cancelled_wp` and `ledger_update_pipeline_stages` (`work-package-admin.ts`), `mcp-server/src/utils/project-reset.ts`, auto-finalize in `mcp-server/src/tools/pipeline.ts` — modification
- Pipeline start (targeted rework counting) — `mcp-server/src/utils/pipeline-start.ts` — modification
- Recommendation engines (single and batch) — `mcp-server/src/tools/workflow-next-action.ts`, `mcp-server/src/tools/workflow-next-action-batch.ts`, `mcp-server/src/utils/workflow-helpers.ts` — modification
- PM handoff step 2b — `mcp-server/src/tools/workflow-handoff.ts` — modification
- Tool help text — `mcp-server/src/tools/help-content.ts` — modification
- Persona text that states the outdated guards — `personas/ledger/src/content/3-developer.md`, `personas/ledger/src/content/5-security-auditor.md`, `personas/ledger-support/src/content/ledger-doctor.md` — modification
- Process items from the synthesis — new root script for the spec anchor sweep (`scripts/`), `personas/ledger-support/src/content/ledger-wp-decomposer.md` baseline rule, hub `docs/agents/project-manifest/development-commands.md` — new code and modification
- Manifests and changelogs — `mcp-server/docs/agents/project-manifest/{constraints-workflow,api-surface,data-flows,file-tree,constraints-testing}.md`, hub `root-tooling.md`, `mcp-server/changelog.md`, `changelog.md`, `personas/changelog.md` — modification

## Area: Workflow Specification (v2.10.0 → v2.10.1)

### Verified References

- `mcp-server/docs/agents/workflow-specification/README.md` L5–L6: `**Version:** 2.10.0`, `**Date:** 2026-11-24`. Changelog entries `### v2.10.0` (L12) back to v1.0.0. Patch versions have precedent for spec/implementation sync fixes with behavioural content: `### v2.4.1 - Spec-Implementation Sync Fixes` (L80), `### v2.5.1` (L55).
- `shared/workflow-manifest.json` L3: `"spec_version": "2.10.0"`. `mcp-server/tests/utils/workflow-manifest.test.ts` asserts parity with the README `**Version:**` line.
- `state-machines.md`:
  - §6.1 (L58–L64) still says COMPLETE "May be reopened by PM or Documentation". This contradicts §6.2/§6.5 (PM or last-active-stage agent).
  - §6.2 transition table (L66–L141) already carries every v2.10.0 rule: `rework_stage` validation on the three → BLOCKED rows, the BLOCKED → IN_PROGRESS side effects, `rework_requested` cleared on both → READY rows, and the COMPLETE guard "`rework_requested` must be absent".
  - §6.2 BLOCKED → READY: "System-only (auto-unblock path from §15.4)".
  - Same-state rules (L143–L147): COMPLETE → COMPLETE is an identity check only (last-active-stage agent or PM).
  - Replacement rule (L153–L155): a `dependency` blocker may be overwritten with a non-dependency type only by the PM.
  - §6.2.1 (L158–L174): `firstActiveStage` / `lastActiveStage`, terminal agent, freshness check.
  - §6.5 Agent Guards (L224–L243): the alias note "Implementations should accept both short-form … and long-form … variants" does not say where aliases are accepted or whether they are normalised. The "system" identity paragraph says implementations "MUST NOT allow external callers to claim the "system" identity".
- `edge-cases.md`:
  - §21.10 (L90–L107): generalized COMPLETE guard. "Absent first-active-stage pipeline" passes vacuously; implementations MAY reject (the user chose the spec default on 2026-11-25).
  - §21.11 (L109–L150): `validateReworkStage` pseudocode with the snapshot-before-auto-cancel order and a worked example.
  - §21.12 (L152–L154), §21.13 (L156–L162), §21.17 (L193–L201), §21.21 (L226–L230).
  - §21.1a (L16–L40): reopen-cancelled side effects. It does not mention `rework_requested`.
  - §21.49 (L460–L468): "(e.g., re-claiming an abandoned WP)" is still present. P06 left it for its WP-010 sweep, which did not remove it.
  - §21.76 (L920–L928): invalid `rework_stage`.
- `recommendations.md`:
  - §14.1.2 (L39–L127): PM priorities. The v2.10.0 pseudocode computes `idle_hours` with the same expression in both 3d (L80–L83) and 3b (L109–L111); the P06 QA flagged the duplication.
  - 3c (L46) says the PM "should transition it to READY or manually unblock".
  - Role engines §14.2–§14.5c each carry "3b. **REWORK (requested):**".
  - §14.5 5/5b (L260–L261) and §14.5a (L272–L279): generalized FINALIZE_WP / UPDATE_CRITERIA for the terminal agent.
  - §14.9 (L399–L401): batch = "Same logic as single next-action".
  - §14.11 (L414), §14.12 (L428), §14.13 (L450), §14.14 `hasPendingRoleAction` (L489–L518), §14.15 `targetedReworkAgent` (L520–L533).
- `dependencies-and-rework.md`:
  - §16.3d (L313–L331): reopen-cancelled.
  - §16.3e matrix (L340–L360): `REPAIR_ORPHAN_BLOCKED` | Automatic | "Transition to READY as PM surrogate".
- `operations.md`:
  - §11.1 (L520–L575): `isTargetedRework`, clearing on creation only.
  - §11.1.2 (L628–L630): "Owner continues". Its wording is shorter than the brief.
  - §11.2 (L640–L644): targeted row and branch condition.
  - §12.3c (L912–L1014): `updatePipelineStages` guards 1–7. None of them considers `rework_requested` or `blocked_by.rework_stage`.
- `docs/agents/projects/revise-specification.md` L199: the brief's full "Owner continues" bullet, which adds "Assignment therefore gates only claiming (§10.1) and the `CLAIM_WP` checks of the role engines (§14.2–§14.5c); it never prevents the correct role from continuing claimed work. This is the sanctioned path for resuming an idle WP after an agent crash or a paused run (§21.40, §16.3e)."
- `data-model.md`:
  - §3.3 L80 `rework_requested: PipelineType?`, and §3.5 L126 / L131 `rework_stage: PipelineType?`.
  - §4 (L192–L210): the canonical role list.

### Established Patterns

- Spec-first amendments with a README changelog entry naming every touched section, and `spec_version` bumped in the same change — README v2.9.0 / v2.10.0 entries.
- Helper-algorithm sections `### 14.N \`name\` Algorithm` with one pseudocode fence — `recommendations.md` §14.11–§14.15.
- Guard tables with ordered pseudocode — `operations.md` §12.3c.

### Structural Observations

- **The spec contradicts itself on BLOCKED → READY.** §6.2, §6.5 and §21.21 call it "System only". §14.1.2 3c and the §16.3e matrix (`REPAIR_ORPHAN_BLOCKED` → "Transition to READY as PM surrogate") prescribe it as a PM action.
- **`rework_requested` can be stranded.** `updatePipelineStages` (§12.3c) may remove a stage that never ran. Validation only orders `rework_stage` before the latest stage with a pipeline, so the target may itself have no pipeline (for example, a stage added later). After removal:
  - `targetedReworkAgent` routes to an owner whose `startPipeline` is refused at its active-stage guard.
  - `FINALIZE_WP` stays suppressed. Nothing clears the field, and the WP deadlocks.
- **§21.1a does not clear `rework_requested`.** The WP may be reopened to READY (the §3.3 "every transition to READY" rule covers it implicitly) or to BLOCKED (not covered).
- **The same expression appears twice.** `idle_hours` in 3b and 3d.
- **The §6.5 alias note gives no rule.** It does not say where aliases are accepted or how they are stored.

### Constraints

- Root `AGENTS.md` order for workflow logic: spec first, then code, then tests, then `constraints-workflow.md`.
- Every §-anchor link must keep resolving. A sweep on 2026-11-25 found **0** unresolved links among about 200 in the spec directory, and the sweep script correctly flagged a planted broken link. The P06 synthesis's "15 unresolved, 14 pre-existing" figure describes the state before its WP-010 fixes. No anchor checker exists in `scripts/`.

### Spec Claim Verification (2026-11-25)

Each spec claim in the plan was re-checked against the text after the user asked for verification. Results:

| # | Claim | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | v2.10.0 updated the §6.2 table but not the consolidated algorithms | **Confirmed; missed in the first pass** | `operations.md` §10b.1 (L268–L400) has no `rework_stage` validation, no `rework_requested` set or clear, and no COMPLETE refusal. `dependencies-and-rework.md` §15.4 pseudocode (L26–L27) sets READY and clears `blocked_by` only. `grep rework_requested operations.md` matches only §11.1/§11.2 (L531–L644). §10b says it "consolidates all into a single implementable function". |
| 2 | §10b.2 admits the PM to IN_PROGRESS → COMPLETE | **Confirmed (pre-existing)** | `validateAgentGuard` L410–L412: `if agentRole not in [terminalAgent, PM]` for any `to == "COMPLETE"`. §6.5 (L229): "the PM is **not** permitted for `IN_PROGRESS → COMPLETE`". Same-state COMPLETE is handled earlier in §10b.1, so this branch only sees non-same-state transitions. |
| 3 | BLOCKED → READY: system-only vs PM action | **Confirmed (pre-existing)** | System-only: §6.2 row, §6.5 L232, §10b.2 L419–L421 (`ERROR("BLOCKED → READY is system-only …")`), §21.21 L230. PM action: §14.1.2 3c L46 ("PM should transition it to READY or manually unblock", text dated 2026-02-26) and the §16.3e matrix L357 ("Transition to READY as PM surrogate", v2.10.0). |
| 4 | Auto-finalize is unspecified | **Confirmed** | `edge-cases.md` L902 cites "The terminal-stage auto-finalize (§6.2.1)". §6.2.1 (L158–L174) defines only the helpers. `completePipeline` §12.1 never sets WP status. No other spec text describes it. |
| 5 | §12.3c can strand `rework_requested` | **Confirmed, narrow** | Guard 6 refuses removal of any stage with a non-auto-cancelled pipeline, which covers every stage that ran. The remaining path is a never-run stage inserted ahead of passed stages (supported, §21.75 L898–L902), named as the target (valid per §21.11: active and strictly before the latest stage with a pipeline), then removed. §14.14 returns `pending: true` for it (the stage has an owner), so no integrity signal fires. |
| 6 | Reopen-cancelled does not clear `rework_requested` | **Partly confirmed, narrow** | §21.1a lists `rework_counts` cleared but not `rework_requested`. The READY outcome is arguably covered by §3.3 L80 ("every transition to READY"). The BLOCKED outcome is not: cancel with a pending request → reopen to BLOCKED → PM manual BLOCKED → IN_PROGRESS keeps a stale request. |
| 7 | §6.1 "reopened by PM or Documentation" | **Confirmed (pre-existing since v2.4.0)** | `state-machines.md` L63. |
| 8 | `idle_hours` written twice | **Confirmed (P06 QA finding)** | `recommendations.md` L80–L83 and L109–L111. |
| 9 | §21.49 "re-claiming an abandoned WP" still present | **Confirmed (P06 synthesis item)** | `edge-cases.md` L465. |
| 10 | §11.1.2 owner-continues shorter than the brief | **Confirmed (P06 WP-002 item)** | `operations.md` L628 vs `docs/agents/projects/revise-specification.md` L199. The substance agrees; the brief adds the "gates only claiming" and "sanctioned path" sentences. |
| 11 | §6.5 alias note has no rule | **Accurate, but a design decision, not a defect** | `state-machines.md` L239 "should accept both"; the P08 open questions. |
| 12 | 14 pre-existing broken anchors | **Wrong — withdrawn** | See the Constraints bullet above. |
| 13 | "§21.12 may name the agent for BLOCKED → READY" | **Wrong — withdrawn** | §21.12 (L152–L154) names no agent. |

**Additional code divergences found while checking #1** (§10b.1 vs `work-package.ts`):
- §10b.1 refuses COMPLETE while any pipeline is IN_PROGRESS. The code has no such check.
- §10b.1 reads the most recent last-stage pipeline and first-stage start without filtering `auto_cancelled`. The code's freshness check filters it. Resolved 2026-11-25 by the user: auto-cancelled pipelines are an audit record only and never count, so v2.10.1 amends §10b.1 to read effective pipelines and adds the COMPLETE guard to the §21.27 list. The code keeps its current filtering.

## Area: Role Identity and Aliases (merged P08)

### Verified References

- `mcp-server/src/utils/pm-role-guard.ts` L22–L39: `requirePmRole(toolName, agentRole)` returns `null` only for the exact string `'Project Manager'`. Its callers are the four PM-only tools in `mcp-server/src/tools/work-package-admin.ts`.
- `mcp-server/src/tools/work-package.ts`:
  - L495–L500: `CLAIMABLE_ROLES` is built from `AGENT_ROLES` minus `ORCHESTRATING_ROLES`, plus a `"<name> Agent"` copy of each.
  - L526: the claim role guard. L547–L551: override authorisation is an exact match on `'Project Manager'`.
  - L576 / L586: the claim stores `args.agent` **verbatim** in `wp.assigned_to` and in the summary, so a long-form name would be persisted.
  - Status update hand lists: L692, L731 and L822 (`pmAgents`); L748–L750 (`'Documentation Agent'` / `'Documentation'`); L766–L769 (cancel); L798–L803 (reopen).
  - L635: the `agent` parameter description says "only "Documentation" or "Documentation Agent" can set status to COMPLETE".
- `mcp-server/src/tools/begin-work.ts` L79: the `CLAIMABLE_ROLES` guard. L94, L108, L118: `agent_role` is compared with and stored into `assigned_to` verbatim.
- `mcp-server/src/tools/pipeline.ts` L368: `isPmOverride = args.agent_role === 'Project Manager'` in `completePipeline`. L501: `isTerminalAgent` is an exact match.
- `mcp-server/src/utils/pipeline-start.ts` L86: `isPmOverride = agentRole === 'Project Manager'`.
- `mcp-server/src/tools/workflow-next-action.ts` L150, L237 and `mcp-server/src/tools/workflow-handoff.ts` L55: role dispatch is keyed by canonical names. The schema fields are plain `z.string()` (L72 and L82).
- `mcp-server/src/tools/project-lifecycle.ts` L843: `completeSynthesis` role check (`'Synthesis'` or `'Project Manager'`).
- Role parameter schemas are all `z.string()`:
  - `begin-work.ts` L31; `pipeline.ts` L134 (start) and L270 (complete).
  - `project-lifecycle.ts` L807; `work-package.ts` L485 (claim) and L633 (status).
  - `work-package-admin.ts` L55, L175, L327 and L454; `workflow-handoff.ts` L82; `workflow-next-action.ts` L72.
  - `observations.ts` L120 is an authorship `agent` field, not a guard.
- `mcp-server/src/utils/constants.ts` L22 (`AGENT_ROLES` from `shared/workflow-manifest.json`) and L33 (`ORCHESTRATING_ROLES`).
- `mcp-server/src/schema/common.ts` L30–L90: `numericInput()` is a field-level `z.preprocess` wrapper for tool inputs. Its docblock records the rule from `constraints-code-style.md`: never apply an effect to the outer tool `z.object()`.
- `mcp-server/tests/utils/pm-role-guard.test.ts` L9–L14 and L33–L44 assert that `'Project Manager Agent'` is rejected. These assertions must flip.
- No persona, orchestrator or root-script source sends a long-form role (re-verified: `orchestrator/src/supervisor.py` L169–L174 sends `agent=_PM_ROLE`).
- Tests using long-form role names (re-verified 2026-11-26):
  - `mcp-server/tests/tools/work-package.test.ts` L55, L57, L96, L106, L593, L609, L2466, L2711, L2721, L2731, L2900;
  - `mcp-server/tests/integration/full-workflow.test.ts` L712, L848, L860;
  - `mcp-server/tests/utils/pm-role-guard.test.ts` L11, L40 (asserts rejection);
  - `mcp-server/tests/tools/workflow-next-action.test.ts` L1590;
  - `mcp-server/tests/utils/name-mapping.test.ts` L145.
- Manifest docs naming the long forms: `mcp-server/docs/agents/project-manifest/api-surface.md` L310–L315; `mcp-server/docs/agents/project-manifest/constraints-workflow.md` L67–L69, L127, L169, L477, L719.

### Established Patterns

- Manifest-derived role constants — `mcp-server/src/utils/constants.ts`.
- Pure guard helpers in `src/utils/` — `pm-role-guard.ts`, `pipeline-start.ts`.
- Field-level tool-input preprocessing — `numericInput()` in `mcp-server/src/schema/common.ts`.

### Structural Observations

- There are nine independent role comparisons in six files. They use three different conventions: hand-written alias lists, a generated alias list (`CLAIMABLE_ROLES`) and exact matches. This drift is what produced the P08 asymmetry.
- Claims persist whatever spelling the caller sent, so a long-form claim would break every `assigned_to === '<canonical>'` comparison in the engines.

### Constraints

- Spec §6.5: accept both forms. "system" must never be claimable by an external caller.
- `constraints-code-style.md`: effects are allowed only at field level on tool schemas.

## Area: Data Model

### Verified References

- `mcp-server/src/schema/work-package.ts`:
  - L13–L17: `BlockerSchema` = `{ type, description, blocking_work_package? }`. It has no `rework_stage`.
  - L113–L133: `WorkPackageDetailSchema`. It has no `rework_requested`.
- `mcp-server/src/tools/work-package.ts` L636–L644: the `blocked_by` input is `z.object({...}).passthrough()`. It has no `rework_stage` field. The passthrough lets unknown keys through the tool input, but they do **not** reach disk (verified 2026-11-27 during the design-review integration, next bullet).
- `mcp-server/src/storage/ledger-store.ts` L385–L389: `updateWorkPackageWithSync` parses the updated WP with `WorkPackageDetailSchema.parse()` and writes the parsed value (`atomicWriteJson(..., validatedWp)`). `WorkPackageDetailSchema` L126 types `blocked_by` as `BlockerSchema.optional()`, a plain `z.object` (Zod's default strip mode), so unknown `blocked_by` keys are already stripped on every validated write. The same parse runs on create (L341, L441) and on load (L216).
- Repository-wide (2026-11-27): no orchestrator source, persona source or root script builds a `blocked_by` object; the only persona mention is descriptive (`personas/ledger-support/src/content/ledger-doctor.md` L194).
- `mcp-server/src/utils/pipeline-maps.ts` L52 `PipelineTypeEnum`, L57 `PipelineType`.
- `mcp-server/src/utils/pipeline-maps.ts` L43 `PIPELINE_TYPES` (derived from `workflowManifest.pipelines.canonical_order`). Its imports are `zod`, `workflowManifest` and a type-only import of `WorkPackageDetail`, so there is no runtime cycle with `work-package.ts`. No file under `mcp-server/src/schema/` imports from `src/utils/` today. Importers: twelve source files and three test files (`pipeline-maps`, `workflow-helpers`, `workflow-manifest` tests).
- `mcp-server/src/schema/enums.ts`: imports `workflowManifest` and defines the manifest-derived enums `ProjectStatus`, `WorkPackageStatus`, `PipelineStatus`, `BlockerType`, plus `CommentPriority`. `work-package.ts` L2–L7 imports from it.
- `mcp-server/src/utils/pipeline-maps.ts` L460 `validateActiveStages(stages): { errors, warnings }`: Rules 1–4 (empty, invalid type, duplicates, canonical order) return early on error; Rule 5 (`findFailRoutingGaps`, L512) follows in the same body. It cannot run Rules 1–4 alone.
- Repository-wide: no source, test, orchestrator or persona file mentions `rework_stage` or `rework_requested`.

### Established Patterns

- Optional fields added to the Zod schemas for backward compatibility — `WorkPackageDetailSchema` `title`, `status_changed_at`.

### Structural Observations

- `blocked_by` is cast with `as Blocker` at L710 and L872 instead of being parsed, so the type and the stored shape can diverge.

### Constraints

- Existing ledgers must keep loading. Both fields are optional, and no migration is needed (spec v2.10.0 changelog).

## Area: Status-Transition Guards

### Verified References

- `mcp-server/src/tools/work-package.ts` `updateWorkPackageStatus` (L661–L995), with its guards inline in one `updateWorkPackageWithSync` callback:
  1. L681–L686: transition validity.
  2. L691–L714: BLOCKED → BLOCKED replacement. It has no PM exception for overwriting a `dependency` blocker (L704–L709).
  3. L719–L724: READY → IN_PROGRESS redirect.
  4. L730–L742: BLOCKED → IN_PROGRESS guard.
  5. L745–L762: `→ COMPLETE` Documentation-only. It also fires on same-state COMPLETE → COMPLETE, and then the criteria and freshness checks run too.
  6. L765–L776: `→ CANCELLED` PM-only.
  7. L779–L786: `canCompleteWorkPackage`.
  8. L789–L793: BLOCKED requires `blocked_by`.
  9. L797–L810: COMPLETE → IN_PROGRESS for PM or Documentation.
  10. L813–L833: IN_PROGRESS → READY.
  11. L838–L857: freshness compares documentation PASS against the implementation start.
  12. Mutations at L859–L924. BLOCKED → READY has **no agent guard**.
- `mcp-server/src/tools/work-package.ts` L651–L659: `autoCancelActivePipelines`.
- `mcp-server/src/tools/work-package.ts` L997+: `propagateDependencyUnblock` (BLOCKED → READY at L1037) and L1070+ `propagateDependencyReblock` (→ BLOCKED at L1108).
- `mcp-server/src/schema/validators.ts` L36 `isValidStatusTransition`, L114 `canCompleteWorkPackage` (criteria only).
- `mcp-server/src/utils/pipeline-maps.ts` L109 `PIPELINE_AGENT_MAP`, L162 `AGENT_PIPELINE_MAP`, L268 `resolveFailAgent`, L292 `getOrderedActiveStages`, L384 `firstActiveStage`, L395 `lastActiveStage`, L460 `validateActiveStages`.
  - `firstActiveStage(stages?: readonly PipelineType[] | null): PipelineType` and `lastActiveStage(...)` share one shape: fall back to `DEFAULT_PIPELINE_STAGES`, order via `getOrderedActiveStages`, docblock "Per §6.2.1: named helper…". These are the stage-vocabulary helpers a `terminalAgent` lookup composes.
  - Module imports (L13–L15): `zod`, `workflowManifest`, type-only `WorkPackageDetail`. It imports no other `src/utils/` module, so it is the leaf of the utils dependency graph.
- `mcp-server/src/tools/work-package.ts` guard order for → COMPLETE: the criteria check (L778–L786) runs before the freshness check (L835–L857). The criteria error lists every unmet criterion.
- `mcp-server/src/utils/workflow-helpers.ts` imports (L11–L18): `pipeline-maps.js`, `timestamp.js`, `gui/config.js`, `workflow-manifest-schema.js` and `schema/validators.js` (`isTerminalStatus`). It imports no tool module. `mcp-server/src/utils/pipeline-start.ts` L41 imports from it.
- `mcp-server/src/tools/pipeline.ts` L494–L523: auto-finalize on a terminal-stage PASS duplicates the completion predicate (criteria only) and does not consult `rework_requested`.
- `mcp-server/src/tools/work-package-admin.ts` L203–L235: reopen-cancelled sets READY or BLOCKED and does not touch `rework_requested` (the field does not exist yet).
- `mcp-server/src/utils/project-reset.ts` L402–L440: reset auto-cancels pipelines and sets the WP to IN_PROGRESS. The spec does not cover project reset.

### Established Patterns

- A pure guard chain used inside `updateWorkPackageWithSync`, which throws to abort the write and returns a typed outcome — `mcp-server/src/utils/pipeline-start.ts` (`applyPipelineStart`, `PipelineStartOutcome`).

### Structural Observations

- About 240 lines of guards and mutations sit in one updater callback, with five hand-written role lists. The completion predicate is also duplicated in `pipeline.ts` auto-finalize.
- The "enter READY" side effects (clear the blocker, clear the assignment, and from now on clear `rework_requested`) are scattered over four sites: the status update, dependency unblock, reopen-cancelled and the unclaim branch.

### Constraints

- Spec §21.11 order: validate `rework_stage` against a pipeline snapshot before auto-cancel.
- Throw-to-abort semantics of `updateWorkPackageWithSync`.

## Area: Pipeline Start

### Verified References

- `mcp-server/src/utils/pipeline-start.ts` L77–L200 `applyPipelineStart`:
  - Rework branch at L148–L160: `isDirectRework || isDownstreamRework`.
  - Circuit breaker at L162–L181, with the trip persisted.
  - Append at L184.
- Callers: `mcp-server/src/tools/pipeline.ts` (start) and `mcp-server/src/tools/begin-work.ts`.
- Spec `operations.md` L531–L571: `isTargetedRework`, clearing after creation only.

### Established Patterns

- A single start-guard implementation shared by both entry points (same module).

### Structural Observations

- No structural mismatch. The targeted predicate slots into the existing branch.

### Constraints

- A refused start keeps `rework_requested` (§21.74 persistence).

## Area: Recommendation Engines and Handoff

### Verified References

- `mcp-server/src/tools/workflow-next-action.ts`:
  - L351–L561 `getProjectManagerAction`, in the order P1, P2, P3, **3b (L431–L478, wall-clock only, no guard)**, 3c, 3d (L503–L548, no targeted branch, no `idle_hours`).
  - Role engines: `getDeveloperAction` L568, `getQaAction` L758, `getReviewerAction` L999, `getSecurityAuditorAction` L1244, `getReleaseEngineerAction` L1450, `getDocumentationAction` L1642. Each loops over WPs and returns early per priority.
  - `getDocumentationAction` L1744–L1800: FINALIZE_WP / UPDATE_CRITERIA check the **documentation** PASS only. §14.5a (finalisation by a non-Documentation terminal agent) is not implemented, and `next_steps` hard-code `agent: "Documentation"`.
- `mcp-server/src/tools/workflow-next-action-batch.ts` L221–L366 `getNextActionsCollector` is a separate, simplified re-implementation:
  - It covers no rework limits, no re-engagement, and only `qa` and `code-review` as downstream FAILs. It has no §14.5a.
  - `buildBatchNextSteps` L193–L203 hard-codes `"Documentation"` for FINALIZE_WP and UPDATE_CRITERIA.
  - Spec §14.9 requires the same logic as the single path.
- `mcp-server/src/utils/workflow-helpers.ts`: L166 `latestNonCancelledPipeline`, L191 `hasDownstreamFail`, L410 `mostRecentEffectivePipeline(wp): Pipeline | null` (any type, non-auto-cancelled), L442 `extractStalePipelineAction`, L479 `extractReworkAction`. There is no `wpClaimedDuration` export; the grace period is inline in PM 3b. Existing unit tests: `mcp-server/tests/utils/workflow-helpers.test.ts`.
- Dependency consequence for the new modules (2026-11-27): `wp-routing.ts` (`wpIdleHours` reads `mostRecentEffectivePipeline`) and `status-transition.ts` (effective-pipeline lookups) both import `workflow-helpers.ts`. A helper placed in `workflow-helpers.ts` therefore cannot import either new module without creating an import cycle.
- `mcp-server/src/tools/workflow-handoff.ts` L479–L599 `getProjectManagerHandoff`: step 2b (L524–L572) is the same stage walk as PM 3d, written a second time.
- `mcp-server/src/tools/help-content.ts` L65, L80, L424 ("Only the Documentation agent can set status to "COMPLETE""), L430–L436.

### Established Patterns

- Per-WP priority evaluation inside each role engine (comment "Per-WP priority evaluation from §14.2", L566).
- Shared payload builders in `workflow-helpers.ts` (`extractStalePipelineAction`, `extractReworkAction`).

### Structural Observations

- The stage walk is written twice (PM 3d and handoff step 2b), and §14.14 `hasPendingRoleAction` will need it a third time.
- The batch collector duplicates and has drifted from all six role engines. Every new priority would have to be added there by hand; this is the seventh routing site for REWORK (requested).
- Finalisation (FINALIZE_WP / UPDATE_CRITERIA) is implemented only in the Documentation engine.

### Constraints

- No new action names: targeted rework reuses `REWORK` (roles) and `ROUTE_PIPELINE_AGENT` (PM).

## Area: Personas

### Verified References

- `personas/ledger/src/content/3-developer.md` L129 and `personas/ledger/src/content/5-security-auditor.md` L209: "only the Documentation agent" marks WPs COMPLETE.
- `personas/ledger-support/src/content/ledger-doctor.md` L380–L396: the WP transition list, with "BLOCKED → READY (auto-unblock when dep completes)".
- `personas/ledger/src/meta/3-developer.yaml` (L7+ changelog block).
- `personas/docs/agents/project-manifest/constraints.md` L304 (rule 25): every persona change needs a version bump, date update and changelog entry.
- `personas/changelog.md` L3: `v3.40.0 - **WIP; UNRELEASED**`.
- `personas/ledger-support/src/content/ledger-wp-decomposer.md` L150–L152: the exit-gate rule "No new failures against a recorded baseline", with the baseline taken in a temporary git worktree on the base commit. There is no docs-only exception.

### Established Patterns

- Persona source edits are followed by `node scripts/build-personas.js` and the `--check` (hub `development-commands.md` Verification by Change Type).

### Structural Observations

- None beyond the stale sentences.

### Constraints

- The user's answer to scope question 1 was "(a)". Persona guidance recommending `rework_stage` (Documentation, Release Engineer, Ledger Doctor Repair 10) is therefore deferred. Only persona sentences that state the guards this plan changes are corrected.

## Area: Process Tooling

### Verified References

- `scripts/` holds the root scripts. `scripts/lib/` holds the testable cores, and `scripts/tests/*.test.js` holds the fixture tests (Vitest via root `package.json` `test:scripts`).
- Hub `docs/agents/project-manifest/development-commands.md` L106–L121: Verification by Change Type. The "Workflow logic" row (L114) names no anchor check.
- Hub `docs/agents/project-manifest/root-tooling.md`, root `README.md`: the root-script documentation targets (root `AGENTS.md` "Add or change a root-level script").

### Established Patterns

- Pure logic in `scripts/lib/`, tested with fixtures in `scripts/tests/` (insight `e832d2f4-…`; example `scripts/lib/insight-validation.js`).

### Structural Observations

- Anchor checking has so far been a throwaway script written per plan, so the pre-existing broken anchors were never fixed.

### Constraints

- Cross-platform policy: the script must be Node-only, with no shell utilities.

## Area: Manifests and Changelogs

### Verified References

- `mcp-server/docs/agents/project-manifest/constraints-workflow.md`:
  - L67 "Only the Documentation Agent Can Set COMPLETE"; L79 "Auto-Finalize on Terminal-Stage Pipeline PASS".
  - L123 "BLOCKED → BLOCKED Replaces the Blocker with Guards"; L153 "→ COMPLETE Freshness Check".
  - L167 "Reopening a COMPLETE Work Package Requires PM or Documentation"; L210 "Only CLAIMABLE_ROLES Can Claim Work Packages".
  - L416 "`active_pipeline_stages` Mutation: PM-Only, Guarded"; L483 "Rework Count Increments on Pipeline Retry"; L595 "PM Handoff Detects Pending Pipeline Stages".
- `mcp-server/docs/agents/project-manifest/api-surface.md` L290–L327 `ledger_update_work_package_status`. L310 says Documentation-only COMPLETE plus the old freshness check; L314 is the reopen list.
- `mcp-server/docs/agents/project-manifest/data-flows.md` L383+ (status update flow).
- `mcp-server/docs/agents/project-manifest/file-tree.md`, `constraints-testing.md` (exist).
- `mcp-server/AGENTS.md` L96–L117: Manifest Maintenance Rules. A new status-transition rule goes to the spec first, then `constraints-workflow.md` and `data-flows.md`; a new file goes to `file-tree.md`; a schema or validation change goes to `constraints.md` and `api-surface.md`.
- `mcp-server/changelog.md` L3 `v2.14.0 - **WIP; UNRELEASED**`; `changelog.md` L3 `v2.17.0 - **WIP; UNRELEASED**`. Releasing these is listed as a user action in the P06 synthesis.

### Constraints

- Changelog Convention (hub `constraints.md`): entries go into the open WIP version, lines are at most 100 characters, and module changelogs come first.

## Strategic Context

- **Strategy:** The long-term secondary goal is operational reliability of the headless orchestrator workflow. The server-side v2.10.0 implementation is the precondition for the orchestrator's §16.3e work (which stays deferred), and the generalized COMPLETE guard removes a server-side dead end for non-Documentation terminal stages.
- **Prior outcomes:**
  - P06 (spec v2.10.0, COMPLETE 2026-11-24) lists this plan as the home of the status-transition rules (Deferred item 2).
  - P04 rework-2 has been executed (`ledger_update_pipeline_stages` is in `mcp-server/changelog.md` v2.14.0), so P07's original dependency is satisfied.
- **Insights applied:**
  - `48ddd1e0-7cd0-4ee9-940d-900687c76dc9`: the §21.11 snapshot order; change the routing predicate in one place only.
  - `613eb471-d140-4117-a2ce-248fc9b2055b`: a cross-dispatch deadlock after a rework. This motivates a single stage-walk helper and `hasPendingRoleAction` integrity signalling; it does not claim to fix that deadlock.
  - `e832d2f4-7ace-4126-80c3-7f5be5ff62bd`: script logic goes in `scripts/lib/` with fixture tests.
  - `f389f9ce-86cc-4b4e-ac83-eb131fbdc29d`: plain-function modules for stateless helpers.
  - `ab304b5b-a928-447e-a5e3-ba496adadfba`: `LedgerStore` fixture paths need a `YYYY-MM-DD-name` basename.
- **Pending reconciliation not caused by this plan:** `53454e24-4329-4946-ab9f-3b94cd682f17` (the `.context/` regeneration insight) was flagged by P06 for the Knowledge Curator and still describes the removed CTX tooling.
