# Walkthrough & Appendices

> Part of the [Agent Workflow Specification](README.md).

---

## 22. Complete Workflow Walkthrough

A typical project follows this sequence:

### Phase 1: Planning & Setup

```
1. Planner creates implementation plan document
2. Project Manager initializes ledger (ledger_initialize_project)
3. Project Manager creates work packages (ledger_create_work_package × N)
   - WPs with dependencies start as BLOCKED
   - WPs with no dependencies start as READY
```

### Phase 2: Implementation Cycle (Per Work Package)

Shows the default 4-stage pipeline (`DEFAULT_PIPELINE_STAGES`). Additional stages are inserted at their canonical positions when included in the WP's `active_pipeline_stages` — see Phase 2d below.

```
4. Developer claims WP (ledger_claim_work_package)
   - READY → IN_PROGRESS
   
5. Developer starts implementation pipeline (ledger_start_pipeline type=implementation)
   - WP.assigned_to = "Developer"
   
6. Developer completes implementation (ledger_complete_pipeline type=implementation status=PASS)
   - Handoff note created: Developer → QA
   
7. QA starts QA pipeline (ledger_start_pipeline type=qa)
   - WP.assigned_to = "QA"
   
8. QA completes QA (ledger_complete_pipeline type=qa status=PASS)
   - Handoff note created: QA → next active stage (Reviewer or Security Auditor)
   
9. Reviewer starts code-review pipeline (ledger_start_pipeline type=code-review)
   - WP.assigned_to = "Reviewer"
   
10. Reviewer completes review (ledger_complete_pipeline type=code-review status=PASS)
    - Handoff note created: Reviewer → next active stage (Documentation or Release Engineer)
    
11. Documentation starts documentation pipeline (ledger_start_pipeline type=documentation)
    - WP.assigned_to = "Documentation"
    
12. Documentation completes docs (ledger_complete_pipeline type=documentation status=PASS)
    - Handoff note created: Documentation → Synthesis
    
13. Documentation marks WP as COMPLETE (ledger_update_work_package_status status=COMPLETE)
    - Documentation pipeline PASS verified
    - Acceptance criteria verified
    - pending_work_packages decremented
    - Dependency unblocking triggered
```

### Phase 2b: Rework Cycle (On Failure)

```
Example: QA fails
  
8b. QA completes QA (ledger_complete_pipeline type=qa status=FAIL)
    - Handoff note created: QA → Developer
    
8c. Developer starts new implementation pipeline (ledger_start_pipeline type=implementation)
    - rework_counts.implementation incremented (downstream QA FAIL detected via hasDownstreamFail)
    
8d. Developer completes fix (ledger_complete_pipeline type=implementation status=PASS)
    - Handoff note created: Developer → QA
    
8e. QA starts new QA pipeline (ledger_start_pipeline type=qa)
    - rework_counts.qa incremented (direct rework of qa FAIL)
    - hasNewUpstreamPassSince("implementation", "qa") = true
     
8f. Flow continues from step 8...
```

### Phase 3: Synthesis

```
14. (After all WPs reach COMPLETE or CANCELLED)
    Synthesis agent generates project report
    
15. Synthesis completes (ledger_complete_synthesis agentRole="Synthesis")
    - Agent guard: only Synthesis agent (or PM override)
    - synthesis_generated = true
    - If pending_work_packages == 0: project status → COMPLETE
```

### Phase 2c: Reopening a Completed WP

```
PM or Documentation decides WP needs more work:

1. ledger_update_work_package_status(WP-001, status=IN_PROGRESS, agent="Project Manager")
   - revision incremented
   - rework_counts reset to absent (fresh rework budget for new revision)
   - pending_work_packages incremented
   - synthesis_generated reset to false (stale synthesis invalidated)
   - Dependent WPs cascade-reblocked (READY/IN_PROGRESS → BLOCKED)
   - IN_PROGRESS pipelines on dependents auto-cancelled (auto_cancelled = true)
   
2. Pipeline cycle restarts from implementation (or any applicable pipeline)
```

### Parallel Work Packages

