# Plan

> **Status: STUB — to be fleshed out.** This is a slim placeholder that captures intent, the user's decisions and the verified facts. Run the Planner on this folder in Normal Planning mode to expand it into a full plan before execution.

## Plan Audit Cycles
- Audits: none — Plan Auditor v1.14.0
- Architectural Reviews: none — Plan Architect Reviewer v2.6.0

## Summary

Replace the auto-handoff depth ceiling's `max(floor, WPs × 30)` formula with an additive one, and resolve the floor's spec-vs-manifest divergence (spec 50, manifest and runtime config 100) by removing the floor altogether. The `max()` floor is the wrong shape: it oversizes small projects and contributes nothing to large ones. What it really covers is the fixed per-project cost of handoffs that belong to no work package. Origin: P06 Deferred 9 (`docs/agents/implementation-history/2026-11/2026-11-24-p06-spec-headless-pm-review-actions/`), carried as Deferred 6 in the frozen P07 plan (`docs/agents/plans/2026-10-19-p07-status-guard-spec-alignment/`).

## User Decisions (2026-11-25)

1. The new ceiling is `effectiveMax = PROJECT_HANDOFF_ALLOWANCE + total_work_packages × HANDOFF_DEPTH_MULTIPLIER`.
2. The `max_handoff_depth` runtime setting goes away with the floor. It is replaced by a runtime setting for the multiplier (option b), editable in the GUI settings form (confirmed 2026-11-26).
3. The multiplier's default (30) lives in one central constant, so it is easy to find and change. The GUI setting overrides it; nothing else hard-codes the value.

## Known Facts

Verified on 2026-11-25; see `research-brief.md`.

- **The multiplier is already centralised.** `shared/workflow-manifest.json` `constants.handoff_depth_multiplier: 30` is read once into `_HANDOFF_DEPTH_MULTIPLIER` in `mcp-server/src/utils/workflow-helpers.ts`. Decision 3 is therefore met by keeping that constant as the single source and making every other default derive from the manifest. What is duplicated today is the floor's default: `mcp-server/src/gui/config.ts` hard-codes `100` twice.
- **Why a fixed allowance is needed.** `buildHandoffResponse` (`mcp-server/src/tools/workflow-handoff.ts`) emits an auto-handoff only while `auto_handoff_depth < effectiveMaxDepth(total_work_packages)`. With zero WPs, a pure multiplication gives a ceiling of 0, so the first handoff is suppressed and a warning is written. The counter also counts handoffs that belong to no WP (PM routing rounds, Documentation → Synthesis), which would otherwise eat into each WP's ×30 budget.
- **Nothing outside the MCP server reads the constants.** The orchestrator has no reference to either.
- **Stale documentation.** The `effectiveMaxDepth` docblock and several `api-surface.md` passages still say the default floor is 50.

## Intended Direction

- **Spec (next minor version at the time of the run):** rewrite §18.2 and §18.2.1 in `auxiliary-systems.md` with the additive formula, a new example table and the allowance's rationale. Replace the `MAX_HANDOFF_DEPTH` row in Appendix A (`walkthrough.md`) with `PROJECT_HANDOFF_ALLOWANCE` and `HANDOFF_DEPTH_MULTIPLIER` rows. Revise the cancellation-shrink warning to match.
- **Manifest:** replace `constants.max_handoff_depth` with a new `constants.project_handoff_allowance` and keep `handoff_depth_multiplier` as the single source for the multiplier. Update `shared/workflow-manifest.schema.json`, `scripts/validate-workflow-manifest.js` L230 and `mcp-server/src/schema/workflow-manifest-schema.ts`. Bump `spec_version`.
- **Ceiling:** `effectiveMaxDepth` in `workflow-helpers.ts` becomes `allowance + totalWorkPackages × multiplier`, with the multiplier read from the runtime config. `getMaxHandoffDepth()` is replaced by a `getHandoffDepthMultiplier()` that falls back to the manifest constant when the config is not initialised, mirroring today's fallback.
- **Runtime config:** in `mcp-server/src/gui/config.ts`, replace `max_handoff_depth` in `GuiConfigSchema` and `DEFAULT_CONFIG` with `handoff_depth_multiplier` (positive integer). Its default comes from `workflowManifest.constants.handoff_depth_multiplier`, not a literal, which also removes today's duplicated `100`. `GuiConfigPartialSchema` follows automatically.
- **GUI form:** the `#max-depth` input in `mcp-server/gui/public/views/config.js` (L212, L264) becomes a multiplier input whose help text shows the formula and the allowance; the `api-client.js` JSDoc (L59) follows.
- **Docs:** `api-surface.md`, `constraints.md` (runtime-config rule, L519: the setting list changes from `max_handoff_depth` to `handoff_depth_multiplier`), `data-flows.md` Flow 13, `tech-stack.md`, `constraints-workflow.md`, the changelogs.

## Open Questions

1. **Allowance value.** About 10–15 handoffs. Fix the number from the fixed per-project handoffs the workflow makes (count them in the spec's §13 handoff walk when fleshing out).
2. **Existing `gui-config.json` files** that still hold `max_handoff_depth`: confirm by test that the key is stripped on load and not rejected, and say so in the changelog. The old value is not carried over: it was a floor, not a multiplier.
3. **Is the allowance also a GUI setting?** Default assumption: no. It is a manifest constant only, since it covers the workflow's fixed handoffs, not project-specific tuning.

## Dependencies

- None on other plans. Topic T4 in `docs/agents/projects/workflow-reliability-topics.md`, independent of the other topics. It edits `mcp-server/src/utils/workflow-helpers.ts`, as T1 and T2 will, so do not run it in parallel with them.

## Recommended Workflow
- **Workflow:** to be decided when fleshed out (likely standalone: one formula, its constants, the spec section and the config form).
