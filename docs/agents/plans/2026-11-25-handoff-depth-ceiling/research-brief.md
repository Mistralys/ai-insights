# Research Brief

> Slim brief for a STUB plan. Verified on 2026-11-25. Expand it when the plan is fleshed out.

## Scope Sketch

- Workflow specification §18 and Appendix A — `mcp-server/docs/agents/workflow-specification/` — modification
- Shared workflow manifest constants — `shared/workflow-manifest.json`, `shared/workflow-manifest.schema.json`, `scripts/validate-workflow-manifest.js` — modification
- MCP server ceiling calculation — `mcp-server/src/utils/workflow-helpers.ts`, `mcp-server/src/schema/workflow-manifest-schema.ts` — modification
- Runtime config and GUI settings form — `mcp-server/src/gui/config.ts`, `mcp-server/gui/public/views/config.js`, `mcp-server/gui/public/api-client.js` — modification
- Manifest documentation — `mcp-server/docs/agents/project-manifest/` — modification

## Area: Specification

### Verified References
- `mcp-server/docs/agents/workflow-specification/auxiliary-systems.md` §18.2: `MAX_HANDOFF_DEPTH = 50 // Static floor; configurable at runtime via gui-config`.
- Same file §18.2.1: `effectiveMax = max(MAX_HANDOFF_DEPTH, total_work_packages × 30)`, an example table (0 WPs → 50, 1 → 50, 3 → 90, 5 → 150, 8 → 240), the rationale for ×30 (4–6 happy-path, ~6–9 rework, ~10–15 headroom handoffs per WP), the note that ×30 assumes `MAX_REWORK_COUNT` = 5, and a warning that cancelling WPs shrinks the ceiling.
- `mcp-server/docs/agents/workflow-specification/walkthrough.md` L144, Appendix A: `MAX_HANDOFF_DEPTH | 50 | Static floor … Effective max = max(50, total_work_packages × 30)`.
- `mcp-server/docs/agents/workflow-specification/README.md` L5: The spec README says `**Version:** 2.9.0`; the v2.10.0 text was removed from the spec before the merge (see `docs/agents/projects/workflow-reliability-topics.md`).

### Constraints
- Workflow logic changes go spec first, then code, then tests, then `constraints-workflow.md` (root `AGENTS.md`, Root-Level / Cross-Project table).

## Area: Shared manifest

### Verified References
- `shared/workflow-manifest.json` L130–L135: `constants` = `{ max_rework_count: 5, stale_pipeline_hours: 24, max_handoff_depth: 100, handoff_depth_multiplier: 30 }`.
- `shared/workflow-manifest.schema.json` L162: all four constants are `required`. L175–L184 describe `max_handoff_depth` ("Default maximum auto-handoff depth…") and `handoff_depth_multiplier` ("Multiplier applied to work package count…").
- `scripts/validate-workflow-manifest.js` L230: `numericConstants` lists all four.
- `mcp-server/src/schema/workflow-manifest-schema.ts` L70–L71: `max_handoff_depth` and `handoff_depth_multiplier`, both `z.number().int().positive()`.
- The orchestrator does not read either constant (no match under `orchestrator/` for `handoff_depth`).

### Structural Observations
- The multiplier is **already** a centralised constant (`constants.handoff_depth_multiplier`), read once in `workflow-helpers.ts`. What is not centralised is the runtime-config default for `max_handoff_depth`: `mcp-server/src/gui/config.ts` hard-codes `100` twice instead of reading the manifest.
- `max_handoff_depth` git history: the value 100 arrived in the manifest with commit `ed7d8bca` ("Orchestrator: Stage prompt templating"); the spec was not updated.

## Area: Ceiling calculation

### Verified References
- `mcp-server/src/utils/workflow-helpers.ts` L39–L43: `_DEFAULT_MAX_HANDOFF_DEPTH` and `_HANDOFF_DEPTH_MULTIPLIER`, both from `workflowManifest.constants`.
- Same file L51–L57 `getMaxHandoffDepth()`: returns `getConfig().max_handoff_depth`, falling back to the manifest default when the config is not initialised.
- Same file L59–L76 `effectiveMaxDepth(totalWorkPackages, configMax = getMaxHandoffDepth())`: `Math.max(configMax, totalWorkPackages * _HANDOFF_DEPTH_MULTIPLIER)`. The docblock says "defaults max=50", which is stale against the manifest's 100.
- `mcp-server/src/tools/workflow-handoff.ts` L185–L262 `buildHandoffResponse`: auto-handoff is emitted only while `root.auto_handoff_depth < effectiveMaxDepth(root.total_work_packages ?? 0)`; otherwise it sets `handoff_suppressed_reason: 'depth_limit_reached'` and writes a high-priority System warning comment. The counter counts every auto-handoff in the project, including those not tied to a WP (PM routing rounds, Documentation → Synthesis).
- Reset sites: `mcp-server/src/tools/project-lifecycle.ts` L894 (`completeSynthesis`, §18.4) and `mcp-server/src/utils/project-reset.ts` L467.

### Constraints
- With a pure `total_work_packages × multiplier` formula, a project with zero WPs gets a ceiling of 0, so its first auto-handoff is suppressed and a warning comment is written. A fixed allowance is required.

## Area: Runtime config and GUI

### Verified References
- `mcp-server/src/gui/config.ts` L22–L28 `GuiConfigSchema`: `max_handoff_depth: z.number().int().min(1).default(100)`. L44–L50 `DEFAULT_CONFIG.max_handoff_depth: 100`. `GuiConfigPartialSchema` is derived from `GuiConfigSchema`.
- `mcp-server/gui/public/views/config.js` L212 (`#max-depth` number input) and L264 (`API.updateConfig({ …, max_handoff_depth: maxDepth, … })`).
- `mcp-server/gui/public/api-client.js` L59: JSDoc `max_handoff_depth - Maximum consecutive auto-handoffs`.
- `mcp-server/docs/agents/project-manifest/constraints.md` L519: `gui-config.json` is the single source of truth for runtime-adjustable settings (`auto_handoff_enabled`, `max_handoff_depth`).

### Constraints
- `GuiConfigSchema` is a plain `z.object`, so an existing `gui-config.json` that still holds `max_handoff_depth` would have the key stripped on parse rather than rejected. To be confirmed by test when fleshing out.

## Area: Tests and documentation

### Verified References
- Tests referencing the symbols: `mcp-server/tests/utils/workflow-helpers.test.ts`, `mcp-server/tests/utils/workflow-manifest.test.ts`, `mcp-server/tests/tools/workflow-handoff.test.ts`, `mcp-server/tests/integration/auto-handoff.test.ts`, `mcp-server/tests/gui/config.test.ts`, `mcp-server/tests/gui/config-tabs.test.ts`, `mcp-server/tests/gui/handoff-config-integration.test.ts`, `mcp-server/tests/gui/api.test.ts`.
- Manifest docs: `mcp-server/docs/agents/project-manifest/api-surface.md` L682, L4973, L4978, L6800, L7109–L7115 (several still say the default is 50); `constraints.md` L519; `data-flows.md` Flow 13 (L881 on); `tech-stack.md` L204; `file-tree.md`.

## Strategic Context

- Found during P06 (`docs/agents/implementation-history/2026-11/2026-11-24-p06-spec-headless-pm-review-actions/`, Deferred 9) and carried as Deferred 6 in P07. The user's standing preference is one slim stub plan per spec divergence.