Multiple independent WPs (no mutual dependencies) can progress through the pipeline simultaneously. The batch action tool (`ledger_get_next_actions`) returns all actionable WPs for an agent, enabling parallel processing.

### Phase 2d: Full 6-Stage Pipeline (All Stages Active)

When a WP includes all six stages in its `active_pipeline_stages`:

```
Developer (implementation) → QA (qa) → Security Auditor (security-audit)
  → Reviewer (code-review) → Release Engineer (release-engineering)
  → Documentation (documentation) → COMPLETE
```

The additional steps between QA and Reviewer (Security Auditor) and between Reviewer and Documentation (Release Engineer) follow the same pattern:
- Security Auditor claims, starts `security-audit` pipeline, completes PASS/FAIL
  - FAIL → Developer (same rework loop as QA/Reviewer FAILs)
  - PASS → handoff to Reviewer
- Release Engineer claims, starts `release-engineering` pipeline, completes PASS/FAIL
  - FAIL → Release Engineer (self-rework, same pattern as Documentation)
  - PASS → handoff to Documentation

Inactive stages are skipped entirely when not in `active_pipeline_stages` — `resolveNextAgent` (§9.2) walks the canonical ordering to find the next active stage.

---

## Appendix A: Constant Reference

| Constant | Default Value | Description |
|----------|--------------|-------------|
| `DEFAULT_PIPELINE_STAGES` | `["implementation", "qa", "code-review", "documentation"]` | Default active stages when `active_pipeline_stages` is absent/null. Backward-compatible with pre-composable-stages ledgers. See [§4.2](data-model.md#42-pipeline-stage-constants) |
| `CANONICAL_PIPELINE_ORDERING` | `["implementation", "qa", "security-audit", "code-review", "release-engineering", "documentation"]` | Fixed ordering of all six pipeline types. All `active_pipeline_stages` must be subsequences of this. See [§4.2](data-model.md#42-pipeline-stage-constants) |
| `STALE_PIPELINE_HOURS` | 24 | Hours before a pipeline is considered stale |
| `MAX_REWORK_COUNT` | 5 | Circuit-breaker threshold: `MAX_REWORK_COUNT - 1` reworks run; the `MAX`-th rework start is refused and its counter increment persisted |
| `MAX_DISPATCHES_WITHOUT_PROGRESS` | 3 | Consecutive dispatches without progress before a headless orchestrator treats a routable WP as halted ([§16.3e](dependencies-and-rework.md#163e-headless-resolution-of-pm-review-actions)). Spec-only until the orchestrator implementation adds it to `shared/workflow-manifest.json` `constants`; its absence there is not drift |
| `MAX_HANDOFF_DEPTH` | 50 | Static floor for auto-handoff chain depth (runtime-configurable). Effective max = `max(50, total_work_packages × 30)` — see [§18.2.1](auxiliary-systems.md#1821-dynamic-effective-maximum) |

## Appendix B: Action Types Reference

| Action | Emitted By | Meaning |
|--------|------------|---------|
| `CREATE_WORK_PACKAGES` | PM | No WPs exist; PM should create them |
| `UNBLOCK_WP` | PM | WP blocked by non-dependency blocker; PM should investigate (headless: §16.3e) |
| `REVIEW_REWORK_LIMIT` | PM | WP hit per-pipeline rework limit; PM must cancel or restructure |
| `REVIEW_STALE` | PM | Stale pipeline detected; PM should coordinate with assigned agent (headless: §16.3e) |
| `REVIEW_ABANDONED` | PM | Defensive integrity check (§21.40): IN_PROGRESS WP with no IN_PROGRESS pipeline, idle and claimed for at least `STALE_PIPELINE_HOURS`, and no pipeline-role action derivable (`hasPendingRoleAction` §14.14 false) because `active_pipeline_stages` violates a structural rule (§9b.2 Rules 1–4) or a stage resolves to no owner. Unreachable on a validated ledger; carries `idle_hours` and `integrity_reason`. Fatal in headless runs (§16.3e) |
| `ROUTE_PIPELINE_AGENT` | PM | Idle IN_PROGRESS WP whose next stage has an owner (routing walk, priority 3d §14.1.2; a pending targeted rework is routed first, §14.15). Carries `idle_hours`; the owner continues the WP. Headless: dispatch the named agent, subject to `MAX_DISPATCHES_WITHOUT_PROGRESS` (§16.3e) |
| `GENERATE_SYNTHESIS` | Synthesis | All WPs terminal; generate report |
| `IMPLEMENT` | Developer | WP needs implementation |
| `RUN_QA` | QA | WP needs QA validation |
| `RUN_REVIEW` | Reviewer | WP needs code review |
| `RUN_SECURITY_AUDIT` | Security Auditor | WP needs security audit (only for WPs with `security-audit` in `active_pipeline_stages`) |
| `RUN_RELEASE_ENGINEERING` | Release Engineer | WP needs release engineering (only for WPs with `release-engineering` in `active_pipeline_stages`) |
| `WRITE_DOCS` | Documentation | WP needs documentation |
| `REWORK` | Any pipeline owner | Most recent pipeline FAIL (direct self-rework), downstream pipeline FAIL routed to this agent (downstream-triggered rework — Developer only, see §14.2), or targeted rework: a pending `rework_requested` naming this agent's stage, set by unblocking a `technical` blocker with `rework_stage` (§21.11, §14.15) |
| `WAIT_FOR_REWORK` | QA/Security Auditor/Reviewer | Most recent pipeline FAIL AND no upstream re-pass detected (`hasNewUpstreamPassSince` is false); another agent must fix first |
| `WAIT_FOR_DOWNSTREAM` | Developer | Most recent implementation is PASS, a downstream pipeline (QA/security-audit/code-review) has FAILed, but the downstream agent has not yet re-engaged since the Developer's fix (`hasDownstreamReengagedSince` §14.13 is false). Developer should wait rather than starting redundant rework. See [§21.52](edge-cases.md#2152-developer-downstream-rework-churn-prevention). |
| `WAIT` | Any | No actionable work available |
| `RESUME_OR_CANCEL` | Any | Stale pipeline detected; decide whether to resume or cancel |
| `BLOCK_FOR_REWORK_LIMIT` | Any pipeline owner | Per-pipeline rework limit reached; requires human intervention |
| `CONTINUE_PIPELINE` | Any pipeline owner | Active (non-stale) IN_PROGRESS pipeline exists for this agent's pipeline type; continue current work |
| `CLAIM_WP` | Any pipeline owner | READY WP available to claim (dependencies satisfied, unassigned or assigned to this agent) |
| `FINALIZE_WP` | Terminal agent (last-active-stage owner) | Last-active-stage pipeline PASS, all acceptance criteria met, freshness check passed; mark WP as COMPLETE. For default WPs this is Documentation; for verification-only WPs this is Reviewer; etc. (see §6.2.1) |
| `UPDATE_CRITERIA` | Terminal agent (last-active-stage owner) | Last-active-stage pipeline PASS and freshness check passed, but acceptance criteria not fully met; update criteria, rework, or escalate via BLOCKED with `technical` blocker (§21.24) |
| `REPAIR_TIMESTAMPS` | PM | Null timestamp detected on a pipeline where `started_at` or `completed_at` should be present; data integrity issue blocking downstream agent progress (see [§21.18](edge-cases.md#2118-null-timestamp-data-integrity)). Recommended (SHOULD) — not all implementations may emit this action. |
| `REPAIR_ORPHAN_BLOCKED` | PM | WP is BLOCKED with a `dependency` blocker but all dependencies are terminal; inconsistent state from cascade lock gap or interrupted operation (see [§21.20](edge-cases.md#2120-cascade-lock-gap-recovery)). Recommended (SHOULD) — implementations may auto-repair instead (headless: §16.3e). |

## Appendix C: Error Conditions Summary

| Operation | Error Condition | Description |
|-----------|----------------|-------------|
| Initialize | Ledger exists | Cannot re-initialize an existing project |
| Create WP | Dependency not found | Referenced WP ID does not exist |
| Create WP | Dependency cycle | Adding these dependencies would create a circular dependency |
| Create WP | Empty criteria | At least one acceptance criterion required |
| Create WP | Invalid active stages | `active_pipeline_stages` contains invalid types, empty array, duplicates, violates canonical ordering, or a stage's FAIL target owns no active stage at or before it (see [§9b.2](operations.md#9b2-active-pipeline-stages-validation)) |
| Claim WP | Wrong status | WP must be READY |
| Claim WP | Dependencies not met | All deps must be terminal |
| Claim WP | Assigned to other | Override required (PM or assignee only) |
| Claim WP | Non-pipeline agent | Only pipeline-owning agents and PM may claim (see [§21.49](edge-cases.md#2149-agent-role-guard-on-work-package-claiming)) |
| Start Pipeline | WP not IN_PROGRESS | Pipeline requires active WP |
| Start Pipeline | Pipeline type not active | `pipelineType` not in WP's `active_pipeline_stages` |
| Start Pipeline | Duplicate IN_PROGRESS | Same type already active |
| Start Pipeline | Prerequisite not met | Previous stage must be PASS |
| Start Pipeline | Missing agent role | `agentRole` parameter is required |
| Start Pipeline | Wrong agent role | Agent doesn't own this pipeline type (PM override allowed) |
| Start Pipeline | Re-validation needed | Prerequisite must re-PASS after upstream rework |
| Start Pipeline | Rework limit | Circuit breaker engaged |
| Complete Pipeline | No IN_PROGRESS pipeline | Nothing to complete |
| Complete Pipeline | WP not IN_PROGRESS | WP must be IN_PROGRESS (defense-in-depth against lock-gap races — see [§12.1](operations.md#121-algorithm)) |
| Complete Pipeline | Missing agent role | `agentRole` parameter is required |
| Complete Pipeline | Wrong agent role | Agent doesn't own this pipeline type (PM override allowed) |
| Unclaim WP | Active pipelines | Cannot unclaim WP with IN_PROGRESS pipelines |
| Unclaim WP | Wrong agent | Only PM or current assignee can unclaim |
| Update Status | Invalid transition | State machine violation |
| Update Status | Criteria not met | COMPLETE requires all criteria met |
| Update Status | Pipeline not passed | COMPLETE requires most recent pipeline of WP's last active stage to be PASS (see [§6.2.1](state-machines.md#621-dynamic-complete-guard-helpers)) |
| Update Status | Wrong agent | Only specific agents for specific transitions (COMPLETE: last-active-stage agent; see [§6.5](state-machines.md#65-agent-guards)) |
| Update Status | Missing blocker | BLOCKED requires blocked_by object |
| Update Status | Invalid rework_stage | A `technical` blocker's `rework_stage` is not an active stage, or is not strictly before the latest stage with a pipeline (§21.11, §21.76) |
| Update Status | Rework pending | COMPLETE refused while `rework_requested` is set (§14.15) |
| Update Status | Wrong agent (BLOCKED→BLOCKED) | Only PM or current assignee can modify blockers |
| Detect Project | Not found | No project matches the given path |
| Detect Project | Ambiguous | Multiple projects match |
| Complete Synthesis | WPs pending | Cannot complete synthesis while work packages are still pending |
| Complete Synthesis | No WPs | Cannot complete synthesis with zero work packages |
| Complete Synthesis | Wrong agent | Only Synthesis agent (or PM override) can complete synthesis |

### Soft Warnings (project comments, non-blocking)

| Operation | Warning Condition | Description |
|-----------|------------------|-------------|
| Create WP | Implementation without QA | `active_pipeline_stages` includes `implementation` but not `qa` (§9b.2 rule 5) |
| Create WP | Single-stage chain | `active_pipeline_stages` has exactly one entry (§9b.2 rule 6) |
| Create WP | Non-default composition | `active_pipeline_stages` differs from both `DEFAULT_PIPELINE_STAGES` and `CANONICAL_PIPELINE_ORDERING` (§9b.2 rule 7) |
| Complete Pipeline | Missing artifacts | PASS with empty/absent `artifacts.files_modified` (§12.1, [§21.64](edge-cases.md#2164-artifact-declaration-soft-warning)) |
