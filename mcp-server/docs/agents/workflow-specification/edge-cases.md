# Edge Cases & Invariants

> Part of the [Agent Workflow Specification](README.md).

---

## 21. Edge Cases & Invariants

### 21.1 Terminal Status Invariants

- `CANCELLED` is strictly terminal — no outward transitions allowed in the normal state machine
- `COMPLETE` is *normally terminal* but may be reopened to `IN_PROGRESS` by PM or Documentation (see [§6.2](state-machines.md#62-transition-table))
- Both `COMPLETE` and `CANCELLED` satisfy dependency requirements
- `isTerminalStatus()` returns `true` for both `COMPLETE` and `CANCELLED` for dependency checks and counter calculations

#### §21.1a Administrative Reopen of CANCELLED WPs

The `ledger_reopen_cancelled_wp` tool provides a PM-only administrative escape hatch that bypasses the normal terminal state machine without modifying it. This is the same pattern used by `ledger_reset_rework_count` (§16.3b), which bypasses the rework limit without modifying the limit rule.

**Behavior:**

- Only callable by `agent_role: "Project Manager"` — all other callers are rejected with `isError: true` before any disk I/O
- Target WP must be in `CANCELLED` status — non-CANCELLED targets return an error without modifying state
- A mandatory `reason` string is required; the tool writes an audit comment of type `reopen_cancelled` to `root.project_comments`
- **Dep-aware initial status:** Inside the atomic write, `canStartWorkPackage` is evaluated against the current root. If all upstream dependencies are `COMPLETE`, the WP transitions to `READY`; otherwise it transitions to `BLOCKED` with a `dependency` blocker describing the unmet deps. This matches `createWorkPackage` L306–316 semantics (single-write, no post-write second call needed).
- **Side effects (all applied atomically inside `updateWorkPackageWithSync`):**
  - `status` set to `READY` or `BLOCKED` (dep-aware)
  - `status_changed_at` stamped
  - `assigned_to` cleared (set to `null`)
  - `rework_counts` cleared (deleted)
  - Root summary entry (`root.work_packages[]`) synced: `status` and `assigned_to` updated
  - `root.pending_work_packages` incremented by 1 (CANCELLED was terminal; WP is now non-terminal)
  - `synthesis_generated` set to `false` via `clearSynthesisState()`
  - Audit comment of type `reopen_cancelled` appended to `root.project_comments`
- **Post-write:** `propagateDependencyReblock` is called to cascade-block any downstream READY/IN_PROGRESS WPs that were relying on the CANCELLED WP being terminal
- **State machine invariant preserved:** `isValidStatusTransition('CANCELLED', *)` continues to return `false` for all transitions. The tool operates as an explicit bypass, not a state machine extension.
- **Revision unchanged:** CANCELLED WPs never delivered output; revision tracks rework of delivered work, not recovery of unstarted intent.
- **Pipeline history preserved:** Existing pipelines are retained for audit trail purposes; freshness guards in the normal flow handle staleness organically.

### 21.2 Empty Project

- A project with zero WPs is never auto-healed to `COMPLETE`
- `getNextAction` with no WPs returns `CREATE_WORK_PACKAGES` for PM, `WAIT` for others

### 21.3 Acceptance Criteria

- At least one acceptance criterion is required when creating a WP
- Empty `acceptance_criteria` array is rejected
- `IN_PROGRESS → COMPLETE` requires ALL criteria to have `met: true`
- Unknown criteria text in updates is **appended** (not rejected)

### 21.4 Revision Counter

- Starts at 0 (or default initial value)
- Incremented **only** on `COMPLETE → IN_PROGRESS` transition
- Not incremented on any other transition
- On `COMPLETE → IN_PROGRESS`, `rework_counts` is also reset to absent (cleared) — see [§21.44](#2144-rework-count-reset-on-wp-reopen) for rationale

### 21.5 Pipeline Comment Agent Inference

- Pipeline-level comments do **not** have an explicit `agent` field
- Agent is inferred from the pipeline type via `PIPELINE_AGENT_MAP`
- Project-level comments **do** have an explicit `agent` field
- **Limitation:** In rework scenarios, the inferred agent is always the pipeline owner (e.g., "Developer" for `implementation`) regardless of which agent's feedback prompted the rework. Consumers should use handoff notes for cross-agent rework context.

### 21.6 Incident Comments

- Project comments with `type: "incident"` **require** a `context` object
- Context must include: `os`, `tool`, `resolved` (boolean)
- Optional: `work_package`, `workaround`

### 21.7 Metrics Extensibility

- The `metrics` object on pipelines is extensible (key-value map with predefined optional fields)
- Known fields: `test_coverage`, `tests_passed`, `tests_failed`, `security_issues`
- Additional arbitrary fields are accepted

### 21.8 Timestamps

- All timestamps use UTC ISO 8601 format: `YYYY-MM-DDTHH:MM:SSZ`
- Legacy formats accepted for reading: `YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DDTHH:MM:SS` (no Z)

### 21.9 WP Summary ↔ Detail Consistency

- WP summaries in the root index are a **subset** of WP detail data
- Summaries must always match corresponding detail files
- Dual-file atomic updates enforce this invariant
- Fields that must stay in sync: `work_package_id`, `status`, `assigned_to`, `dependencies`, `active_pipeline_stages`

### 21.10 Generalized COMPLETE Guard

Only the agent owning the WP's **last active stage** can mark a WP as COMPLETE. The last active stage is determined by `lastActiveStage(wp)` (§6.2.1) — the final entry in the WP's `active_pipeline_stages` (or `DEFAULT_PIPELINE_STAGES` when absent). The terminal agent is `PIPELINE_AGENT_MAP[lastActiveStage(wp)]`.

Additionally, the most recent pipeline of the last active stage must have PASS status, **and** that PASS must post-date the most recent pipeline start of the WP's **first active stage** (`firstActiveStage(wp)` — §6.2.1). This freshness check prevents a stale PASS (from before a WP reopen) from satisfying the COMPLETE guard. The effective pipeline chain is the WP's `active_pipeline_stages` — any valid subsequence of the canonical ordering:

```
Default:         Developer → QA → Reviewer → Documentation → COMPLETE
Full:            Developer → QA → Security Auditor → Reviewer → Release Engineer → Documentation → COMPLETE
Doc-only:        Documentation → COMPLETE
Verification:    Developer → QA → Reviewer → COMPLETE
```

No agent can skip active stages. The terminal agent cannot mark COMPLETE without having completed its own pipeline successfully, and a WP reopen invalidates any prior terminal-stage PASS.

> **Single-stage WPs:** When `firstActiveStage == lastActiveStage` (e.g., documentation-only WP `["documentation"]`), the freshness check passes vacuously — there is no earlier stage to compare against. The PASS of the single stage is sufficient.

> **Absent first-active-stage pipeline:** If no pipeline of the first active stage exists on the WP (which would require bypassing the normal pipeline ordering — see §8.1), the freshness check passes vacuously. The guard's purpose is to detect stale terminal-stage PASS after a WP reopen; without a first-active-stage pipeline, there is no reopen reference point to compare against. Implementations MAY treat this as an invariant violation and reject the transition, but the core specification does not require it.

### 21.11 Transition to BLOCKED Requires Blocker

Any transition to `BLOCKED` must provide a `blocked_by` object. Transitions to BLOCKED without a reason are rejected.

**`rework_stage` validation:** A `technical` blocker may carry an optional `rework_stage` (§3.5) naming the active stage that owns the fix. The ledger does not record which stage raised a blocker, so "not the raising stage" cannot be checked directly. Instead, the target must be ordered strictly before the latest active stage that has a pipeline, which excludes self-rework and forward targets and is derivable from the ledger. The rule is evaluated against the pipeline state **before** the transition's auto-cancel side effect (§6.2, §21.27), in this order:

```
validateReworkStage(wp, blocked_by):
  if blocked_by.rework_stage is absent: return OK              // untargeted blocker, see §21.43

  // (1) only technical blockers may carry a target
  if blocked_by.type != "technical": reject

  // (2) the target must be an active stage of this WP
  if blocked_by.rework_stage not in wp.active_pipeline_stages: reject

  // (3) snapshot the WP's pipelines BEFORE any transition side effect.
  //     The IN_PROGRESS -> BLOCKED transition auto-cancels IN_PROGRESS pipelines; if that ran
  //     first, the blocking stage's own pipeline would no longer count as the latest stage
  //     and the ordering check below would compare against the wrong stage.
  snapshot = copy(wp.pipelines)

  // (4) latest active stage with a non-auto-cancelled pipeline, taken from the snapshot
  latest = last stage S in wp.active_pipeline_stages
           such that snapshot has a pipeline of type S with auto_cancelled != true
  if latest is none: reject                                    // nothing has run yet

  // (5) strictly before that stage (rejects self-rework and forward targets)
  if index(blocked_by.rework_stage) >= index(latest): reject

  // (6) only now apply the transition side effects, including auto-cancel
  applyAutoCancel(wp)
  return OK
```

**Worked example:** Active stages `implementation → qa → code-review → documentation`. The first three stages have PASSed and `documentation` is IN_PROGRESS. The Documentation agent blocks the WP with a `technical` blocker:

- `rework_stage: "implementation"`, `"qa"` or `"code-review"` is **accepted** — each is strictly before `documentation`, the latest stage with a pipeline.
- `rework_stage: "documentation"` is **rejected** as self-rework — it is not strictly before itself.
- If auto-cancel ran *before* validation, the `documentation` pipeline would already be cancelled, the latest non-auto-cancelled stage would become `code-review`, and a `code-review` target would be wrongly rejected as self-rework. Snapshotting first avoids this.

See also §21.76 for the rejection cases and recovery.

### 21.12 Auto-Unblock Clears blocked_by

Both `BLOCKED → IN_PROGRESS` and `BLOCKED → READY` automatically clear the `blocked_by` field.

### 21.13 Unclaim (IN_PROGRESS → READY)

- Transition requires no IN_PROGRESS pipelines on the WP
- Allowed agents: Project Manager or current assignee (`wp.assigned_to`)
- Clears `assigned_to` (WP becomes unassigned)
- Does not affect `pending_work_packages` counter (both states are non-terminal)
- Use case: agent claimed the wrong WP, or PM reassigning before pipeline work begins

### 21.14 Direct Cancellation from COMPLETE

- `COMPLETE → CANCELLED` is allowed for Project Manager only
- This is a terminal-to-terminal transition: no counter change, no revision increment, no cascade reblock
- CANCELLED satisfies dependencies identically to COMPLETE, so downstream WPs remain unaffected
- Use case: feature rollback, or WP output determined to be unnecessary after completion

### 21.14b Pipeline Cancellation on WP Cancellation

- When a WP transitions `IN_PROGRESS → CANCELLED`, any IN_PROGRESS pipelines on the WP are set to FAIL with `auto_cancelled = true`, mirroring the `IN_PROGRESS → BLOCKED` behavior (§6.2)
- Without this, a cancelled WP could retain orphaned IN_PROGRESS pipelines that can never be completed (the WP is terminal)
- The `auto_cancelled` flag ensures these pipeline closures do not consume the rework budget (§21.27)
- `READY → CANCELLED` does not require this step — a READY WP cannot have IN_PROGRESS pipelines (pipeline creation requires WP status IN_PROGRESS per §11.1)

### 21.15 Cascade Reblock Warning for COMPLETE Dependents

- When a COMPLETE WP is reopened (COMPLETE → IN_PROGRESS), dependent WPs that are themselves COMPLETE are **not** reblocked (see [§15.5](dependencies-and-rework.md#155-cascade-reblocking-propagatedependencyreblock))
- Instead, a high-priority `warning` project comment is emitted for each such WP
- The Project Manager is responsible for reviewing these warnings and deciding whether to reopen the downstream WPs
- This avoids destructive cascading state changes while still surfacing the potential inconsistency

### 21.16 Per-Pipeline Rework Counts

- The `rework_counts` map tracks rework cycles independently per pipeline type
- Documentation and release-engineering self-rework do not consume the implementation rework budget — they increment only `rework_counts.documentation` and `rework_counts.release-engineering` respectively
- Downstream-triggered rework (e.g., QA fails → Developer restarts implementation) increments the **pipeline type being started** (implementation), not the pipeline that failed (qa)
- In a QA-fail rework chain, both `rework_counts.implementation` and `rework_counts.qa` increment per cycle — each counter independently tracks how many times that pipeline type has been retried (see [§11.2](operations.md#112-rework-count-semantics))
- Legacy `rework_count` scalar is migrated to `rework_counts.implementation` on first write

### 21.17 BLOCKED → BLOCKED Blocker Replacement

- When transitioning BLOCKED → BLOCKED, the new `blocked_by` replaces the existing one
- The transition requires the agent to be the **Project Manager** or the **current assignee** (`wp.assigned_to`) — see [§21.47](#2147-blocked--blocked-agent-guard) for the rationale
- A `dependency` blocker **cannot** be overwritten with a non-dependency type **unless the agent is the Project Manager** — this preserves auto-unblock eligibility for non-PM transitions while giving the PM an escape hatch for recording additional blockers discovered after initial blocking
- When a PM overwrites a `dependency` blocker with a non-dependency type, the `dependency` auto-unblock will no longer fire for that WP — the PM accepts responsibility for managing this
- All other blocker-type changes are allowed
- Use case: PM re-classifies a blocker (e.g., `technical` → `decision`) without unblocking first
- **Known latency — non-dependency → dependency re-classification:** If an assignee changes a WP's blocker from a non-dependency type (e.g., `technical`) to `dependency` *after* the referenced dependency WP has already reached terminal status, no auto-unblock fires. `propagateDependencyUnblock` (§15.4) is event-driven — it triggers when a dependency WP transitions to terminal, not on blocker re-classification. The WP remains BLOCKED until the PM detects it via `REPAIR_ORPHAN_BLOCKED` ([§21.20](#2120-cascade-lock-gap-recovery)) or manually unblocks. Implementations that need immediate auto-unblock on re-classification MAY invoke `propagateDependencyUnblock` as a side effect of the BLOCKED → BLOCKED transition when the new blocker type is `dependency`

### 21.18 Null Timestamp Data Integrity

- `started_at` is always set at pipeline creation; `completed_at` is always set at pipeline completion
- If either is null in a context where it should be present (e.g., `hasNewUpstreamPassSince`), this indicates a data integrity issue
- Implementations SHOULD emit a project comment of type `"warning"` when a null timestamp is encountered
- The system fails safe (returns `false` / does not trigger rework), but the anomaly must be surfaced for investigation
- **Progress-blocking risk:** The `false` default in `hasNewUpstreamPassSince` (§14.6) means a null timestamp causes the downstream agent (QA, Reviewer, Documentation) to receive `WAIT_FOR_REWORK` indefinitely — even if the upstream agent has already completed rework. This is the safer direction for data integrity (avoiding premature re-engagement on stale data) but it blocks progress until the timestamp is repaired
- **Recommended mitigation:** The PM's `REVIEW_STALE` action and the `ROUTE_PIPELINE_AGENT` action (§14.1.2, which carries `idle_hours`) will eventually surface the idle WP; `REVIEW_ABANDONED` is a defensive integrity check and is not the mitigation (§21.40). Implementations SHOULD additionally detect the null-timestamp condition during `getNextAction` and emit a specific `REPAIR_TIMESTAMPS` PM action so the anomaly is addressed promptly rather than waiting for the staleness threshold

### 21.19 Stale Pipeline Detection Limitations

- Stale detection fires via `getNextAction` for the pipeline's owning agent role (§14.2–§14.5, priority 2) **and** via the Project Manager's `REVIEW_STALE` action (§14.1.2, priority 3). The PM provides a cross-role safety net — if no agent of the correct role queries, the PM can still detect stale pipelines
- However, if *neither* the owning agent nor the PM queries `getNextAction`, a stale pipeline is never detected
- The 24-hour threshold means up to 23 hours of idle time if an agent crashes early in a pipeline
- Implementations may optionally expose a PM "check stale now" action to mitigate this gap
- In headless runs the orchestrator SHOULD apply the §21.68 recovery to all IN_PROGRESS pipelines on run start or resume rather than waiting for the threshold (§16.3e); `REVIEW_STALE` is never dispatched to a PM agent in headless runs

### 21.20 Cascade Lock Gap Recovery

- If a process crashes between the main update lock release and cascade lock acquisition, WP-level state may be inconsistent
- Cascade functions are idempotent — re-invoking them with the same arguments repairs the state
- Implementations SHOULD detect orphaned BLOCKED WPs (all dependencies terminal, blocker type is `dependency`) during `getNextAction` and either auto-repair or surface as a PM action

### 21.21 BLOCKED → IN_PROGRESS Agent Guard

- Manual `BLOCKED → IN_PROGRESS` transitions require the agent to be the Project Manager, the current assignee (`wp.assigned_to`), or the system (auto-repair path)
- This prevents arbitrary agents from unblocking WPs stuck on PM-owned blockers (`decision`, `external`, `technical`)
- `BLOCKED → READY` (the auto-unblock path from §15.4) remains system-only and has no manual agent guard

### 21.22 Re-Validation Guard on Pipeline Start

- The re-validation guard operates in two layers, both enforced in `startPipeline` ([§11.1](operations.md#111-algorithm)):
  1. **Upstream rework check (unconditional):** Regardless of whether the current pipeline type has ever run, the guard checks if any upstream pipeline (via `getUpstreamTypes` §8.5) was started after the prerequisite PASSed. If upstream rework is detected, the prerequisite must re-PASS. This catches first-run stage-skipping, rework-induced staleness, and WP reopen scenarios.
  2. **Temporal consistency check (same-type re-runs only):** When the current pipeline type has been run before (`effectiveSamePipelines` is non-empty, excluding auto-cancelled per §21.27), the guard verifies the prerequisite PASSed after the most recent effective run. If the prerequisite is temporally stale but no upstream rework occurred, this is a self-rework scenario — the guard allows the pipeline to start.
- This prevents skipping intermediate validation stages after upstream rework (e.g., starting `code-review` with a stale QA PASS that validated an older implementation — even when the pipeline type has never run before or the last run FAILed)
- The temporal baseline for the same-type check uses `effectiveSamePipelines` (filtered to exclude auto-cancelled) rather than all pipelines of the same type. This ensures an auto-cancelled pipeline's timestamp does not shift the comparison, consistent with the §21.27 invariant that auto-cancelled pipelines are excluded from quality-related decisions
- The upstream rework check naturally distinguishes self-rework from genuine upstream invalidation: in a self-rework scenario (e.g., documentation retrying after its own FAIL), no upstream pipeline was started after the prerequisite PASSed, so `hasUpstreamRework` is `false` and the guard does not fire
- Complements the recommendation engine's `hasNewUpstreamPassSince` logic (§14.6) with a hard enforcement gate that covers all scenarios including WP reopens and first-run pipeline starts

### 21.23 Mandatory Agent Role on Pipeline Start

- The `agentRole` parameter is **required** when calling `startPipeline`
- The agent must match the pipeline owner defined in `PIPELINE_AGENT_MAP` (§9.1)
- **PM override:** The Project Manager may start any pipeline type (e.g., restarting a stale pipeline on behalf of an absent agent)
- This ensures pipeline ownership (§4.1) is enforced at the tool level, not just advised by the recommendation engine

### 21.24 Documentation FAIL Escalation

- When a documentation pipeline FAILs due to underlying code issues (not documentation quality), the Documentation agent should set the WP to BLOCKED with a `technical` blocker; it SHOULD set `rework_stage: "implementation"` on that blocker so the rework is routed automatically (§3.5, §21.11)
- This surfaces the issue to the Project Manager via the UNBLOCK_WP action (§14.1.2)
- The `FAIL_ROUTING_MAP` routes documentation failures to Documentation (self-rework) by design — the blocker mechanism handles the exceptional case of code-caused documentation failures
- After the PM unblocks the WP, a targeted blocker (`rework_stage` set) routes the rework to the Developer automatically via `rework_requested` (§14.15). Without `rework_stage`, manual coordination is required to route work to the Developer — see [§21.43](#2143-post-technical-blocker-unblock-routing-untargeted-blockers) for the expected PM workflow
- See [§9.3](pipeline-routing.md#93-fail_routing_map) for the routing map and escalation path

### 21.25 Recommendation Engine Priority Semantics

- In QA (§14.3) and Reviewer (§14.4) action logic, the `hasNewUpstreamPassSince` check (re-engagement after rework) is evaluated **before** the WAIT_FOR_REWORK check — this prevents short-circuiting on a stale FAIL when the upstream agent has already completed rework
- In Developer action logic (§14.2), downstream-triggered rework (QA/review FAIL where implementation is still PASS) is a separate priority from direct rework (most recent implementation is FAIL) — this ensures the Developer is told to rework even when the most recent implementation pipeline PASSed but a downstream pipeline FAILed
- In Developer handoff logic (§13.1), FAIL conditions for rework are checked before PASS conditions for next-stage handoff, consistent with the §13.2 short-circuit semantics invariant

### 21.26 Synthesis Generated Reset on WP Reopen

- When a COMPLETE WP is reopened (COMPLETE → IN_PROGRESS), the project-level `synthesis_generated` flag is reset to `false`
- This prevents a stale synthesis report from satisfying the project completion condition after rework
- Without this reset, self-healing rule 1 (§17.2) would auto-complete the project once the reworked WP re-completes — without the Synthesis agent re-running to incorporate the changes
- `propagateDependencyReblock` (§15.5) also resets `synthesis_generated` (and clears `synthesis_generated_at`) as a crash-recovery safety net
- After rework completes and all WPs are terminal, self-healing rule 1c preserves `IN_PROGRESS` (pending=0 but synthesis_generated=false), correctly requiring Synthesis to re-run

### 21.27 Auto-Cancelled Pipelines

- When a pipeline is cancelled by system automation (cascade reblock via §15.5, or manual IN_PROGRESS → BLOCKED transition via §6.2), the `auto_cancelled` flag is set to `true`
- Auto-cancelled pipelines are **excluded** from rework detection, circuit breaker calculations, and prerequisite checks:
  - `hasDownstreamFail` (§11.3): filters out auto-cancelled pipelines
  - `isMostRecentPipelineFail` (§14.7): filters out auto-cancelled pipelines
  - `hasNewUpstreamPassSince` (§14.6): filters out auto-cancelled pipelines from downstream history
  - Rework detection in `startPipeline` and `ledger_begin_work` (§11.1): uses filtered `effectiveSamePipelines` that excludes auto-cancelled
  - Re-validation guard in `startPipeline` (§11.1): uses filtered `effectiveSamePipelines` for the temporal baseline, ensuring auto-cancelled pipelines do not shift the comparison timestamp
  - Prerequisite check in `startPipeline` and `ledger_begin_work` (§11.1, §8.2): filters out auto-cancelled pipelines; a WP with `[impl PASS, impl FAIL(auto_cancelled)]` correctly allows QA to start — the auto-cancelled FAIL does not mask the genuine PASS
- This prevents external interruptions (dependency reopening, manual blocking) from consuming the per-pipeline rework budget (§16.2) intended for quality failures
- The `auto_cancelled` field is `false` or absent for all pipelines created by normal `startPipeline` flow; it is only set to `true` by system automation

### 21.28 All-Cancelled Project Synthesis

- A project where **all** WPs are CANCELLED (none COMPLETE) still proceeds through Synthesis and can reach COMPLETE
- This is intentional: the Synthesis agent’s role is to generate a final project report documenting outcomes, including documenting why all work was cancelled
- If this behavior is undesirable for a given implementation, it can be guarded by checking `root.work_packages.some(wp => wp.status == "COMPLETE")` before calling `completeSynthesis`. This guard is **not** part of the core specification to keep the state machine simple

### 21.29 Documentation FAIL Self-Referential Handoff

- When a documentation pipeline FAILs, the `FAIL_ROUTING_MAP` routes to Documentation (self-rework), producing a handoff note where `from_agent == to_agent == "Documentation"`
- This self-referential handoff note is intentional and serves as an audit trail:
  - It records the failure context (via `notes`) even when the same agent handles the rework
  - In multi-session workflows, a new Documentation agent instance benefits from the handoff notes left by the prior instance
  - The `getHandoffNotesForAgent` function (§14.10) will return these notes, giving the Documentation agent its own failure context when re-engaging
- Implementations that find self-referential notes noisy may optionally suppress them in UI display, but SHOULD preserve them in storage for auditability

### 21.30 Planner Handoff vs. Recommendation Disconnect

- The Planner handoff function (§13.1) returns `READY_FOR_PM` when no WPs exist, while `getNextAction` for the Planner role (§14.1.1) always returns `WAIT`
- This is intentional: the Planner operates **before** the ledger exists (it creates the plan document that the PM uses to initialize the ledger). The handoff function reflects the Planner’s view of project readiness ("PM should act next"), while `getNextAction` reflects available ledger-based actions (none for Planner)
- Implementations should not attempt to reconcile these two systems for the Planner role — the disconnect is a consequence of the Planner’s unique pre-ledger position in the workflow

### 21.31 Mandatory Agent Guard on Synthesis Completion

- The `completeSynthesis` function requires an `agentRole` parameter (added for parity with all other guarded transitions)
- Only the **Synthesis** agent (or **Project Manager** as override) can complete synthesis
- This prevents arbitrary agents from marking synthesis as complete, consistent with the enforcement philosophy applied to `→ COMPLETE` (Documentation only) and `→ CANCELLED` (PM only) WP transitions

### 21.32 CANCELLED Self-Transition Prohibition

- `CANCELLED → CANCELLED` is **not** a valid transition, even as a same-state no-op (see [§6.2](state-machines.md#62-transition-table))
- CANCELLED is strictly terminal with no outward transitions, including self-transitions
- This resolves the potential ambiguity between the general same-state rule ("always valid no-op") and the transition table ("Terminal — no outward transitions") in favor of the transition table
- Implementations should reject any `updateWorkPackageStatus` call that targets a CANCELLED WP, regardless of the requested target status

### 21.33 Active Pipeline Continuation

- When an agent calls `getNextAction` and has an active (non-stale) IN_PROGRESS pipeline of their owned type, the recommendation engine returns `CONTINUE_PIPELINE` (see §14.2–§14.5)
- `CONTINUE_PIPELINE` takes priority over rework and new-work recommendations (but not over rework-limit checks or stale-pipeline checks) — the agent should finish current work before context-switching
- In multi-session workflows where a new agent instance inherits an active pipeline from a prior instance, `CONTINUE_PIPELINE` provides explicit acknowledgment of the in-progress work
- The batch action system (§14.9) may return `CONTINUE_PIPELINE` for one WP alongside rework/new-work actions for other WPs, enabling the agent to see the full picture
- If upstream rework has occurred while the pipeline is active (detectable via `hasNewUpstreamPassSince`), the active pipeline may be validating stale results. The recommendation engine does not prescribe cancellation — the agent should evaluate whether to complete with FAIL and restart, or finish and re-validate

### 21.34 Terminal-Stage PASS to COMPLETE Finalization Gap

- After the WP's last active stage pipeline PASSes, the WP remains IN_PROGRESS until the terminal agent (the agent owning the last active stage — see §6.2.1) explicitly calls `updateWorkPackageStatus(COMPLETE)`
- The `FINALIZE_WP` recommendation (§14.5, §14.5a) bridges this gap by advising the terminal agent to mark the WP as COMPLETE when all conditions are satisfied (last-active-stage PASS, all acceptance criteria met, freshness check passed)
- Without `FINALIZE_WP`, an agent that completes the terminal pipeline but forgets to update the WP status would leave the WP stranded in IN_PROGRESS with no further recommendations
- Self-healing (§17) does not catch this case because the WP is legitimately IN_PROGRESS — the gap is at the recommendation level, not the state level

### 21.35 Single Blocker Metadata Limitation

- The `blocked_by` field on WorkPackageDetail (§3.3) is a single `Blocker?` object, not an array
- When cascade reblock (§15.5) fires for multiple dependencies simultaneously, only the last-written blocker is preserved — earlier blockers are overwritten
- This does **not** affect correctness: `propagateDependencyUnblock` (§15.4) checks **all** dependencies regardless of the `blocked_by` text; a WP is only unblocked when every dependency is terminal
- However, the `blocked_by` metadata may not reflect the complete set of blocking dependencies, which reduces diagnostic visibility for the Project Manager
- Implementations that need full multi-blocker visibility may extend `blocked_by` to an array or maintain a separate blocker history log — this is an optional enhancement beyond the core specification

### 21.36 Agent Role Validation on Pipeline Completion

- The `completePipeline` function requires an `agentRole` parameter (§12.4), mirroring the existing guard on `startPipeline` (§11.1.2)
- Only the pipeline owner (per `PIPELINE_AGENT_MAP` §9.1) or the Project Manager (override) may complete a pipeline
- This prevents agents from completing pipelines they do not own, which could bypass the workflow's separation of concerns (e.g., a Developer completing a QA pipeline)
- The PM override enables operational recovery scenarios such as force-failing a stale pipeline on behalf of an absent agent

### 21.37 CLAIM_WP Recommendation for READY Work Packages

- All pipeline-owning agents (Developer, QA, Reviewer, Documentation) include `CLAIM_WP` as a final-priority recommendation for READY WPs (§14.2–§14.5)
- **Developer** sees `CLAIM_WP` for READY WPs that are either unassigned or assigned to "Developer" — this is the primary path for freshly created WPs
- **QA, Reviewer, Documentation** see `CLAIM_WP` only for READY WPs assigned to them — this covers the post auto-unblock scenario (§15.4), where a WP returns to READY with `assigned_to` preserved
- `CLAIM_WP` is always the lowest priority — rework, active pipelines, and new pipeline starts all take precedence
- The claiming operation (`claimWorkPackage` §10.1) still enforces all its own guards (status check, assignment check, dependency check), so the recommendation is advisory

### 21.38 Synthesis Staleness After COMPLETE → CANCELLED

- When a WP transitions `COMPLETE → CANCELLED` (§6.2, §21.14), `synthesis_generated` is **not** reset
- The project remains `COMPLETE` (all WPs still terminal, synthesis done) but the synthesis report now inaccurately describes the cancelled WP as `COMPLETE`
- This is a known limitation: the PM made a deliberate choice to cancel, and the synthesis captured outcomes at the time of generation
- Implementations that require an up-to-date synthesis after cancellation should either (a) have the PM reopen the project via a non-cancelled WP's `COMPLETE → IN_PROGRESS` transition (which resets `synthesis_generated`), or (b) add an optional `COMPLETE → CANCELLED resets synthesis_generated` rule as an implementation-specific extension
- This behavior is consistent with the principle that `COMPLETE → CANCELLED` is a lightweight terminal-to-terminal transition with minimal side effects (no counter change, no cascade reblock, no revision increment)
- **Contrast with §21.51:** WP creation on a COMPLETE project **does** reset `synthesis_generated` because it introduces *new* work that the prior synthesis never covered. `COMPLETE → CANCELLED` only removes existing work — the synthesis report is stale but not *missing* coverage. This asymmetry is intentional: new work always invalidates synthesis; post-hoc cancellation is a PM judgment call

### 21.39 Orphaned IN_PROGRESS WP with Null `assigned_to`

- If data corruption or an interrupted operation leaves an `IN_PROGRESS` WP with `assigned_to` set to `null`, no agent's recommendation engine will match it via assignment-based checks
- The WP is not fully orphaned: `startPipeline` (§11.1) auto-updates `assigned_to` to the pipeline owner, so the WP becomes visible to the correct agent once a pipeline is started
- However, if no pipeline is active (e.g., the WP was claimed and the agent crashed before starting a pipeline), the WP has no owning agent and no recommendation will surface it
- Self-healing (§17) does not cover WP-level field integrity — it only repairs project-level counters and status
- **Mitigation:** An IN_PROGRESS WP with null `assigned_to` is routed by `ROUTE_PIPELINE_AGENT` (§14.1.2, priority 3d) and by the owning role's engine (§14.14), neither of which consults `assigned_to`; the owner's `startPipeline` call restores `assigned_to`. No re-claim or unclaim is needed

### 21.40 Abandoned WP Detection (No Derivable Next Actor)

- An IN_PROGRESS WP is "abandoned" when it has no IN_PROGRESS pipeline, no pipeline completed within `STALE_PIPELINE_HOURS` (or no pipelines at all), has been IN_PROGRESS for at least `STALE_PIPELINE_HOURS`, **and** `hasPendingRoleAction` (§14.14) is false — the ledger yields no pipeline-role action for it
- Idleness alone is not abandonment. An idle WP whose next stage has an owner is reported by `ROUTE_PIPELINE_AGENT` (§14.1.2 3d) with `idle_hours`; the owner continues it (§11.1.2). A crashed or disconnected agent is one cause of idleness; a paused automated run is another (§16.3e), and the ledger cannot tell them apart
- **Grace period:** unchanged — the WP must have been IN_PROGRESS for at least `STALE_PIPELINE_HOURS` (`wpClaimedDuration`, §14.12)
- **This condition is unreachable on a validated ledger** (§14.14 invariant). `REVIEW_ABANDONED` (§14.1.2 3b, positioned after `REVIEW_STALE` and `ROUTE_PIPELINE_AGENT`) is a defensive integrity check: it fires only when `active_pipeline_stages` violates a structural rule (§9b.2 Rules 1–4; Rule 5 is excluded because legacy chains are valid stored data, §21.72) or a stage resolves to no owner, e.g. after a hand edit, and reports the cause as `integrity_reason`
- The PM can: (a) repair the WP's active stages (§12.3c) so that routing resumes; (b) cancel it (§21.1) if the WP cannot be made consistent
- In headless runs the action is fatal (§16.3e)
- Null-`assigned_to` and PM-claimed WPs (§21.39, §21.49) are not abandoned by this definition: 3d routes them

### 21.41 PM Override Handoff Note Attribution

- When the Project Manager uses the override to complete a pipeline (§12.1, §12.4), the handoff note's `from_agent` is set to `"Project Manager"` (the actual acting agent), not the pipeline owner
- This ensures the audit trail accurately reflects who took the action, which is especially important for operational recovery scenarios (e.g., PM force-failing a stale pipeline)
- The `to_agent` field still uses the standard routing maps (`resolveNextAgent` §9.2 for PASS, `FAIL_ROUTING_MAP` §9.3 for FAIL), preserving correct routing semantics
- In non-override scenarios, `from_agent` remains the pipeline owner per `PIPELINE_AGENT_MAP`, which is the expected behavior

### 21.42 Transitive Cascade Reblock Limitation

> **⚠ Safety-critical implementations should evaluate the recursive extension described below.** The compounding effects of this limitation can produce stale pipeline results that bypass both the re-validation guard and the recommendation engine's advisory checks.

- `propagateDependencyReblock` (§15.5) only reblocks **direct** dependents of the reopened WP. Transitive dependents (WPs that depend on a direct dependent, not on the reopened WP itself) are **not** automatically reblocked
- **Example:** WP-001 → WP-002 → WP-003 (dependency chain). If WP-001 is reopened: WP-002 (depends on WP-001) is reblocked, but WP-003 (depends on WP-002, not WP-001) continues executing — even though its transitive dependency chain is now broken
- **State-machine integrity is preserved:** WP-003 cannot reach COMPLETE because WP-002 (its dependency) is now BLOCKED (non-terminal), so the dependency check in `claimWorkPackage` (§10.1) and the general terminal-dependency invariant prevent WP-003 from progressing past its current state. However, any in-flight pipelines on WP-003 continue executing against potentially invalidated assumptions, which may result in wasted work and produce misleading pipeline PASS results (e.g., a QA PASS on WP-003 while WP-001 is being reworked)
- **Mitigation:** The wasted work is bounded — WP-003 cannot claim new WPs or mark itself COMPLETE while WP-002 is non-terminal. When WP-002 is eventually unblocked and re-completed, WP-003's work may still be valid (or the Reviewer/QA will catch inconsistencies in their pipeline passes)
- **Stale prerequisite interaction (compounding gap):** Beyond wasted work, the continued execution produces pipeline PASS results that persist after WP-002 eventually re-completes and unblocks WP-003. These stale PASSes may satisfy prerequisite checks for later pipeline types — e.g., a QA PASS on WP-003 (validating the pre-reopen state of WP-001) could allow `startPipeline(type=code-review)` to proceed without re-running QA. Note that the re-validation guard's upstream rework check ([§11.1.1](operations.md#1111-re-validation-guard)) **does** catch intra-WP stale prerequisites (including after WP reopens), but it operates within a single WP — it cannot detect cross-WP staleness caused by transitive dependency changes. The remaining gap compounds because: (1) the recommendation engine's `hasNewUpstreamPassSince` only compares adjacent pipeline types within a single WP, not across the dependency graph; (2) cascade reblock is limited to direct dependents by design. For longer dependency chains (A → B → C → D), nodes further from the reopened WP have progressively less protection against stale state
- **Recommended extension for safety-critical implementations:** Extend `propagateDependencyReblock` with recursive traversal of the dependency graph, applying the same auto-cancelled pipeline closure pattern and dependency blocker to all transitive dependents. This eliminates the compounding gap at the cost of broader state disruption on reopen. Implementations that adopt this extension should use a visited-set to prevent infinite traversal in case of (invalid) cyclic dependencies
- **Lighter-weight alternative:** See [§21.59](#2159-cross-wp-staleness-after-dependency-reopens) for a `completePipeline` dependency freshness check that detects cross-WP staleness at the point of consumption without pre-emptive cascade disruption

### 21.43 Post-Technical-Blocker Unblock Routing (Untargeted Blockers)

- Since v2.10.0 a targeted technical blocker (one carrying `rework_stage`, §3.5) routes automatically after unblock via `rework_requested` (§14.15). This section covers **untargeted** blockers only
- When a Documentation agent sets a WP to BLOCKED with a `technical` blocker (§21.24) and the PM subsequently unblocks it (BLOCKED → IN_PROGRESS per §6.2), the WP returns to IN_PROGRESS with `assigned_to` still set to "Documentation" (the last pipeline agent)
- The recommendation engine for Developer will **not** automatically surface this WP for code rework: no implementation FAIL exists (§14.2 priority 4), no downstream FAIL routed to Developer exists because documentation FAIL is self-rework per FAIL_ROUTING_MAP (§14.2 priority 5), and the WP already has an implementation pipeline (§14.2 priority 6)
- **Expected PM workflow after unblocking:** The PM must manually coordinate the code rework. Options include: (a) unclaim the WP (IN_PROGRESS → READY, which clears `assigned_to`, requires no IN_PROGRESS pipelines — see §21.13), then have the Developer re-claim it; (b) start an implementation pipeline on behalf of the Developer via PM override (§11.1.2); (c) use a project comment to notify the Developer of the required rework
- This dead zone is a consequence of the `FAIL_ROUTING_MAP` deliberately routing documentation failures to Documentation (self-rework) rather than Developer. The blocker mechanism (not the pipeline routing system) is the escalation path for code-caused documentation failures, and the PM is responsible for the subsequent coordination

### 21.44 Rework Count Reset on WP Reopen

- When a COMPLETE WP is reopened (COMPLETE → IN_PROGRESS), the `rework_counts` map is **reset to absent** (cleared), restoring the full rework budget for the new revision cycle
- Without this reset, rework iterations accumulated in a prior revision would carry over, causing the circuit breaker (§16.3) to trip prematurely — potentially on the first rework attempt of the new cycle. A PM encountering `REVIEW_REWORK_LIMIT` on a freshly reopened WP would have no actionable path forward other than cancellation
- The reset is intentional: the `revision` counter (§21.4) already tracks how many times a WP has been reopened, providing the project-level signal that a WP is churning. Per-pipeline rework counts measure iteration intensity *within* a single revision, and should start fresh when the PM or Documentation makes a deliberate decision to reopen
- Implementations MUST clear `rework_counts` as part of the COMPLETE → IN_PROGRESS transition, alongside the existing `revision` increment and `synthesis_generated` reset

### 21.45 Reopened WP Can Re-Complete Without New Pipeline Work

- After COMPLETE → IN_PROGRESS, if no new first-active-stage pipeline starts, the old last-active-stage PASS may still satisfy the freshness check (it post-dates the old first-active-stage start). If all acceptance criteria remain `met: true`, the terminal agent can immediately call `updateWorkPackageStatus(COMPLETE)` without any substantive rework
- This is **by design**: the PM or terminal agent who reopened the WP is responsible for setting up meaningful rework — e.g., by modifying acceptance criteria, starting a new pipeline, or adding handoff notes describing the required changes. The state machine enforces structural integrity (pipeline ordering, agent guards, freshness) but does not enforce that "useful work was done"
- **Mitigation:** If implementations want to prevent no-op re-completions, they MAY add a guard requiring at least one pipeline started after the COMPLETE → IN_PROGRESS transition. This is an optional enhancement beyond the core specification

### 21.46 PM Handoff Single-Return for Multiple READY WPs

- The Project Manager handoff function (§13.1) iterates READY WPs and returns on the first match (per §13.2 short-circuit semantics). If multiple READY WPs exist with different `assigned_to` values, only the first WP's assigned agent determines the handoff status
- This is a known limitation of the single-return handoff model: the PM handoff gives a single-agent picture when multiple agents should potentially be engaged simultaneously
- **Mitigation:** The batch action system (§14.9) compensates at the recommendation level — `getNextActions` returns all actionable WPs, enabling parallel engagement. The handoff limitation affects only the auto-handoff routing (§18), which can only target one agent per cycle. In practice, the auto-handoff chain will process READY WPs sequentially across multiple handoff cycles, eventually engaging all required agents
- Implementations that need parallel agent activation should use the batch action system rather than relying on the single-return handoff status

### 21.47 BLOCKED → BLOCKED Agent Guard

- The `BLOCKED → BLOCKED` same-state transition requires the agent to be the **Project Manager** or the **current assignee** (`wp.assigned_to`) — see §6.2 and §6.5
- This prevents arbitrary agents from modifying blockers on WPs they do not own, consistent with the agent guard philosophy applied to `BLOCKED → IN_PROGRESS` (PM/assignee/system) and other guarded transitions
- Without this guard, any agent could overwrite a PM-managed blocker (e.g., `decision`, `technical`), undermining the PM's blocker-management responsibility
- The current assignee is permitted because they may have additional context about the blocking condition (e.g., a Developer discovering that a `technical` blocker also has a `decision` component)

### 21.48 Consolidated Reopen Workflow Guidance

When a COMPLETE WP is reopened (COMPLETE → IN_PROGRESS), the state machine enforces structural invariants (revision increment, rework count reset, synthesis invalidation, cascade reblock — see [§6.2](state-machines.md#62-transition-table) and [§15.5](dependencies-and-rework.md#155-cascade-reblocking-propagatedependencyreblock)), but does **not** enforce that meaningful rework is performed before the WP re-completes. This is documented in §21.45 and §21.34.

The following describes the expected PM/agent workflow after a COMPLETE → IN_PROGRESS reopen:

1. **PM sets up rework context:** After reopening, the PM should perform one or more of:
   - Modify acceptance criteria to reflect the new requirements (e.g., mark criteria as `met: false`, add new criteria)
   - Start a new `implementation` pipeline on behalf of Developer via PM override ([§11.1.2](operations.md#1112-agent-role-validation))
   - Add handoff notes or project comments describing the required changes
   - Add or update the WP's `blocked_by` if the rework depends on external factors
2. **Pipeline agents re-engage:** Once the PM has set up the rework context:
   - The Developer should be routed to the WP (via handoff or recommendation engine) to start a new implementation pipeline
   - QA, Security Auditor (when active), Reviewer, Release Engineer (when active), and Documentation should re-engage in sequence after implementation re-PASSes. Both the recommendation engine's `hasNewUpstreamPassSince` ([§14.6](recommendations.md#146-hasnewupstreampasssince-algorithm)) and the re-validation guard ([§11.1.1](operations.md#1111-re-validation-guard)) correctly handle the WP reopen case — the guard's upstream rework check detects the new implementation pipeline and blocks downstream stages from starting with stale prerequisites
3. **Without PM intervention:** If the PM (or terminal agent who initiated the reopen) does not set up rework context:
   - All prior pipelines remain PASS — no agent receives rework/implement recommendations
   - The terminal agent receives `FINALIZE_WP` (§14.5, §14.5a) because all acceptance criteria are still met and the old last-active-stage PASS satisfies the freshness check against the old first-active-stage start
   - The WP can be immediately re-completed without any new pipeline work — a "no-op reopen"

- **Mitigation for no-op reopens:** Implementations that want to prevent this MAY add a guard requiring at least one pipeline started after the COMPLETE → IN_PROGRESS transition before allowing the WP to transition back to COMPLETE. This is an optional enhancement beyond the core specification (see §21.45)
- **Terminal-agent-initiated reopens:** When the terminal agent (rather than the PM) reopens a WP, the same structural side effects apply (revision increment, rework count reset, synthesis invalidation, cascade reblock of dependents — potentially cancelling their in-flight pipelines). Because the cascade damage to dependents is irreversible (auto-cancelled pipelines and lost in-progress work), a no-op reopen is particularly harmful. The terminal agent **MUST** perform at least one of: (a) mark one or more acceptance criteria as `met: false` to prevent immediate re-completion, (b) add handoff notes explaining the issue that prompted the reopen, or (c) set the WP to BLOCKED with a `technical` blocker if the issue requires code changes, with `rework_stage` set to the stage that owns the fix (§21.11) so the rework is routed automatically. Without any of these actions, the recommendation engine will immediately offer `FINALIZE_WP` (§14.5, §14.5a) — making the reopen a no-op (§21.45) while dependents have already suffered cascade damage. Implementations SHOULD enforce this by requiring at least one acceptance criterion to be set to `met: false` as part of a terminal-agent-initiated COMPLETE → IN_PROGRESS transition.
- **Related edge cases:** §21.34 (FINALIZE_WP gap), §21.44 (rework count reset), §21.45 (re-completion without new work), [§11.1.1](operations.md#1111-re-validation-guard) (re-validation guard WP reopen limitation)

### 21.49 Agent Role Guard on Work Package Claiming

- The `claimWorkPackage` function ([§10.1](operations.md#101-algorithm)) restricts claiming to **pipeline-owning agents** (Developer, QA, Security Auditor, Reviewer, Release Engineer, Documentation) and the **Project Manager**
- Non-pipeline agents (Planner, Synthesis) cannot claim WPs — they have no pipeline types to start (§4.1), so a WP claimed by them would be stranded in IN_PROGRESS with no pipeline activity until it is routed by `ROUTE_PIPELINE_AGENT` ([§14.1.2](recommendations.md#1412-project-manager-action-logic) priority 3d) or the owning role's engine (§14.14)
- This guard is consistent with the spec's enforcement philosophy: pipeline agent guards exist on `startPipeline` ([§11.1.2](operations.md#1112-agent-role-validation)) and `completePipeline` ([§12.4](operations.md#124-agent-role-validation-on-completion)), and the claiming guard extends this to the entry point of the WP lifecycle
- The PM is permitted to claim on behalf of any pipeline-owning agent (e.g., re-claiming an abandoned WP), consistent with the PM override pattern used throughout the spec
- **⚠ PM claiming without follow-up leaves the WP with an unexpected assignee:** When the PM claims a WP, `assigned_to` is set to `"Project Manager"`. No pipeline agent's recommendation engine surfaces WPs assigned to the PM in their `CLAIM_WP` check (Developer checks "unassigned or assigned to Developer"; others check "assigned to this agent"), and the PM cannot start a pipeline without invoking the PM override (§11.1.2). If the PM claims a WP and takes no further action, the WP is invisible to the `CLAIM_WP` checks only while READY; once IN_PROGRESS it is routed by `ROUTE_PIPELINE_AGENT` (§14.1.2 priority 3d) and by the owning role's engine regardless of `assigned_to` (§14.14), and the owner may start its pipeline (§11.1.2), which reassigns the WP. **Best practice:** PM claims should always be followed immediately by either (a) starting a pipeline via PM override on behalf of the intended agent, or (b) unclaiming the WP (IN_PROGRESS → READY) so a pipeline-owning agent can re-claim it
- **⚠ PM session failure after claiming:** If the PM crashes or disconnects after claiming a WP, the WP does not stall: once IN_PROGRESS, the owning role's engine (§14.14) routes it and the owner may start its pipeline (§11.1.2) without any override of the PM's claim. `REVIEW_ABANDONED` is defensive-only and does not fire for this case (§21.40). In headless orchestration a PM-claimed IN_PROGRESS WP is routed by priority 3d like any other WP (§14.14); the orchestrator acts with PM authority for the actions listed in §16.3e. See §16.3e for session-failure recovery.

### 21.50 No Agent Guard on Work Package Creation

- The `create_work_package` operation does **not** enforce an agent role guard — any agent may theoretically create a WP
- In practice, only the Project Manager creates WPs (see §22, Phase 1, step 3), and `getNextAction` only returns `CREATE_WORK_PACKAGES` for the PM role (§14.1)
- This is a **soft enforcement** model: the recommendation engine steers correct behavior, but no hard guard prevents other agents from calling the underlying tool
- This approach is intentional: during edge cases (e.g., a Developer discovering the need for a new WP), it may be useful for non-PM agents to create WPs rather than requiring a handoff back to the PM
- Implementations that require stricter control MAY add a guard restricting WP creation to the Project Manager role, consistent with the enforcement philosophy applied to other lifecycle operations

### 21.51 Work Package Creation on a COMPLETE Project

- If the PM creates a new WP on a `COMPLETE` project (all WPs terminal, `synthesis_generated == true`), the project enters an inconsistent state: `pending_work_packages > 0` while `synthesis_generated` remains `true`
- Self-healing rule 2 (§17.2) fires on the next status read: `COMPLETE AND pending > 0` → `IN_PROGRESS`. However, `synthesis_generated` is **not** reset by self-healing — it is only reset by the COMPLETE → IN_PROGRESS WP transition (§6.2) and cascade reblock (§15.5)
- This means the project would be `IN_PROGRESS` with `synthesis_generated == true` and a pending WP — an anomalous combination. Once the new WP reaches a terminal state, self-healing rule 1 (§17.2) would set the project to `COMPLETE` without requiring the Synthesis agent to re-run, producing a stale synthesis report
- **Prescribed behavior:** WP creation on a COMPLETE project MUST reset `synthesis_generated` to `false` and clear `synthesis_generated_at` to `null`. This ensures the Synthesis agent is required to re-run after the new WP completes, producing an up-to-date report
- This is analogous to the `synthesis_generated` reset on COMPLETE → IN_PROGRESS (§21.26) — both represent the introduction of new work that invalidates a prior synthesis
- **Contrast with §21.38:** `COMPLETE → CANCELLED` does **not** reset `synthesis_generated` because cancellation removes existing work rather than introducing new work. See §21.38 for the full rationale

### 21.52 Developer Downstream-Rework Churn Prevention

- After the Developer completes rework (e.g., impl-2 PASS following a qa-1 FAIL), the most recent downstream pipeline is still FAIL. Without a temporal guard, the Developer's `getNextAction` (§14.2 priority 5) would immediately recommend REWORK again — even though the fix has already been delivered and the downstream agent (QA) should re-engage next
- In headless/automated orchestration, this produces a pathological loop: the Developer churns through redundant implementation cycles (impl-3, impl-4, ...) before the downstream agent gets a turn, exhausting the circuit breaker budget (`rework_counts.implementation` reaching `MAX_REWORK_COUNT`) without any quality signal from downstream
- **Resolution:** The `hasDownstreamReengagedSince` function (§14.13) detects whether a downstream agent has started a pipeline since the Developer's most recent implementation PASS. When the fix has been delivered but downstream hasn't re-engaged, the Developer receives `WAIT_FOR_DOWNSTREAM` (§14.2 priority 5b) instead of `REWORK`
- **Trace — prevented churn:** impl-1 PASS → qa-1 FAIL → impl-2 PASS → Developer calls `getNextAction` → priority 5 fires (`isMostRecentPipelineFail("qa")` is true) → `hasDownstreamReengagedSince` returns `false` (no QA started since impl-2 PASS) → negated guard fires (`NOT false`) → continue → falls through to priority 5b → **WAIT_FOR_DOWNSTREAM** ✓
- **Trace — re-engagement then re-failure:** impl-1 PASS → qa-1 FAIL → impl-2 PASS → qa-2 FAIL → Developer calls `getNextAction` → priority 5 fires → `hasDownstreamReengagedSince` returns `true` (qa-2 started after impl-2 PASS) → negated guard does not fire (`NOT true`) → falls through to **REWORK** ✓ — the Developer is correctly told to rework immediately after QA re-fails, with no wasted cycle. On the next cycle: Developer completes impl-3 PASS → `hasDownstreamReengagedSince` returns `false` (no downstream started since impl-3 PASS) → negated guard fires → **WAIT_FOR_DOWNSTREAM** until QA re-engages
- This is the Developer-side counterpart of the QA/Reviewer `hasNewUpstreamPassSince` check (§14.3 priority 4, §14.4 priority 4), which prevents *downstream* agents from waiting indefinitely after upstream rework completes. Together they form a symmetric temporal guard: upstream agents wait for downstream re-engagement, and downstream agents detect upstream re-passes

### 21.53 Upstream Circuit Breaker Propagation

- The circuit breaker (§16.3) is evaluated **per pipeline type** — reaching the limit on `implementation` does not directly block `qa`, `code-review`, or `documentation` rework. However, when an upstream pipeline is circuit-broken, downstream agents performing new work against a stale upstream PASS produces wasted effort: the downstream pipeline will likely FAIL, incrementing the downstream rework counter without any possibility of upstream correction through normal channels
- **Example:** `rework_counts.implementation` reaches `MAX_REWORK_COUNT` (5). `startPipeline(type=implementation)` is now rejected. But QA's `getNextAction` still returns `RUN_QA` (re-engagement or first run) because QA's priority checks only examine whether the most recent `implementation` pipeline is PASS — they do not verify that implementation can still be reworked if QA fails. QA runs, fails (the underlying implementation issue persists), and `rework_counts.qa` increments. This repeats until `rework_counts.qa` also reaches 5, wasting up to 5 QA cycles
- **Resolution:** The recommendation engine for downstream agents (QA §14.3, Reviewer §14.4, Documentation §14.5) includes a **WAIT_FOR_UPSTREAM_REWORK_LIMIT** priority (1b), evaluated immediately after the agent's own rework limit check (priority 1). This check examines `rework_counts` for all pipeline types upstream of the current agent's owned type (using `getUpstreamTypes` §8.5). If any upstream type has reached `MAX_REWORK_COUNT`, the agent receives `WAIT` with a diagnostic note identifying the circuit-broken upstream type, rather than a `RUN_*` recommendation
- **Upstream type resolution per agent** (dynamically determined via `getUpstreamTypes(ownedType, wp.active_pipeline_stages)`):
  - **QA** checks: `implementation`
  - **Security Auditor** checks: `implementation`, `qa`
  - **Reviewer** checks: `implementation`, `qa` (plus `security-audit` when active)
  - **Release Engineer** checks: `implementation`, `qa`, `code-review` (plus `security-audit` when active)
  - **Documentation** checks: `implementation`, `qa`, `code-review` (plus `security-audit` and/or `release-engineering` when active)
- The PM's `REVIEW_REWORK_LIMIT` action (§14.1.2 priority 2) already surfaces circuit-broken WPs for PM intervention (cancel or restructure). The upstream propagation prevents downstream agents from doing useless work while the PM decides
- This does **not** affect `startPipeline` guards — the `startPipeline` function (§11.1) continues to enforce the circuit breaker only on the pipeline type being started, not on upstream types. The propagation is advisory (recommendation engine only), consistent with the spec's pattern of soft enforcement via recommendations and hard enforcement via tool guards
### 21.54 Canonical "Dependency-Blocked" Definition

Throughout handoff (§13) and recommendation (§14) functions, WPs described as "dependency-blocked" are excluded from actionable work. The canonical definition is:

> A WP is **dependency-blocked** when `status == "BLOCKED"` AND `blocked_by.type == "dependency"` (or `blocked_by` is absent, which implies a dependency blocker from legacy data).

This definition checks the `blocked_by` metadata, not the `dependencies` array. A WP with all formal dependencies terminal but a manually-set `dependency` blocker (e.g., PM used BLOCKED → BLOCKED to set a dependency type) is still considered dependency-blocked under this definition.

The auto-unblock function (`propagateDependencyUnblock` §15.4) uses a different criterion: it checks whether all entries in the `dependencies` array are terminal, regardless of `blocked_by.type`. These two definitions intentionally differ — auto-unblock is structural (based on the dependency graph), while handoff/recommendation filtering is metadata-based (based on the recorded blocker type).

> **Implementation note:** When filtering "non-dependency-blocked" WPs in handoff and recommendation functions, use `wp.status != "BLOCKED" OR wp.blocked_by.type != "dependency"`. Do not substitute a check against the `dependencies` array — this would miss WPs blocked by PM-set dependency blockers that do not correspond to formal dependencies.

### 21.55 Pipeline Stage Backward Compatibility

- WPs created before composable stages (or created without specifying `active_pipeline_stages`) default to `DEFAULT_PIPELINE_STAGES`: `["implementation", "qa", "code-review", "documentation"]`
- When `active_pipeline_stages` is `null` or absent, all dynamic functions (`resolvePrerequisite`, `resolveNextAgent`, `resolveFailAgent`, `getUpstreamTypes`, `getDownstreamTypes`, `firstActiveStage`, `lastActiveStage`) fall back to the default stages — equivalent to the static routing of v1.x
- Stages only become active when explicitly included in the WP's `active_pipeline_stages` at creation time
- Pipeline agents filter their recommendation and handoff logic to only consider WPs where their owned stage is in `active_pipeline_stages`. WPs without their stage are invisible to these agents
- **Mid-flight stage adjustment (since spec v2.9.0):** `active_pipeline_stages` is set at WP creation but is no longer permanently fixed — it is PM-mutable through exactly one gated operation, `ledger_update_pipeline_stages` (§12.3c), rather than a general unlock. If the PM discovers mid-project that a WP needs additional stages (or needs a never-run stage removed), the PM calls that operation instead of cancelling and recreating the WP. See [§21.75](#2175-mid-flight-pipeline-stage-adjustment) for the full guard sequence, the reopen-then-restage recovery for a COMPLETE WP, and the downstream replay this enables
- **Mixed-stage projects:** A single project may contain WPs with different `active_pipeline_stages` configurations. For example, security-critical WPs may include all 6 stages while documentation-only WPs use `["documentation"]`. Each WP's routing is independent — the pipeline ordering is per-WP, not per-project
- **Legacy chains (pre-v2.6.0):** Since spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) rejects any new chain whose verifier stage lacks an active fix stage at or before it. WPs created before v2.6.0 that already hold such a chain are not migrated and are not re-validated on read — they keep routing exactly as described in §21.63/§21.66/§21.67. See [§21.72](#2172-unfixable-verifier-chain-rejection)

### 21.56 Release Engineering FAIL Self-Referential Handoff

- When a release-engineering pipeline FAILs, the `FAIL_ROUTING_MAP` routes to Release Engineer (self-rework), producing a handoff note where `from_agent == to_agent == "Release Engineer"`
- This follows the same self-referential handoff pattern as Documentation (§21.29) — the note serves as an audit trail and provides failure context for new Release Engineer instances in multi-session workflows
- The escalation path for code-level issues discovered during release engineering uses the BLOCKED mechanism with a `technical` blocker, consistent with the Documentation escalation path (§21.24); the blocker SHOULD set `rework_stage` (e.g. `"implementation"`) so the rework is routed automatically (§21.11)

### 21.57 Synthesis Staleness Detection via Timestamp

- The `synthesis_generated_at` field on the root index (§3.1) records the UTC timestamp of the most recent `completeSynthesis` call. It is set atomically alongside `synthesis_generated = true` in §19.1
- Whenever `synthesis_generated` is reset to `false` — via COMPLETE → IN_PROGRESS (§6.2), cascade reblock (§15.5), or WP creation on a COMPLETE project (§21.51) — `synthesis_generated_at` is cleared to `null`
- **Primary use — staleness guard in `completeSynthesis`:** Before accepting a `completeSynthesis` call, implementations SHOULD compare `synthesis_generated_at` (if non-null from a prior run) against the `last_updated` timestamp of every WP. If any WP's `last_updated` post-dates `synthesis_generated_at`, the prior synthesis is stale. Under normal operation this condition never arises (because `synthesis_generated` is reset on any state change that invalidates synthesis), but it provides defense-in-depth against corruption scenarios where `synthesis_generated` was not properly reset
- **Secondary use — observability:** External tooling (dashboards, audit logs) can use `synthesis_generated_at` to determine how fresh the synthesis report is relative to the last project activity (`root.last_updated`). A large delta suggests the project was modified after synthesis without re-running the Synthesis agent
- **Absent/null semantics:** `synthesis_generated_at` being `null` or absent is equivalent to "no synthesis has been generated" and is consistent with `synthesis_generated == false`. If `synthesis_generated == true` but `synthesis_generated_at` is null, this indicates a legacy ledger created before the field was introduced (or data corruption). Implementations SHOULD treat this as a soft warning and set `synthesis_generated_at = root.last_updated` as a best-effort repair during self-healing
- **Idempotency:** Multiple `completeSynthesis` calls update `synthesis_generated_at` to the current time on each invocation, consistent with the idempotency semantics described in §19.2

### 21.58 Ledger Version

- The `ledger_version` field on the root index (§3.1) records the specification version that created (or last migrated) the ledger. Format follows semantic versioning (e.g., `"2.3.0"`)
- **Set on creation:** When a new ledger is initialized (first WP creation on a fresh project), `ledger_version` is set to the current specification version of the implementation
- **Read-only thereafter:** Normal workflow operations do not modify `ledger_version`. It serves as a provenance stamp, not a runtime control
- **Migration use case:** When an implementation loads a ledger whose `ledger_version` is older than the current specification version, it can detect structural differences and apply migrations — for example, adding new fields with defaults, rewriting deprecated field formats, or adjusting healing rules that changed between versions. Without this field, implementations must infer the ledger era from the presence or absence of fields (e.g., `rework_counts` vs. legacy `rework_count`, `active_pipeline_stages` presence), which is fragile and non-exhaustive
- **Forward compatibility:** If an older implementation encounters a `ledger_version` newer than its own specification version, it SHOULD emit a `"warning"` project comment (`"Ledger version {version} is newer than this implementation's specification version"`) and continue operating in best-effort mode. Implementations MUST NOT reject a ledger solely because its version is unrecognized — the design philosophy is additive (new fields are optional/nullable), so older implementations can safely ignore fields they don't understand
- **Absent/null semantics:** A ledger without `ledger_version` was created before this field was introduced. Implementations SHOULD treat this as equivalent to `"1.0.0"` (the pre-versioning era) and MAY set `ledger_version` to the current specification version during the next write operation as a one-time migration

### 21.59 Cross-WP Staleness After Dependency Reopens

> This section extends the transitive cascade limitation documented in §21.42 with a concrete staleness propagation scenario and recommended mitigation.

- **Scenario:** Consider a dependency chain WP-001 → WP-002 → WP-003, where all three have completed their full pipeline chains. WP-001 is reopened (COMPLETE → IN_PROGRESS). Cascade reblock (§15.5) blocks WP-002 (direct dependent) and auto-cancels its in-flight pipelines. WP-003 (transitive dependent) is **not** reblocked — its pipeline PASSes remain intact
- **The compounding gap:** WP-003's existing pipeline PASSes (e.g., QA PASS, code-review PASS) validated output that transitively depended on WP-001's now-stale deliverables. All intra-WP guards — the re-validation guard (§11.1.1), `hasNewUpstreamPassSince` (§14.6), and the COMPLETE guard freshness check (§21.10) — operate within a single WP's pipeline history. None can detect that WP-003's prerequisites are stale due to a **cross-WP** dependency change
- **Why the existing guards are insufficient:** After WP-001 re-completes and WP-002 is unblocked, re-completes its pipeline chain, and itself reaches terminal status, WP-003 is also unblocked. At this point, WP-003's pipeline history shows PASS results from the pre-reopen era. Within WP-003, no upstream pipeline was restarted (the rework happened in WP-001 and WP-002), so the re-validation guard's upstream rework check finds nothing. The recommendation engine sees satisfied prerequisites and may offer `FINALIZE_WP` or next-stage pipeline starts based on stale PASSes
- **Impact scales with chain depth:** In longer chains (A → B → C → D), nodes further from the reopened WP accumulate more undetected staleness. This is bounded by the DAG — a WP cannot reach COMPLETE while any dependency is non-terminal — but the quality of intermediate pipeline PASSes degrades with distance from the reopened node
- **Recommended mitigation — `completePipeline` dependency freshness check:** Before accepting a PASS result in `completePipeline` (§12.1), implementations SHOULD verify that all entries in the WP's `dependencies` array are in a terminal status and that each dependency's `last_updated` timestamp predates the current pipeline's `started_at`. If a dependency was re-completed after the pipeline started (indicating the pipeline validated pre-reopen deliverables), the implementation SHOULD emit a `"warning"` project comment and optionally reject the PASS with an `auto_cancelled = true` FAIL. This adds minor overhead to every pipeline completion but catches cross-WP staleness that intra-WP guards cannot detect
- **Alternative — recursive cascade reblock:** As documented in §21.42, implementations MAY extend `propagateDependencyReblock` with recursive traversal to reblock all transitive dependents. This is a more aggressive approach that eliminates the staleness window entirely at the cost of broader state disruption (auto-cancelling pipelines on WPs that may not actually be affected by the upstream change). The `completePipeline` freshness check provides a lighter-weight alternative that detects staleness at the point of consumption rather than pre-emptively disrupting in-flight work

### 21.60 Single-Stage Work Package Semantics

- A WP with exactly one entry in `active_pipeline_stages` (e.g., `["documentation"]`) has the following properties:
  - The single stage's owning agent is the terminal agent — only that agent can mark the WP as COMPLETE (§6.2.1)
  - The COMPLETE freshness check passes vacuously because `firstActiveStage == lastActiveStage` — there is no upstream reference point to compare against
  - Pipeline ordering has no predecessor or successor — `resolvePrerequisite` returns `null` and `resolveNextAgent` returns `"Synthesis"`
  - FAIL routing uses the standard `FAIL_ROUTING_MAP` target if that target's stage is active, otherwise falls back to the single stage's agent (self-rework) via `resolveFailAgent` (§9.3.1) — for new WPs, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) only accepts a single-stage chain when the lone stage's FAIL target owns that same stage (self-routing), so the fallback and the standard map agree; a single-stage chain whose FAIL target owns a different, inactive stage is rejected at creation
  - The rework and circuit breaker mechanisms (§16) function normally — the `MAX_REWORK_COUNT` applies to the single stage
  - The recommendation engine (§14) emits the appropriate action for the single stage's agent (e.g., `WRITE_DOCS` for documentation-only, `IMPLEMENT` for implementation-only)
- **Validation:** Single-stage WPs trigger the "single-stage chain" soft guardrail warning (§9b.2 rule 6) but are not rejected, provided they pass Rule 5. A single-stage chain whose stage is not self-routing (e.g., a hypothetical `["qa"]`) is rejected by Rule 5 because its FAIL target (Developer, owning `implementation`) owns no active stage at or before `qa`

### 21.61 Documentation-Only Work Package

- A WP with `active_pipeline_stages = ["documentation"]` is the canonical "documentation-only" pattern where documentation IS the creative work, not a post-implementation activity
- The Documentation agent claims the WP, starts and completes the `documentation` pipeline, and marks the WP as COMPLETE
- No QA, code-review, or implementation stages run — they are not in the active set
- The FINALIZE_WP action is offered by the recommendation engine when the documentation pipeline has PASS status and all acceptance criteria are met
- FAIL routing for a documentation FAIL is Documentation (self-rework) — consistent with the standard `FAIL_ROUTING_MAP` and the self-rework pattern (§21.29)
- **Use case:** Pure documentation tasks (writing guides, updating READMEs, creating architectural documents) that do not involve code changes

### 21.62 Verification-Only Work Package

- A WP with `active_pipeline_stages = ["implementation", "qa", "code-review"]` is the canonical "verification-only" pattern for spikes, prototypes, or exploratory work where formal documentation is not required
- The terminal agent is **Reviewer** (owning `code-review`, the last active stage) — only Reviewer can mark the WP as COMPLETE
- The COMPLETE freshness check compares the most recent `code-review` PASS against the most recent `implementation` pipeline start
- The FINALIZE_WP action is offered to Reviewer (not Documentation) when the code-review pipeline has PASS status and all acceptance criteria are met
- FAIL routing for `qa` → Developer, `code-review` → Developer (standard map applies because Developer's `implementation` stage is active)
- **Use case:** Spike/prototype WPs, experimental implementations, or tasks where documentation will be handled separately

### 21.63 FAIL Routing Fallback Semantics (legacy chains only — see §21.72)

> Since spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) rejects every chain that would trigger this fallback at creation time. The fallback described below is reachable only by WPs created before v2.6.0.

- When a pipeline FAILs and the standard `FAIL_ROUTING_MAP` target's owned stage is **not active** in the WP, `resolveFailAgent` (§9.3.1) falls back to the agent owning the WP's first active stage
- **Example:** A WP with `["qa", "code-review"]` — a `qa` FAIL normally routes to Developer, but `implementation` is not active. The fallback routes to QA (owning `qa`, the first active stage), producing a self-rework handoff note
- **Example:** A WP with `["qa", "code-review", "documentation"]` — a `qa` FAIL normally routes to Developer, but `implementation` is not active. The fallback routes to QA (self-rework)
- The self-referential handoff pattern (from_agent == to_agent) is consistent with existing Documentation (§21.29) and Release Engineering (§21.56) self-rework patterns
- The fallback is deterministic — it always selects the first active stage's agent, providing a consistent "loop back to start" behavior for unusual compositions

### 21.64 Artifact Declaration Soft Warning

- When `completePipeline` records a PASS result for a non-PM caller, the per-type `ARTIFACT_DECLARATION_POLICY` (§9b.3) decides whether `artifacts.files_modified` is acceptable — not a fixed yes/no set. `evaluateArtifactDeclaration(policy, filesModified)` returns `'ok'`, `'undeclared'` (field absent/null), or `'empty'` (field is `[]`, only reachable under the `'non-empty'` policy); any non-`'ok'` outcome emits a `"warning"` project comment (§12.1)
- Verification-only pipeline types (`qa`, `security-audit`) are policy `'exempt'` — those agents verify but do not modify files, so the field is never checked
- `implementation` is policy `'non-empty'` — an absent field **or** an explicit `[]` both warn, since a PASS that modified nothing is almost certainly a missed declaration
- `code-review`, `release-engineering`, and `documentation` are policy `'declare'` — an absent field warns, but an explicit `[]` is accepted as `'ok'` and does **not** warn: the Reviewer may find nothing to Fix-Forward, the Release Engineer may find nothing release-relevant, and the Documentation agent may find no gap, each a real outcome the agent states explicitly rather than omits
- `code-review` is `'declare'` rather than `'exempt'` because the Reviewer may apply Fix-Forward edits (Tier 2 feedback) that should be declared when they occur
- This is a **soft warning** only — it does not block the PASS or affect routing
- The warning serves as an audit trail prompt: agents that modify files should declare what they changed for traceability and downstream awareness; for `'declare'`-policy stages the note additionally says to pass an explicit empty array when nothing was modified

### 21.65 Test-Only WP Production Method Prerequisite

- Since spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) rejects any new chain containing `qa`, `security-audit` or `code-review` without an active `implementation` stage at or before it. The only chains that still exclude `implementation` for new WPs are chains of self-fixing stages — stages whose own FAIL target owns themselves (e.g., `["documentation"]`, `["release-engineering", "documentation"]`). When such a WP's scope references methods, functions, or classes, all of them must already exist in production code
- This is a **planning discipline rule** enforced by the Project Manager during WP decomposition (after ledger bootstrapping) and by the Pipeline Configurator sub-agent during stage assignment — it is not enforced by the MCP server at the schema level
- If a required symbol does not exist, the WP must be reclassified to include the `implementation` stage. Failing to do so constitutes invisible scope expansion: the Developer will be forced to add production code inside a WP that was scoped as non-implementation, creating a plan-vs-reality mismatch
- **Validation method:** A grep or codebase search for the referenced symbols is sufficient. The PM or Pipeline Configurator does not need to run the code — only verify that the symbols exist in the source tree
- **Example:** A WP scoped as `["release-engineering", "documentation"]` that references `setItemsPerPageURLTemplate()` in its acceptance criteria must verify that this method already exists. If it does not, the WP should use `["implementation", "qa", "code-review"]` (or the full default chain) instead
- This rule does not apply to WPs that include `implementation` in their `active_pipeline_stages`, since the Developer is expected to create any missing symbols during that stage
- **Legacy exception:** A pre-v2.6.0 WP already holding a verifier-without-implementation chain (e.g., `["qa", "code-review"]`) is not migrated and this rule still applies to it as written above — the chain predates Rule 5 and is not re-validated on read

### 21.66 First-Active-Stage Re-engagement Loop (legacy chains only — see §21.72)

> Since spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) rejects every new chain where a verifier stage is first and lacks an active fix stage, so this scenario is reachable only by WPs created before v2.6.0. The fix remains required so those legacy chains keep behaving correctly.

**Affected agent functions:** QA P4, Reviewer P4, Security Auditor P4, Release Engineer P5  
**Immune agent functions:** Documentation P4, Release Engineer P4

**The footgun pattern:**  
All four affected functions share a ternary null-guard on the prerequisite resolved by `resolvePrerequisite` ([§8.1.1](pipeline-routing.md#811-dynamic-prerequisite-resolution)):

```pseudocode
prerequisite = resolvePrerequisite(pipelineType, activeStages)
hasNewUpstream = prerequisite === null ? <VALUE> : hasNewUpstreamPassSince(prerequisite, pipelineType)
if priorPipelineExists AND hasNewUpstream: return RUN_*  // P4/P5 re-engagement
```

When the pipeline type is the **first active stage** (e.g., `qa` in `["qa", "code-review"]`), `resolvePrerequisite` returns `null`. If `<VALUE>` is `true`, the condition `priorPipelineExists AND true` is satisfied as soon as any prior pipeline exists — and a PASS pipeline **is** a prior pipeline. After the first-active-stage pipeline PASSes, P4/P5 fires again immediately: `priorPipelineExists` is `true`, and `null → true` makes `hasNewUpstream` unconditionally `true`. The engine returns `RUN_*` again. The next PASS triggers the same evaluation, producing an **infinite loop** where every PASS immediately re-generates another `RUN_*`.

**The resolution:**  
P4/P5 re-engagement checks MUST treat `null` as `false`:

```pseudocode
hasNewUpstream = prerequisite === null ? false : hasNewUpstreamPassSince(prerequisite, pipelineType)
```

When no upstream stage exists (first-active-stage), there is no upstream to have "re-passed after rework." The re-engagement condition is meaningless. Treating `null` as `false` causes P4/P5 to evaluate as `false`, falling through to P5/P6 (first-run check) or `WAIT`/`FINALIZE_WP` as appropriate.

**The P4-vs-P6 distinction:**  
The null guard appears at two priority levels in each affected agent's action logic. Only the P4/P5 treatment is wrong:

- **P6 (first-run):** `null → true` is **correct**. "No prerequisite needed to start" is the intended semantics — a first-active-stage pipeline can always be started for the first time without a prerequisite PASS.
- **P4/P5 (re-engagement):** `null → true` is **wrong**. "Re-engagement after upstream rework" is meaningless when no upstream exists. `null → false` is the correct guard.

Implementations MUST apply the `null → false` fix only to the P4/P5 re-engagement check, never to the P6 first-run check.

**Affected agent functions and compositions:**

| Agent | Priority | First-active-stage composition example | Variable | Buggy guard | Fixed guard |
|-------|----------|----------------------------------------|----------|-------------|-------------|
| QA | P4 | `["qa", "code-review"]` | `qaPrerequisite` | `=== null ? true` | `=== null ? false` |
| Reviewer | P4 | `["code-review", "documentation"]` | `reviewPrerequisite` | `=== null ? true` | `=== null ? false` |
| Security Auditor | P4 | `["security-audit", "code-review"]` | `auditPrerequisite` | `=== null ? true` | `=== null ? false` |
| Release Engineer | P5 | `["release-engineering", "documentation"]` | `releasePrerequisite` | `=== null ? true` | `=== null ? false` |

Any `active_pipeline_stages` composition where a non-`implementation` stage is **first** creates a first-active-stage scenario for that stage's owning agent. Note that `implementation` is never affected: the Developer action logic at P4 checks `isMostRecentPipelineFail("implementation")` (direct FAIL rework), not a `resolvePrerequisite`-based re-engagement condition.

**Immune agent functions:**

- **Documentation P4:** The self-rework guard at P4 uses an OR-exit pattern — `docPrerequisite === null || !hasNewUpstreamPassSince(...)` — gated behind `isMostRecentPipelineFail("documentation")`. When `null`, the OR short-circuits to `true`, making the outer condition reduce to "latest pipeline is FAIL → self-rework." This is safe because the guard only fires on FAIL (triggering REWORK, not RUN), so no loop can occur. The null case appears in an OR-exit guard on the self-rework block, not a ternary that collapses to `true` for re-engagement.
- **Release Engineer P4:** Same OR-exit guard structure as Documentation P4 — `releasePrerequisite === null || !hasNewUpstreamPassSince(...)` gated behind `isMostRecentPipelineFail("release-engineering")`. Immune for the same reason: when `null`, the OR short-circuits into the self-rework path (REWORK, not RUN), so no loop can form. The null-collapsing issue affects Release Engineer only at P5 (re-engagement after upstream rework), not P4 (self-rework after own FAIL).

**Related sections:** [§8.1.1](pipeline-routing.md#811-dynamic-prerequisite-resolution) (`resolvePrerequisite` returns `null` for first active stage), [§14.3](recommendations.md#143-qa-action-logic) P4 null-prerequisite guard (QA), [§14.4](recommendations.md#144-reviewer-action-logic) P4 null-prerequisite guard (Reviewer), [§14.5b](recommendations.md#145b-security-auditor-action-logic) P4 null-prerequisite guard (Security Auditor), [§14.5c](recommendations.md#145c-release-engineer-action-logic) P5 null-prerequisite guard (Release Engineer), [§21.63](#2163-fail-routing-fallback-semantics-legacy-chains-only--see-2172) (FAIL routing fallback for first-active-stage compositions), [§21.67](#2167-first-active-stage-self-rework-deadlock-legacy-chains-only--see-2172) (WAIT_FOR_REWORK deadlock when FAIL routes to self)

### 21.67 First-Active-Stage Self-Rework Deadlock (legacy chains only — see §21.72)

> Since spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) rejects every new chain capable of reaching this deadlock, so it is reachable only by WPs created before v2.6.0. The P4b fix remains required so those legacy chains do not deadlock.

**Affected agents:** QA, Reviewer, Security Auditor  
**Prerequisite:** §21.66 (null-prerequisite guard correctly returns `false`), §21.63 (FAIL routing falls back to self-rework), §9.3.1 (`resolveFailAgent` fallback)

**The deadlock pattern:**

When an agent's pipeline type is the first active stage (e.g., `qa` in `["qa", "code-review"]`) and its pipeline FAILs:

1. `resolveFailAgent` (§9.3.1) routes to the first-active-stage agent itself (self-rework), because the standard FAIL target (Developer) owns `implementation`, which is not in `active_pipeline_stages`
2. The recommendation engine's P4 re-engagement check returns `false` (correct per §21.66 — no upstream to re-engage from)
3. P5 (`WAIT_FOR_REWORK`) fires: "most recent pipeline is FAIL AND no new upstream PASS" → returns `WAIT_FOR_REWORK`
4. **Deadlock:** The agent is told to wait for an upstream rework that can never happen — the fail routing says the agent should self-rework, but the recommendation engine says to wait

This is a spec gap between the FAIL routing system (§9.3.1, which correctly identifies the self-rework target) and the recommendation engine (§14.3–§14.5b, which unconditionally returns `WAIT_FOR_REWORK` on FAIL without considering whether the fail target is the agent itself).

**The fix — P4b self-rework fallback:**

Between P4 (re-engagement) and P5 (WAIT_FOR_REWORK), each affected agent MUST check whether the FAIL routing for its pipeline type resolves to itself. If so, return the agent's run action (e.g., `RUN_QA`) with self-rework semantics instead of falling through to `WAIT_FOR_REWORK`.

```pseudocode
// P4b: Self-rework fallback (§21.67)
// When this agent's FAIL routes back to itself (§9.3.1 fallback),
// return RUN_* for self-rework instead of WAIT_FOR_REWORK.
if isMostRecentPipelineFail(pipelines, ownPipelineType):
  failAgent = resolveFailAgent(ownPipelineType, activeStages)
  if failAgent == ownAgentName:
    return RUN_* (self-rework)
```

This check fires only when all of:
- The most recent pipeline of the agent's type is FAIL (same gate as P5)
- The FAIL routing resolves to the agent itself (via §9.3.1 fallback — standard fail target's stage is not active)

When the FAIL routing resolves to a different agent (the normal case), P4b does not fire and P5 proceeds as before.

**Affected priority chains (updated):**

| Agent | P4 | P4b (new) | P5 |
|-------|----|-----------|----|
| QA (§14.3) | Re-engagement (upstream PASS since last QA) | Self-rework (`resolveFailAgent('qa', stages) == 'QA'`) | WAIT_FOR_REWORK (fail target is another agent) |
| Reviewer (§14.4) | Re-engagement (upstream PASS since last review) | Self-rework (`resolveFailAgent('code-review', stages) == 'Reviewer'`) | WAIT_FOR_REWORK (fail target is another agent) |
| Security Auditor (§14.5b) | Re-engagement (upstream PASS since last audit) | Self-rework (`resolveFailAgent('security-audit', stages) == 'Security Auditor'`) | WAIT_FOR_REWORK (fail target is another agent) |

**Agents NOT affected:**
- **Developer:** Does not use `resolvePrerequisite`-based re-engagement; uses `isMostRecentPipelineFail("implementation")` directly. No deadlock possible.
- **Documentation:** Self-reworks at P4 already (REWORK action on FAIL). No WAIT_FOR_REWORK exists in its priority chain.
- **Release Engineer:** Self-reworks at P4 already (REWORK action on FAIL). No WAIT_FOR_REWORK exists in its priority chain.

**Interaction with §21.66:** This fix is complementary. §21.66 prevents the infinite re-engagement loop (`null → false`). §21.67 prevents the resulting deadlock when the agent should self-rework but the recommendation engine tells it to wait. Both fixes are required for correct behavior of first-active-stage compositions.

**Related sections:** [§9.3.1](pipeline-routing.md#931-fail-routing-fallback) (`resolveFailAgent` fallback), [§14.3](recommendations.md#143-qa-action-logic) (QA action priorities), [§14.4](recommendations.md#144-reviewer-action-logic) (Reviewer action priorities), [§14.5b](recommendations.md#145b-security-auditor-action-logic) (Security Auditor action priorities), [§21.63](#2163-fail-routing-fallback-semantics-legacy-chains-only--see-2172) (FAIL routing fallback examples), [§21.66](#2166-first-active-stage-re-engagement-loop-legacy-chains-only--see-2172) (re-engagement loop fix)

### 21.68 Orphaned Pipeline Recovery (Agent Crash Between begin_work and complete_pipeline)

- **Scenario:** An agent calls `ledger_begin_work` (which creates an `IN_PROGRESS` pipeline on the WP) and then crashes, errors out, or is interrupted before calling `ledger_complete_pipeline`. The pipeline remains in `IN_PROGRESS` indefinitely — the WP cannot accept a new pipeline of the same type (duplicate guard in §11.1), and the next `ledger_begin_work` call is rejected.
- **Detection:** On restart or re-invocation, `ledger_get_next_action` for the agent's role returns `RESUME_OR_CANCEL` (§14.7) when it detects an active pipeline that has exceeded the stale threshold (`STALE_PIPELINE_HOURS`). Alternatively, the orchestrator MAY detect the orphaned pipeline immediately after an agent exception if it can inspect the WP's in-progress pipeline state.
- **Prescribed recovery:** The orchestrator or recovering agent MUST call `cancelPipeline` (§12.5) with `auto_cancelled = true` before retrying the stage. Setting `auto_cancelled = true` ensures the crash-recovery cancellation does not consume the per-pipeline rework budget (§16.2, §21.27) — the failure was caused by infrastructure, not agent quality.

```
function recoverOrphanedPipeline(wp, pipelineType, reason):
  // Verify the pipeline is actually orphaned (IN_PROGRESS with no recent activity)
  orphaned = wp.pipelines
    .filter(p => p.type == pipelineType AND p.status == "IN_PROGRESS")
    .last()

  if orphaned is null:
    return    // Nothing to recover

  // Cancel with auto_cancelled = true (not a quality failure)
  cancelPipeline(wp, root, pipelineType, reason, "Project Manager",
                 { auto_cancelled: true })
```

- **Rework budget preservation:** The `auto_cancelled = true` flag excludes the orphaned pipeline from `effectiveSamePipelines` in rework detection (§11.1) and from all circuit-breaker calculations (§21.27). The agent may retry up to `MAX_REWORK_COUNT` times on genuine quality failures without any budget consumed by the infrastructure crash.
- **Multiple orphaned pipelines:** If an agent crashes repeatedly across multiple invocations (e.g., due to a persistent environment issue), each recovery call to `cancelPipeline` with `auto_cancelled = true` does not increment the rework count. The circuit breaker is therefore not a useful safeguard against repeated infrastructure crashes — a separate orchestrator-level retry limit (e.g., a maximum number of crash-recovery attempts per WP per run) is recommended for automated systems.
- **Distinction from manual PM cancellation:** A PM calling `cancelPipeline` to abort a pipeline whose output is known to be incorrect is an operational decision (the pipeline represents a genuine failure), not crash recovery. In this case `auto_cancelled` SHOULD be `false` (default) so the rework budget accurately reflects the number of genuine failure cycles.

### 21.69 Handoff Handler Active-Stage Scoping

- **Invariant:** All per-role handoff functions (§13.1) MUST scope their pipeline-specific conditions to WPs that include the handler's owned pipeline type in `active_pipeline_stages`. Without this scoping, a WP with a non-default composition (e.g., `["documentation"]`) is visible to all handlers, and conditions that check for pipeline absence (e.g., "no implementation pipeline → needs work") incorrectly classify the WP as having pending work
- **Consequence of violation:** The handler returns `IN_PROGRESS` for non-applicable WPs, suppressing auto-handoff (§18) — the `auto_handoff` block is only generated for `READY_FOR_*` statuses, not `IN_PROGRESS`
- **Correct pattern:** Each pipeline-specific condition in the handoff pseudocode includes `with "<pipeline-type>" in activeStages`, matching the pattern established by the Security Auditor and Release Engineer handlers (§13.1). The `activeStages` variable defaults to `DEFAULT_PIPELINE_STAGES` when absent or null, preserving backward compatibility with WPs created before composable stages existed
- **Non-scoped conditions:** The "all WPs terminal" check and `assigned_to` fallback apply to ALL WPs regardless of active stages — these are project-level completeness checks, not pipeline-specific
- **Interaction with §21.60–§21.62:** Single-stage and restricted-composition WPs (documentation-only, verification-only) are the primary trigger for this issue. With correct scoping, a documentation-only WP is invisible to Developer/QA/Reviewer handoff logic, and only Documentation/PM handlers route it
- **PM routing:** The Project Manager handoff uses `firstActiveStage(wp)` (§6.2.1) to route unassigned READY WPs to the correct agent, rather than hardcoding `READY_FOR_DEVELOPER`. This ensures documentation-only WPs are routed to `READY_FOR_DOCS` and other non-default compositions reach the correct starting agent
- **Documentation null-prerequisite:** When `resolvePrerequisite("documentation", activeStages)` returns `null` (documentation is the first or only active stage), the `hasPassEffectiveUpstream` condition is vacuously true — no prerequisite is needed, consistent with `canStartPipeline` (§8.2). The `hasNewUpstreamPassSince(null, "documentation")` call returns `false` per §14.6 (no pipeline of type `null`), so first-active-stage documentation WPs only match via the "no documentation pipeline yet" branch
- **Related sections:** [§13.1](handoff.md#131-per-agent-handoff-functions) (handoff functions), [§14.2–§14.5c](recommendations.md) (recommendation engine — correctly scoped since v2.4.0), [§18](auxiliary-systems.md#18-auto-handoff-depth-counter) (auto-handoff eligibility)

**Related sections:** [§12.5](operations.md#125-pipeline-cancellation-cancelpipeline) (`cancelPipeline` operation and `auto_cancelled` semantics), [§21.27](#2127-auto-cancelled-pipelines) (auto-cancelled pipeline exclusion rules), [§16.3](dependencies-and-rework.md#163-circuit-breaker) (circuit breaker and rework budget), [§16.3c](dependencies-and-rework.md#163c-circuit-breaker-escalation-for-automated-orchestrators) (orchestrator escalation guidance)

### 21.70 PM Pipeline-Routing for IN_PROGRESS WPs

When all READY WPs have been claimed and all remaining WPs are IN_PROGRESS, the PM handoff previously returned WAIT — leaving no `auto_handoff` target to dispatch the next pipeline agent after a stage PASSed. Step 2b (§13.1) and priority 3d (§14.1.2) close this gap by scanning IN_PROGRESS WPs for pipeline stage transitions.

**Two covered scenarios:**

- **(a) Stage PASS → next stage:** A pipeline stage has completed with PASS and the next active stage has no pipeline started yet. The PM routes to `PIPELINE_AGENT_MAP[nextStage]`, engaging the next agent in the WP's pipeline chain without requiring a READY WP to trigger the handoff.
- **(b) Freshly-claimed WP with zero pipelines:** A WP was just claimed (status is IN_PROGRESS) but the owning agent has not yet called `startPipeline`. No pipelines exist, so the first active stage has no PASS, no FAIL, and no IN_PROGRESS. The algorithm routes to `PIPELINE_AGENT_MAP[firstActiveStage(wp)]`, providing immediate auto-handoff rather than waiting for the staleness threshold, which now only governs the defensive `REVIEW_ABANDONED` integrity check (§14.1.2 priority 3b, §21.40).

**Guards (identical in both §13.1 step 2b and §14.1.2 priority 3d):**

- **FAIL stage:** If the first non-PASS stage's most recent non-auto-cancelled pipeline is FAIL, the WP is skipped. FAIL routing is handled by the downstream agent's own handoff — the PM should not override it.
- **IN_PROGRESS stage:** If the first non-PASS stage already has an active IN_PROGRESS pipeline, the WP is skipped — the stage is currently being worked on.
- **Upstream IN_PROGRESS:** If the prerequisite stage (via `resolvePrerequisite`) has an IN_PROGRESS pipeline, the WP is skipped — the upstream stage has not finished, making routing to the next stage premature.
- **Dependency-blocked WPs:** Non-dependency-blocked is a prerequisite for inclusion — WPs with status BLOCKED and a `dependency` blocker type (or absent blocker) are excluded entirely.

**Targeted rework:** A pending `rework_requested` (set by unblocking a targeted `technical` blocker, §21.11, §21.43) is routed before the walk, in both §13.1 step 2b and §14.1.2 priority 3d, to the owner of the requested stage (`targetedReworkAgent`, §14.15).

**Priority ordering:** Step 2b fires only after step 2 (READY WPs) finds no matches, preserving the invariant that READY WPs are always routed before any IN_PROGRESS pipeline-routing logic. Priority 3d in the recommendation engine is similarly positioned after all monitoring/repair priorities (3, 3b, 3c) and before the terminal WAIT.

**Related sections:** [§13.1](handoff.md#131-per-agent-handoff-functions) (PM Handoff step 2b pseudocode), [§14.1.2](recommendations.md#1412-project-manager-action-logic) (priority 3d ROUTE_PIPELINE_AGENT), [§21.46](#2146-pm-handoff-single-return-for-multiple-ready-wps) (single-return limitation and batch action system), [§21.40](#2140-abandoned-wp-detection-no-derivable-next-actor) (defensive `REVIEW_ABANDONED`, integrity failures only)

### 21.71 Cross-WP Dispatch from Non-PM Agents

#### Stall scenario

A non-PM pipeline agent (QA, Security Auditor, Reviewer, Release Engineer, or Documentation) completes the final pipeline stage of WP-001. WP-002 is `READY` with zero pipelines and satisfied dependencies. Without cross-WP dispatch, the handoff function for the completing agent falls through to its terminal `return WAIT`. The IDE receives `WAIT` and has no `auto_handoff` target to fire — the workflow stalls until the orchestrator's supervisor polling loop detects the READY WP and resumes.

In headless orchestrator mode the polling loop handles this automatically. In IDE runner mode (where there is no polling loop), the stall is permanent until a human intervenes.

#### Resolution via `findNextReadyDispatch()`

The `findNextReadyDispatch()` helper (§13.5) is inserted as the **penultimate step** in each of the five affected handoff functions, immediately before the final `return WAIT`. The helper:

1. Scans all WPs for any with `status == "READY"` and satisfied dependencies (i.e., `!isBlockedByDependencies(wp)`).
2. For the first matching WP, resolves `targetRole = PIPELINE_AGENT_MAP[firstActiveStage(wp)]` and returns a `READY_FOR_<ROLE>` dispatch.
3. If no READY WP exists but all WPs are terminal, returns `READY_FOR_SYNTHESIS`.
4. Otherwise returns `null`, allowing the caller to fall through to its own `return WAIT`.

When the helper returns a non-null dispatch, the handoff function returns that dispatch **instead** of `WAIT`, giving the IDE a concrete next-agent target.

#### Self-routing

`findNextReadyDispatch()` does **not** filter out cases where `targetRole == currentRole` (the calling agent). Self-routing is intentional: even when the same agent is the correct owner of WP-002's first active stage, the handoff still returns `READY_FOR_<ROLE>` rather than `WAIT`. This causes the IDE to visibly declare a new handoff step, making it explicit that a fresh work package is being bootstrapped. Auditability and IDE-vs-orchestrator alignment are preserved.

**Example:** Documentation completes the final pipeline stage of WP-001. WP-002 is a documentation-only WP (`active_pipeline_stages = ["documentation"]`). `findNextReadyDispatch()` resolves `targetRole = "Documentation"` and returns `READY_FOR_DOCS`. The Documentation handoff returns `READY_FOR_DOCS` — causing the IDE to re-dispatch to Documentation for WP-002 — rather than `WAIT`.

#### Invariant

Cross-WP dispatch is a **best-effort optimization for IDE runners**. The orchestrator's supervisor polling loop already re-dispatches READY WPs without relying on this mechanism. Implementations that omit `findNextReadyDispatch()` remain correct in orchestrator mode; the fix only prevents stalls in IDE mode. No invariants of the core state machine are affected — READY WPs and pipeline ownership rules are unchanged.

**Related sections:** [§13.5](handoff.md#135-findnextreadydispatch-algorithm) (`findNextReadyDispatch` algorithm), [§13.1](handoff.md#131-per-agent-handoff-functions) (per-agent handoff functions — QA, Security Auditor, Reviewer, Release Engineer, Documentation each call `findNextReadyDispatch()` before final WAIT), [§21.70](#2170-pm-pipeline-routing-for-in_progress-wps) (PM equivalent for IN_PROGRESS WP routing)

### 21.72 Unfixable Verifier Chain Rejection

**Introduced:** spec v2.6.0, [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) (fail-route coverage)

#### The defect

A work package whose pipeline chain contains a verifier stage (`qa`, `security-audit`, `code-review`) but no stage able to act on that verifier's FAIL result is a decomposition defect. Before v2.6.0, the ledger accepted such a chain unconditionally. The canonical example is `["qa", "code-review"]`: a `qa` FAIL normally routes to Developer (`FAIL_ROUTING_MAP["qa"] == "Developer"`), but `implementation` — the stage Developer owns — is not active. `resolveFailAgent` (§9.3.1) then falls back to the first active stage's agent, routing the FAIL to QA itself. The result is a **self-loop**: QA ↔ QA, bounded only by `MAX_REWORK_COUNT` (§16.2) rather than by any stage that can actually fix the underlying problem. §21.63, §21.66 and §21.67 describe the mechanics of this self-loop and the fixes (`null → false` re-engagement guard, P4b self-rework fallback) that keep it from deadlocking — those fixes remain necessary for chains that predate this rule, but they treat a symptom; this rule removes the cause for every new WP.

#### The rule

[§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation): for every active stage `S`, let `R = FAIL_ROUTING_MAP[S]`. If `R` owns an active pipeline stage `F` (via `AGENT_PIPELINE_MAP`), then `F` must be active and must appear at or before `S` in `CANONICAL_PIPELINE_ORDERING`. The rule is expressed entirely over manifest-derived maps — no stage or role name is hard-coded — so it re-evaluates correctly if `FAIL_ROUTING_MAP`, `AGENT_PIPELINE_MAP`, or the canonical ordering ever changes.

**Self-routing stages pass trivially.** A stage whose own FAIL target owns that same stage (`implementation` → Developer → `implementation`; `release-engineering` → Release Engineer → `release-engineering`; `documentation` → Documentation → `documentation`, under the current manifest) always satisfies the rule, because `F == S` is trivially at or before `S`. A stage whose FAIL target owns no stage at all is also exempt — `resolveFailAgent` never needs the fallback for such a target, so there is nothing for Rule 5 to guard against. Under the current manifest, the rule rejects exactly the chains that contain `qa`, `security-audit`, or `code-review` without an active `implementation` stage at or before them.

#### The error message

Rule 5 groups rejected stages by their missing fix stage and names the failing stage(s), the FAIL target role, the stage that role owns, the manifest key, and the remedy:

```
Pipeline chain [qa → code-review] cannot fix its own FAIL results: FAILs in qa, code-review route
to Developer (pipelines.fail_routing), but Developer's stage "implementation" is not active at or
before them. Add "implementation" ahead of qa, or remove the verifier stage(s) from the chain.
```

#### Legacy-WP treatment

Rule 5 is enforced only at the moment `active_pipeline_stages` is set. Stored chains are **never re-validated on read**, and there is **no migration** of existing WPs. A WP created before v2.6.0 that already holds a chain like `["qa", "code-review"]` keeps routing exactly as it did before this rule existed — through the `resolveFailAgent` fallback (§9.3.1, now documented as legacy-only), the `null → false` re-engagement guard (§21.66, now marked legacy-only), and the P4b self-rework fallback (§21.67, now marked legacy-only). None of those mechanisms are removed or altered by this rule; they remain load-bearing for every pre-v2.6.0 WP that has not been recreated with a valid chain. The `MAX_REWORK_COUNT` bound on such a self-loop is reached through a refused, persisted start — see [§21.74](#2174-rework-limit-reached-through-a-refused-start).

#### Scope of enforcement

Rule 5 applies to **every operation that sets `active_pipeline_stages`**, not only WP creation. Any present or future write path (for example, a future `ledger_update_pipeline_stages` tool) must route through `validateActiveStages` so the rule is enforced uniformly, rather than being re-implemented or bypassed at a new call site. See the write-path note in [§9b.2](operations.md#9b2-active-pipeline-stages-validation).

**Related sections:** [§9b.2](operations.md#9b2-active-pipeline-stages-validation) (Rule 5 definition and pseudocode), [§9.3.1](pipeline-routing.md#931-fail-routing-fallback) (fallback, now legacy-only), [§21.55](#2155-pipeline-stage-backward-compatibility) (legacy-chains bullet), [§21.60](#2160-single-stage-work-package-semantics) (single-stage self-routing interaction), [§21.63](#2163-fail-routing-fallback-semantics-legacy-chains-only--see-2172) (fallback semantics, legacy chains only), [§21.65](#2165-test-only-wp-production-method-prerequisite) (self-fixing-only chains for new test-only WPs), [§21.66](#2166-first-active-stage-re-engagement-loop-legacy-chains-only--see-2172) (re-engagement loop, legacy chains only), [§21.67](#2167-first-active-stage-self-rework-deadlock-legacy-chains-only--see-2172) (self-rework deadlock, legacy chains only)

### 21.73 Unmatched Acceptance-Criterion Update

- When `completePipeline`'s `acceptance_criteria_updates` includes an entry whose `criterion` text does not exact-match any existing criterion on the WP, the server still appends it as a new criterion (§12.3) — this append behaviour is unchanged and intentional, since relaxing the exact match (e.g. normalising whitespace or punctuation) would mask genuine typographic drift between an agent's paraphrase and the ledger's authoritative text
- What changes is visibility: every unmatched entry's text is collected during the same completion call and surfaced three ways — (1) the response payload gains `appended_criteria: string[]`, listing every appended text, for every caller including the PM; (2) the response text gains a note recommending the criterion text be copied verbatim from `ledger_get_work_package` next time; (3) for a non-PM caller, a single low-priority `"warning"` project comment names the WP and quotes each appended text, giving the PM and Synthesis an audit trail
- A PM override (`agentRole == "Project Manager"` completing a pipeline not owned by that role) still produces `appended_criteria` and the response note, but **not** the project comment — the PM is the audience the comment would otherwise be written for
- **Example:** A Developer calls `completePipeline` with `acceptance_criteria_updates: [{ criterion: "All unit tests pass — no regressions", met: true }]`, but the WP's actual criterion text reads `"All unit tests pass, no regressions"` (comma, not em dash). The exact match fails, a new criterion is appended verbatim, `appended_criteria` lists the Developer's text, and a project comment flags the mismatch for the PM to reconcile
- This closes the gap left by the otherwise-silent append: previously, a caller had no signal distinguishing an intentional new criterion from an accidental typographic near-miss on an existing one
- **Related:** [§12.3](operations.md#123-acceptance-criteria-merge-semantics) (merge semantics and the `appended_criteria` response field), [§9b.3](operations.md#9b3-artifact-declaration-expectation) (the sibling artifact-declaration signal, following the same "keep the rule, surface the signal" shape)

### 21.74 Rework Limit Reached Through a Refused Start

**Introduced:** spec v2.8.0, [§11.1](operations.md#111-algorithm) (circuit breaker), [§16.3](dependencies-and-rework.md#163-circuit-breaker), [§16.3c](dependencies-and-rework.md#163c-circuit-breaker-escalation-for-automated-orchestrators)

- **The former unreachable limit:** The rework counter increments inside `startPipeline`, and the circuit breaker errors on the start that makes it reach `MAX_REWORK_COUNT`. Before v2.8.0 the errored call wrote nothing, so the stored counter never exceeded `MAX_REWORK_COUNT - 1`. Every recommendation keyed on `rework_counts[*] >= MAX_REWORK_COUNT` (`BLOCK_FOR_REWORK_LIMIT`, `REVIEW_REWORK_LIMIT`, the §21.53 upstream propagation) was therefore unreachable, and a headless run (§16.3c) looped on refused starts without ever seeing the limit
- **Persisted counter and idempotence:** When the incremented count reaches the maximum from below, the refused start persists `rework_counts` (no pipeline is created) and still returns the error. When the stored count is already at or above the maximum, the call writes nothing, so repeated refused starts neither inflate the counter nor touch `last_updated`
- **Claim persistence for READY WPs:** `ledger_begin_work` on a READY WP claims first and then applies the guard chain. If the circuit breaker trips, the claim (READY → IN_PROGRESS, assignment) is persisted together with the counter, so the WP is left IN_PROGRESS with no pipeline rather than rolled back to READY. The PM recommendation `REVIEW_REWORK_LIMIT` (§14.1.2) then applies to it
- **Rework capacity is unchanged:** The threshold comparison is untouched; `MAX_REWORK_COUNT - 1` reworks run and the `MAX`-th start is the refused one. Only the persistence of that final increment is new
- **Headless resolution:** Once the limit is observable, an automated orchestrator resolves it per §16.3c: the supervisor cancels the WP itself with `agent_role: "Project Manager"`, logs the type and count, makes a best-effort project comment for Synthesis, and re-queries the PM action in the same routing pass. The PM node is not dispatched
- **Refused targeted start:** The same persistence applies when the refused start is a targeted rework (`rework_requested == pipelineType`, §11.1): the incremented count is persisted, no pipeline is created, and `rework_requested` is retained (it is cleared only by a start that succeeds). The stored count then satisfies `rework_counts[*] >= MAX_REWORK_COUNT`, so `REVIEW_REWORK_LIMIT` takes over (§14.1.2, §16.3c) instead of the run looping on a refused targeted start
- **Legacy verifier-only chains:** A pre-v2.6.0 WP whose chain has no fixer stage (§21.72, e.g. `["qa", "code-review"]`) self-loops through the `resolveFailAgent` fallback. That loop is bounded by `MAX_REWORK_COUNT` only because the final refused start is now persisted; before this rule the bound was not actually reachable
- **Related:** [§11.1](operations.md#111-algorithm), [§16.3](dependencies-and-rework.md#163-circuit-breaker), [§16.3c](dependencies-and-rework.md#163c-circuit-breaker-escalation-for-automated-orchestrators), [§14.1.2](recommendations.md#1412-project-manager-action-logic), [§21.27](#2127-auto-cancelled-pipelines), [§21.53](#2153-upstream-circuit-breaker-propagation), [§21.72](#2172-unfixable-verifier-chain-rejection)

### 21.75 Mid-Flight Pipeline Stage Adjustment

**Introduced:** spec v2.9.0, [§12.3c](operations.md#123c-updatepipelinestages) (`ledger_update_pipeline_stages`)

#### The defect this closes

Before v2.9.0, `active_pipeline_stages` was write-once: set by `createWorkPackage` with no later write path. A work package registered with the wrong stage list (for example, a security-sensitive WP missing `security-audit`) stayed wrong for its whole lifetime — `startPipeline` hard-rejects any stage not in the active list, so the missing verification never ran. The only documented remedy was cancel-and-recreate, which orphans every WP that depends on the recreated ID. `ledger_update_pipeline_stages` (§12.3c) replaces the whole list in place, under seven ordered guards, closing the gap without a new WP ID.

#### Reopen-then-restage sequence for a COMPLETE WP

A COMPLETE WP cannot be re-staged directly — guard 4 (§12.3c) rejects it. Recovery is a deliberate two-call sequence:

1. `ledger_update_work_package_status` (COMPLETE → IN_PROGRESS, `agent: "Project Manager"`) reopens the WP. This is the existing reopen path (§6.2, §21.44, §21.48): `revision += 1`, `rework_counts` reset to empty, `synthesis_generated` / `synthesis_generated_at` cleared, `pending_work_packages += 1`, and a cascade reblock of direct dependents.
2. `ledger_update_pipeline_stages` (`agent_role: "Project Manager"`) replaces the stage list on the now-IN_PROGRESS WP.

**Reordered guard evaluation.** §12.3c evaluates guard 3 (not `CANCELLED`) before guard 4 (not `COMPLETE`), and guard 4 before the running-pipeline guard (5) and the removal guard (6). This ordering means a PM who targets a COMPLETE WP always receives the actionable "reopen first" message — naming `ledger_update_work_package_status` explicitly — even when the requested list would also fail the removal guard. The less-actionable removal rejection is never surfaced first when both conditions apply.

#### Downstream replay after inserting a stage

Inserting a stage ahead of previously-passed stages does not require manually re-running them. Once the new stage is active and reaches PASS, the existing routing engine replays everything downstream of it unaided, using the standard newer-upstream-PASS checks (§14.6, §11.1.1) rather than any special-cased logic:

- Example: a 4-stage WP (`implementation`, `qa`, `code-review`, `documentation`, all PASS) is reopened and re-staged to insert `security-audit` between `qa` and `code-review`. The Security Auditor handoff's "first-run" branch (`RUN_SECURITY_AUDIT`, [§14.1.2](recommendations.md#1412-project-manager-action-logic)) fires on the strength of the existing `qa` PASS and the absence of any prior `security-audit` pipeline — it does not consult `assigned_to`.
- A PASS on the newly-inserted stage then re-engages `code-review` (its `last_updated` now post-dates the upstream PASS), then `documentation` behind it, through the same mechanism.
- The terminal-stage auto-finalize (§6.2.1) returns the WP to COMPLETE once the last active stage PASSes again.

#### Bookkeeping recomputed automatically

- **`passed_stages` / `progress_pct`:** `updateWorkPackageWithSync` (the shared write path behind every multi-field WP mutation) recomputes the root summary's `passed_stages` from the **new** stage list and re-syncs `.meta.json` `progress_pct` in the same write. §12.3c does not compute either value itself.
- **No `rework_counts` initialisation for a newly added stage:** `rework_counts` is keyed by pipeline type and starts every type at an implicit zero. A stage added to the chain needs no explicit counter entry — its first start simply has nothing to count yet.
- **`assigned_to` nulling on removal:** If the stage being removed is the one `wp.assigned_to`'s role currently owns (via the `PIPELINE_AGENT_MAP` reverse lookup), §12.3c nulls `wp.assigned_to` and the matching root-summary field in the same write. Without this, the WP would keep an `assigned_to` value that names no active stage — invisible to every role's `ledger_get_next_action` handler, since each handler gates on both stage membership and `assigned_to == role`. This mirrors the existing precedent at `reopenCancelledWp` and the IN_PROGRESS → READY transition (§21.48).

#### Rework-counter interaction (§21.74)

`ledger_update_pipeline_stages` never modifies `rework_counts`. A COMPLETE WP's counters are already cleared by the reopen in step 1 above, so the reopen-then-restage recovery path starts clean. A WP that is stuck **at** the rework limit is different: since v2.8.0 ([§21.74](#2174-rework-limit-reached-through-a-refused-start)) a refused start persists the tripped counter, so re-staging such a WP does not unstick it — the counter stays at `MAX_REWORK_COUNT` for the type that tripped it regardless of what the stage list now contains. The PM must call `ledger_reset_rework_count` for that type as a separate, deliberate step. Where the response from `ledger_update_pipeline_stages` observes a counter at or above the limit, it names `ledger_reset_rework_count` in its next-step guidance.

#### Legacy verifier-only chains

Re-staging can add `implementation` to a pre-v2.6.0 chain that has none (§21.72), and the resulting chain passes [§9b.2 Rule 5](operations.md#9b2-active-pipeline-stages-validation) — Rule 5 only requires that a fixer stage be active, not that it have real authoring work. Per [§21.67](#2167-first-active-stage-self-rework-deadlock-legacy-chains-only--see-2172), adding `implementation` alone is not a remedy for a decomposition defect: a Developer stage with nothing to author passes on nothing, and the failing check still has nobody to meaningfully fix it. Re-staging is the right tool only where the work package has real authoring work for the newly active stage; otherwise cancel-and-recreate (§21.72) remains the correct recovery.

**Related:** [§12.3c](operations.md#123c-updatepipelinestages) (guards, dual-document write, response shape), [§9b.2](operations.md#9b2-active-pipeline-stages-validation) (validation rules, which this operation reuses unchanged), [§21.44](#2144-rework-count-reset-on-wp-reopen) / [§21.48](#2148-consolidated-reopen-workflow-guidance) (reopen bookkeeping), [§21.67](#2167-first-active-stage-self-rework-deadlock-legacy-chains-only--see-2172) / [§21.72](#2172-unfixable-verifier-chain-rejection) (legacy verifier-only chains), [§21.74](#2174-rework-limit-reached-through-a-refused-start) (persisted rework counters)

### 21.76 Invalid `rework_stage` on a Technical Blocker

**Introduced:** spec v2.10.0, [§3.5](data-model.md#35-supporting-types) (`Blocker.rework_stage`), [§6.2](state-machines.md#62-transition-table), [§21.11](#2111-transition-to-blocked-requires-blocker)

- **Rejection at block time:** A transition to BLOCKED is rejected when `blocked_by.rework_stage` is set and any of these holds: the blocker `type` is not `technical`; the stage is not in `wp.active_pipeline_stages`; no active stage has a (non-auto-cancelled) pipeline yet; or the stage is not ordered strictly before the latest active stage that has a pipeline
- **Evaluated before auto-cancel:** Validation runs against the pipeline state before the transition's auto-cancel side effect, so a pipeline that is IN_PROGRESS at block time counts as the latest stage (§21.11, §21.27)
- **First-active-stage rejection is expected:** When the latest pipeline is on the WP's first active stage, nothing is ordered before it, so there is nowhere to send the rework. The blocker then belongs to that stage's own FAIL path (self-rework) or must be untargeted — e.g. a documentation-only WP (`["documentation"]`)
- **Recovery:** Block again with a valid target, or without `rework_stage` (an untargeted blocker, §21.43)
- **Related:** [§3.5](data-model.md#35-supporting-types), [§6.2](state-machines.md#62-transition-table), [§21.11](#2111-transition-to-blocked-requires-blocker), [§21.24](#2124-documentation-fail-escalation), [§21.43](#2143-post-technical-blocker-unblock-routing-untargeted-blockers)
