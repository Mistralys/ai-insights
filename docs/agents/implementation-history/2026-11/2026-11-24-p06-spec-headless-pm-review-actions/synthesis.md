# Synthesis: P06 Spec Headless PM Review Actions

**Status:** COMPLETE (10/10 work packages, all pipeline stages PASS)

### Outcome Summary

The workflow specification was amended from v2.9.0 to v2.10.0 as spec text only. Every PM action now has a prescribed headless outcome (new §16.3e matrix), abandoned-WP detection is narrowed to a defensive integrity check evaluated after routing, and technical blockers can name a `rework_stage` that is routed automatically through `rework_requested` and the new `targetedReworkAgent` helper. The version, README changelog, manifest `spec_version` and both module changelogs were bumped together. Implementation, tests and persona updates were left as follow-ups, and the baseline-worktree comparison in the exit gate was skipped.

### Metrics

- Work packages: 10/10 COMPLETE; 41 of 41 pipeline stages PASS (WP-010 had five stages, the rest four). No FAIL pipelines and no rework cycles.
- QA acceptance checks: WP-001 6/6, WP-003 7/7, WP-007 7/7, WP-008 5/5, and WP-010 4791/4791 full `npm test` tests plus 40/40 workflow-manifest tests. Other WPs were verified by inspection with no counts recorded.
- Exit gate (WP-010): `validate-workflow-manifest`, `check:roles`, `npm test`, `workflow-manifest.test.ts` and `check-version-sync` all pass. Anchor sweep reports zero unresolved links.
- Code review: 0 blocking issues across all WPs; one reviewer-applied fix (WP-009 anchor).
- Coverage: not applicable (documentation-only change).

### Strategic Recommendations

- **Order-dependent validation rules:** §21.11 states the `rework_stage` rule as numbered pseudocode with a rationale on the snapshot step and a worked example showing the failure if auto-cancel runs first. Reuse this form for any spec rule whose result depends on evaluation order relative to side effects (flagged as a gold nugget by the WP-007 reviewer).
- **One helper, many citation sites:** `targetedReworkAgent` (§14.15) states the routing predicate once and ten sites cite it. This avoided wording drift and avoided restructuring the six role engines. The same pattern suits future cross-cutting engine priorities.
- **Fatal over cancel for headless judgement actions:** §16.3e stops a headless run with a consistent, resumable ledger rather than cancelling WPs, so deliverables are not silently dropped.
- **Anchor hygiene:** The WP-010 sweep found 15 unresolved links, 14 of them pre-existing. A scripted anchor sweep is a cheap exit-gate check for any spec edit that retitles headings.
- **Forward references across WPs:** Several WPs cited sections authored later (§21.11, §21.12, §21.76, §16.3e). Reviewers tracked them as documentation-forward items and the final gate confirmed that they resolve.

### Code Insights

**Developer**
- WP-001: Added a BLOCKED -> BLOCKED row to the §6.2 table so all three -> BLOCKED rows carry the `rework_stage` validation.
- WP-002: The "Owner continues" bullet in §11.1.2 was worded from the plan and `constraints-workflow.md`, because the brief's verbatim text was not in the plan folder. It remains unverified against the brief.
- WP-003: Kept the 3b/3d labels and reordered them (3, 3c, 3d, 3b) rather than renumbering; 3b also computes `idle_hours`.
- WP-004: The new role-engine priority was numbered 3b to keep existing cross-references valid; the "b" suffix is now used for different priorities across engines.
- WP-007: §21.18 still names `REVIEW_ABANDONED`, only to negate it as the mitigation.
- WP-010: The baseline worktree test run was not repeated, as the change is docs and version only.

**QA**
- WP-003: `idle_hours` expression is duplicated between the 3d and 3b pseudocode.
- WP-004: The overloaded "b" priority suffix could confuse cross-references.
- WP-010: The `.ts` grep matches one pre-existing line whose anchor was fixed; the `self\.` grep false-positives on "itself.". Baseline comparison not executed.

**Reviewer**
- WP-007: §21.43 option (a) still suggests unclaim and re-claim for untargeted blockers; this is intentional per the brief.
- WP-004: Consider a shared common-priorities section in a future spec-structure plan.
- WP-009: Applied the Appendix A §16.3e anchor fix.

**Documentation**
- WP-006: Fixed an unrendered warning-symbol escape in the §15.4 stuck-agent callout.
- WP-008: §21.49 "e.g., re-claiming an abandoned WP" phrase was left for the WP-010 sweep.

### Deferred & Follow-Up Items

**Deferred**
- Project-level / WP-006 (Planner): `MAX_DISPATCHES_WITHOUT_PROGRESS` manifest constant in `shared/workflow-manifest.json` is deliberately spec-only until the orchestrator implementation consumes it; it needs schema and validator changes (`additionalProperties: false`). Priority: low until the orchestrator follow-up.
- Whole project (Planner): Implementation, tests and persona updates for the v2.10.0 spec (server, orchestrator, role engines, personas) are follow-ups. `constraints-workflow.md` is to be updated only once enforcement is implemented.
- WP-004 (Reviewer, Developer): Shared "common role priorities" section for the six role engines, deferred to a dedicated spec-structure plan. Rationale: avoids restructuring traceability anchors.
- WP-005 (Planner): Merging §13.1 step 2b into a reference to §14.1.2 3d, deferred; it changes section boundaries that implementations trace to.
- WP-002 (Developer, Documentation, Reviewer): Compare the "Owner continues" wording in §11.1.2 with the original brief if it surfaces. Priority: low.
- WP-010 (Release Engineer): Release of the open WIP entries (mcp v2.14.0, root v2.17.0) remains for the user to finalize.

**Out-of-scope**
- WP-009: The `MAX_HANDOFF_DEPTH` 50 vs 100 divergence.
- WP-003: Work from the brief's `### Structural Observations`.

**Follow-up process items**
- WP-010 (QA, Reviewer): Use `\bself\.` in future symbol greps, and exclude pure anchor-fix lines from the `.ts` check.
- WP-010 (QA): Baseline-worktree comparison in the exit gate was skipped; future plans may relax it for docs-only changes.

### Next Steps

1. Plan the implementation follow-up for v2.10.0: `rework_stage` and `rework_requested` fields, §6.2 transition rules, §11.1 targeted rework counting, §14.14 and §14.15 helpers, role-engine priorities and the finalisation guard.
2. Plan the orchestrator work that consumes the §16.3e matrix, including `MAX_DISPATCHES_WITHOUT_PROGRESS` and its manifest and schema change, plus the persona updates that recommend `rework_stage` on technical blockers.
3. After implementation lands, update `constraints-workflow.md` to document the enforced behavior.
4. Release the open WIP changelog entries (mcp v2.14.0, root v2.17.0).
5. Consider a dedicated spec-structure plan for the common role priorities section.
