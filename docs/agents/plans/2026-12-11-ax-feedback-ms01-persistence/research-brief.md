# Research Brief

Covers MS01 of the AX Feedback project. The first draft of this brief assumed a per-project sibling file and a sink inside `insights.jsonl`; both decisions were replaced (see Strategic Context), and every area below reflects the revised design.

## Scope Sketch

- MCP server schema and storage — `mcp-server/src/schema/`, `mcp-server/src/storage/` — new code (AX schema, repository-level AX store)
- MCP server tools — `mcp-server/src/tools/` — new code (AX tool module) + modification (`registry.ts`, `help-content.ts`)
- Repository-name derivation — `mcp-server/src/utils/ledger-root.ts`, `mcp-server/src/tools/repository-context.ts` — modification (extract a helper)
- MCP server tests — `mcp-server/tests/` — new code
- MCP server manifest and changelog — `mcp-server/docs/agents/project-manifest/`, `mcp-server/changelog.md` — modification
- Transient AX sink spec and ignore rules — `docs/references/`, `.gitignore` — new document + modification
- Shared AX partial — `personas/shared/partials/ax-feedback.md` — modification
- AX includer personas (ledger Developer and Synthesis, eight standalone personas) — `personas/*/src/meta/`, `personas/ledger/src/content/9-synthesis.md` — modification
- Persona build validation — `scripts/lib/`, `scripts/build-personas.js`, `scripts/tests/` — new code + integration
- Personas manifest and changelog — `personas/docs/agents/project-manifest/`, `personas/changelog.md` — modification
- Workspace hub documents — `docs/agents/project-manifest/`, root `README.md`, `docs/references/multi-store-guide.md` — modification
- Orchestrator — `orchestrator/src/` — integration check only (no change expected)

## Area: MCP Server Storage (repository-level store)

### Verified References
- `mcp-server/src/storage/task-store.ts` (L1–L60): per-store state file at `{storePath}/.tasks/tasks.json`; the dot-directory is its own lock scope (`withLock({storePath}/.tasks)`) and "project enumeration skips it like any other dot-directory". Exports `taskDir()`, `taskFilePath()`, `readTaskFile()` (result `ok | invalid`), `mutateTaskFile()`. `TaskFileInvalidError` documents the fallback contract: an unreadable file is **reported, never overwritten**, because "stores are user-synced, often with Git, so 'start from empty' would silently destroy the user's tasks on the next write".
- `mcp-server/src/storage/knowledge-store.ts` (L66–L100): `KnowledgeStoreManager` keeps repository insights at `{ledgerRoot}/.knowledge/{repoName}-insights.json`; `repositoryStorePath(repoName)` validates the name against path traversal and reserves `global`. This is the precedent for repository-keyed state in the ledger root, keyed by derived repository folder name.
- `mcp-server/src/tools/knowledge.ts` (L60–L80): store resolution for repository-scoped writes — `isStoreContextInitialized()` then `getStoreRouter().resolveStoreForRepo(repoName)` (null → `StoreNotRegisteredError`), else `resolveLedgerRoot()`.
- `mcp-server/src/storage/ledger-store.ts` (L895–L1075): `listAllProjectDirs()` skips non-directories and dot-prefixed entries at both depths and classifies by `.meta.json`; `listProjectsByFolderNames()` likewise skips dot-prefixed entries. A dot-directory at the store root is invisible to project enumeration.
- `mcp-server/src/storage/repository-registry.ts` (L1–L115): plain-function module (`loadRegistry`, `saveRegistry`, `findByFolderName`, `getAllFolderNames`); `.repositories.json` sits directly under the store root. Registry entries can carry several folder names.
- `mcp-server/src/storage/json-state-file.ts` (L1–L110): `readJsonStateFile(path)` → `missing | parsed | unparsable` (rethrows other I/O errors); `keepCorruptCopy(path)`.
- `mcp-server/src/storage/atomic-writer.ts`, `file-lock.ts`: `atomicWriteJson`, `withLock`.
- `mcp-server/src/utils/ledger-root.ts`: `resolveLedgerRoot()` (L32), `projectSlugFromPath()` (L51), `inferProjectRootFromPlanPath()` (L75), `deriveRepoName(projectPath, resolvedRoot?)` (L113; returns `'unknown'` when no `docs/agents` anchor or an unsafe name; lowercases the root basename).
- `mcp-server/src/utils/store-resolution.ts` (L45–L80): `resolveMultiStoreLedgerRoot(projectPath, testOverride?)` — a string `testOverride` short-circuits; otherwise multi-store router lookup by derived repo name.
- `mcp-server/src/utils/project-resolver.ts` (L36): `resolveProjectPath({ project_path?, cwd_path? })` — `project_path` wins; `cwd_path` detects the project through the ledger (FOUND / NOT_FOUND / AMBIGUOUS, throws on failure).
- `mcp-server/src/schema/enums.ts` L59–L60: `CommentPriority = z.enum(['low','medium','high'])`; `mcp-server/src/schema/common.ts` L123: `uuidField()`.
- `mcp-server/gui/api.ts` L854: project deletion removes the project storage directory only; a store-root dot-directory survives it.

### Established Patterns
- Small JSON state files in a store-root dot-directory with their own lock scope — `mcp-server/src/storage/task-store.ts`, `mcp-server/src/storage/knowledge-store.ts`
- Repository-keyed file named from a validated repo folder name — `mcp-server/src/storage/knowledge-store.ts` L88–L92
- Plain-function modules for stateless storage helpers (insight `f389f9ce-86cc-4b4e-ac83-eb131fbdc29d`) — `mcp-server/src/storage/repository-registry.ts`
- Dual-schema: strict input, permissive storage — `mcp-server/docs/agents/project-manifest/constraints-storage.md` → "Dual-Schema Pattern"; unknown stored ids pass through
- Persistent knowledge scoped to a stable repository identifier, with the session slug kept only as a provenance field (insight `1edaeeab-a4bd-441e-9f7d-3bcbf525e893`)

### Structural Observations
- `mcp-server/src/tools/repository-context.ts` (L84–L96): derives the repository name from `cwd_path` by building a synthetic plan path (`${cwd_path}/docs/agents/plans/synthetic-slug`) and calling `deriveRepoName`. The AX tools need the same derivation; copying the synthetic-path trick would duplicate it.
- `mcp-server/src/storage/task-store.ts` and the AX store would share the "reported, never overwritten" invalid-file policy; the task store keeps its own error type, and no shared base exists.

### Constraints
- Test stores on temporary directories, never `mcp-server/storage/ledger/` (hub `constraints.md` → Live Workspace).
- Never write to `stdout` from the server.
- Lock acquisition costs ~350–850 ms when contested (insight `271fefef-6868-4efc-bc7c-d96c23b69c1d`): one call records a whole session.
- Tests derive repo names from `mcp-server/tests/utils/derive-repo-name.test.ts` patterns; `mcp-server/tests/tools/repository-context.test.ts` covers the tool being refactored.

## Area: MCP Server Tools

### Verified References
- `mcp-server/src/tools/observations.ts` (L1–L230): tool-module pattern — `project_path?` / `cwd_path?` schema fields, `resolveProjectPath`, errors as `{ content: [{ type: 'text', text: 'Error: …' }], isError: true }`, `_internal` export, `register(server)` via `server.registerTool(name, { description, inputSchema }, handler as any)`. `addProjectComment` returns the whole root index.
- `mcp-server/src/tools/repository-context.ts` (L16–L30, L84–L125): parameters `cwd_path` / `repository_name`; resolves the registry entry through `findByFolderName`.
- `mcp-server/src/tools/registry.ts` (L1–L60): frozen `TOOL_MODULES` `{ id, register }` list; `registry.test.ts` fails when a module calling `registerTool` is unlisted.
- `mcp-server/src/tools/help-content.ts` (L1–L100, L780–L840): `TOOL_HELP` record, hand-maintained overview table; `tests/tools/help-content-coverage.test.ts` checks per-tool entries only.
- `mcp-server/src/tools/workflow-next-action.ts` (L195–L240), `pipeline.ts` (L40–L110): no routing string names an observation or comment tool as a next step; nothing in routing needs to know about AX.

### Established Patterns
- Tool module = one file exporting `register` and `_internal` — `mcp-server/src/tools/observations.ts`, `knowledge.ts`, `tasks.ts`
- Fixed-value string parameters as `z.enum` with the values repeated in `.describe()` — `mcp-server/src/schema/task.ts`
- Batch-friendly mutation surfaces are justified by lock cost (insight `271fefef-…`)

### Structural Observations
- `mcp-server/src/tools/help-content.ts`: the overview table is hand-maintained per tool; the coverage test does not check overview rows.

### Constraints
- New tool modules need a `TOOL_MODULES` entry and a `TOOL_HELP` entry (`mcp-server/AGENTS.md` → Manifest Maintenance Rules).
- MCP tool handlers resolve stores through the multi-store helpers (`constraints-storage.md`).

## Area: MCP Server Tests, Manifest and Changelog

### Verified References
- `mcp-server/tests/tools/observations.test.ts`, `mcp-server/tests/helpers/create-temp-store.ts`: temporary-store tests via `_internal`.
- `mcp-server/tests/gui/tasks-parity.test.ts`: parity test over two hand-synchronised sources; cross-module reads from tests have precedent (`mcp-server/tests/gui/api-models.test.ts` reads under `personas/`).
- `mcp-server/tests/utils/derive-repo-name.test.ts`, `mcp-server/tests/tools/repository-context.test.ts`: existing coverage for the derivation and the tool being touched.
- `mcp-server/AGENTS.md` (L96–L117): "Add new MCP tool" → `api-surface.md`, `file-tree.md`, `data-flows.md`; "Change schema/validation" → `constraints-storage.md`.
- `mcp-server/docs/agents/project-manifest/constraints-storage.md`: "Knowledge Store Constraints" (L23), "Task Store Constraints" (L186), "Schema Strictness Patterns" (L248). `api-surface.md`: "Observation Tools" (L577), "Task Tools" (L970).
- `mcp-server/docs/agents/workflow-specification/data-model.md`: Project and WP entities only; tasks and knowledge are not in the specification. `shared/workflow-manifest.json` L3 `"spec_version": "2.9.0"`; a parked v2.10.0 text exists.
- `mcp-server/changelog.md` L3: `v2.14.0` is the topmost, released; no WIP entry. `mcp-server/package.json` L11: `"sync-version": "node scripts/sync-version.js"`.

### Constraints
- One WIP changelog entry per changelog; next version = last release + bump (hub `constraints.md` → Changelog Rules). Tests are platform-agnostic (`os.tmpdir()`, `path.join`).

## Area: Transient AX Sink Spec and Ignore Rules

### Verified References
- `docs/references/insights-sidecar-reference.md` (v1.3): the format-spec precedent — flat, string-only JSON Lines, a Location section, consumer rules. It is **not** modified by this milestone; `insights.jsonl` and its consumers (`personas/shared/partials/insight-compilation.md`, `personas/ledger-support/src/content/ledger-knowledge-archiver.md` Mode B, `personas/standalone/src/content/git-committer.md` archival set) are untouched.
- `docs/references/gitignore-template.txt`: the ignore template for consuming repositories; carries `/docs/agents/**/insights.jsonl` and `/docs/agents/insights/*.jsonl`. `docs/references/workflow-and-ledger.md` links to it.
- Root `.gitignore` L14–L15: `/docs/agents/insights/` and `/docs/agents/**/insights.jsonl` are ignored here.
- `personas/standalone/src/content/git-committer.md` L251: "Leave an untracked file that belongs to no group out of every commit, and list it separately in the presentation" — an unignored AX sink is never committed, only listed; no Git Committer change is needed.
- `docs/references/multi-store-guide.md` L15: lists the dot-directories of a store (`.knowledge/`); L193 describes `.tasks/tasks.json`.

### Established Patterns
- Reserved flat string-only JSONL, lenient consumption, non-blocking appends — `docs/references/insights-sidecar-reference.md`
- Ignore rules for transient agent files live in both the root `.gitignore` and `docs/references/gitignore-template.txt`

### Structural Observations
New code only — a new reference document and two new ignore lines; no existing structure is reshaped.

### Constraints
- The sink is local and never committed; it carries no plan identity and sits at one fixed repository-relative path, `docs/agents/ax-feedback.jsonl`.

## Area: Shared AX Partial

### Verified References
- `personas/shared/partials/ax-feedback.md`: `## AX Feedback` section — session review, automation-gap look-back, six categories (`tooling`, `context`, `instructions`, `handoff`, `codebase`, `other`), severity `low`/`medium`/`high`, chat block of up to 3 bullets (`- **{category} / {severity}:** {evidence}` and `→ {improvement}`, or "No friction encountered."), emitted immediately before the handoff status block. No variables, no conditionals.
- Template mechanics (`personas/docs/agents/project-manifest/api-surface.md` L95–L220): `{{#if flag}}…{{else}}…{{/if}}` with nesting; no `{{#each}}`; `{{variable}}` from YAML (unknown → warning); `{{version}}` resolves in frontmatter templates (`personas/persona-build.config.js` L50–L66).
- Includers (grep over `personas/*/src`): ledger `3-developer`, `9-synthesis`; standalone `developer`, `web-gui-specialist`, `dependency-curator`, `unit-test-auditor`, `documentation-curator`, `comms-curator`, `readme-curator`, `changelog-curator`. Each places `{{> ax-feedback}}` once and points workflow steps at it.
- No persona relays a sub-agent's AX block today (`personas/standalone/src/content/workspace-architect.md` L217, L339 and `personas/ledger-support/src/content/ledger-claude-coordinator.md` L113 are unrelated uses of "relay").
- `personas/shared/partials/knowledge-ownership.md` (included by `personas/ledger/src/content/1-planner.md` L93): the ownership-partial precedent for insight mutation tools; `personas/shared/partials/planner-output-template.md` carries the `## Knowledge Base Reconciliation` section.

### Established Patterns
- Parameterised shared partials with per-persona YAML values — `personas/shared/partials/insight-capture.md`, `insight-compilation.md` (constraints C57 / C58 in personas `constraints.md`)
- Partial includes at column 0 (insight `660d8039-d438-4402-b7e4-dd9578a6d576`)
- Tone stratification: descriptive content, imperatives only in constraints (`personas/docs/persona-design-guide.md` Core Philosophy §7)

### Structural Observations
- `personas/shared/partials/ax-feedback.md`: the chat block is the only output channel; nothing in it can attribute a persisted entry to an agent.

### Constraints
- Persona sources only; never edit generated output. Every persona change needs a version bump, date and changelog entry (personas `constraints.md` #25).

## Area: AX Includer Personas and Ledger Synthesis

### Verified References
- `personas/ledger/src/meta/3-developer.yaml`: newest changelog `3.21.1 (2026-12-11)`; `tools: central_pm/*`; `cc_tools: mcp__central_pm`; `mcp_tools:` table list (L128–L151).
- `personas/ledger/src/meta/9-synthesis.yaml`: newest changelog `3.16.1 (2026-12-11)`; `mcp_tools:` (L103–L119) has no knowledge or AX tool.
- `personas/ledger/src/content/9-synthesis.md`: Inputs (2 items), Operational Protocol, Knowledge Collection, Task Reconciliation, Output Format (`###` sections: Outcome Summary, Metrics, Strategic Recommendations, Code Insights, Deferred & Follow-Up Items, Next Steps), `{{> ax-feedback}}` at L98, Workflow steps 1–12 with cross-references "Steps 3–9 below" (step 2), "skip to Step 12" (step 5), "proceeding to Step 9" / "Continue with Step 9" (step 8), "proceeding to Step 10" / "Continue with Step 10" (step 9); step 10 Complete Synthesis, step 11 AX Feedback, step 12 Handoff.
- `personas/ledger/src/content/3-developer.md` (L127, L154): `{{> ax-feedback}}` and workflow step 6 AX Feedback; the Developer loops over several WPs per session.
- Standalone YAML `name` values: "Developer (Standalone)" (`insight_agent: Developer`), "Web GUI Specialist" (`insight_agent: Web GUI Specialist`), "Dependency Curator", "Unit Test Auditor", "Documentation (Standalone)", "Communications Curator", "README Curator", "Changelog Curator". Standalone personas have no `role`; the standalone Developer holds a narrow MCP grant (`central_pm/ledger_generate_error_code`).
- `docs/agents/project-manifest/cross-system-dependencies.md`: row "Insight mutation ownership" (L37) states Synthesis holds no insight-write or task-write tool and names the ownership partial and the Planner's reconciliation section.

### Established Patterns
- Per-persona YAML fields substituted into shared partials and validated by a build check — `scripts/lib/insight-validation.js` (insight `e832d2f4-7ace-4126-80c3-7f5be5ff62bd`: validations live in `scripts/lib/`, never inline in `build-personas.js`)

### Structural Observations
- `personas/ledger/src/content/9-synthesis.md`: AX entries recorded by earlier agents have no input path into the synthesis.
- `docs/agents/project-manifest/cross-system-dependencies.md` row "Knowledge Collection (Synthesis persona)": cites `personas/shared/partials/synthesis-knowledge-collection.md` (does not exist) and a tool grant `9-synthesis.yaml` does not have; it contradicts the "Insight mutation ownership" row. Stale.

### Constraints
- Ledger persona `role` must match `AGENT_ROLES` (cross-system Dependency Table, "Agent role names"). Capability-affecting persona edits record the grant change in the persona's changelog (personas `constraints.md` L232).

## Area: Persona Build Validation

### Verified References
- `scripts/build-personas.js` (L145–L215): `checks` descriptor list run by `runBuildChecks()`; `insight-fields` runs `validateInsightFieldsInDirs([...])`; rendered check `subagent-refs` builds personas in memory via `libraryModule.build({ ...config, check: true })`.
- `scripts/lib/insight-validation.js` (L1–L80): `validateInsightFields(yamlText, filename)`, `validateInsightFieldsInDirs(metaDirs)` (skips `_`-prefixed); `scripts/lib/yaml-utils.js` exports `parseYamlScalars`, `extractYamlBlockScalar`, `extractYamlText`, `extractYamlSequence`; `scripts/tests/insight-validation.test.js`. Root `package.json`: `"test": "npm run test:scripts"`.
- `personas/docs/agents/project-manifest/api-surface.md` L33–L40 (build check list), `docs/agents/project-manifest/root-tooling.md` L48 (`insight-validation.js` row).

### Established Patterns
- One validation module per field family, wired as a descriptor — `scripts/lib/insight-validation.js`, `scripts/lib/agent-slug-validation.js`
- Rendered-output checks run on an in-memory build, never files on disk — `scripts/lib/subagent-reference-validation.js`

### Structural Observations
- `scripts/build-personas.js`: each rendered check builds every persona again; a second rendered check would repeat the build.

### Constraints
- Root scripts use Node APIs only (hub Cross-Platform Policy rule 3).

## Area: Personas Manifest, Changelogs and Hub Documents

### Verified References
- `personas/docs/agents/project-manifest/api-surface.md`: Per-Persona YAML tables (L240–L286, L482–L516), Feature Flags by Agent (L520–L534), MCP Tool Allocation Matrix and Rationale (L536–L592), Shared Partials inventory (L642+; `ax-feedback.md` row lists the ten includers, variables "(none)"). `constraints.md`: C57 / C58 (insight partial pairing), #25 (version bump).
- `personas/changelog.md` L3: `## v3.42.0 - **WIP; UNRELEASED**` with three Shared AX bullets.
- `docs/agents/project-manifest/cross-system-dependencies.md`: rows "Error-code tools" (tool defs ↔ partial ↔ persona grants — the template for a tool-family row), "`insight_agent` / `role` coupling", "Insight mutation ownership"; the Validation Scripts list.
- `docs/agents/project-manifest/live-workspace.md`: "Ledger storage" row. `docs/agents/project-manifest/root-tooling.md`, root `README.md`: script inventories. `docs/agents/project-manifest/development-commands.md` → Verification by Change Type.
- Insight `53454e24-4329-4946-ab9f-3b94cd682f17`: after any project-manifest edit, run `node scripts/cli.js ctx-generate` (and `--check` for freshness).

### Constraints
- Cross-system sync points: update every counterpart in the same change and add a table row when a change adds one (root `AGENTS.md` Failure Protocol).
- Live workspace: large changes belong in a DEV workspace (hub `constraints.md` → Live Workspace).

## Area: Orchestrator

### Verified References
- `orchestrator/src/mcp_client.py` (L85–L140): `load_mcp_tools(session)` loads every advertised tool, no allowlist; `orchestrator/src/supervisor.py` (L274–L286) hard-codes only a best-effort `ledger_add_project_comment` call.

### Structural Observations
Nothing noteworthy — the orchestrator needs no change; new tools reach Deep Agents nodes automatically.

### Constraints
- Deep Agents tool availability is not governed by persona YAML tool lists (cross-system Dependency Table, "Deep Agents tool availability").

## Strategic Context

- Repository vision (`ledger_get_repository_context`): long-term "Personas First" — iterative persona improvement from working experience, plus operational reliability of the headless orchestrator. Persisted AX is the input that iteration needs; the orchestrator is where chat-only AX blocks vanish.
- Decisions from the planning conversation of 2026-12-11 that reshaped this brief: AX is repository-specific and local, with no global namespace; the ledger is the canonical store; standalone personas write to one transient, gitignored repository file that a later AX Curator (MS02) imports and resets; AX mutation (update, delete, status) is a ledger-side lifecycle, handled by the Curator and an AX remediation planning mode (MS03); AX carries no WP ids; recording is optional and never blocks work.
- Insights consulted: `1edaeeab-a4bd-441e-9f7d-3bcbf525e893` (scope persistent entries to a stable repository identifier, keep the session slug as provenance — drives the repository-keyed store and the `project` stamp), `f389f9ce-86cc-4b4e-ac83-eb131fbdc29d` (plain-function storage modules), `6c64f6bc-144b-4225-a535-39472a314b20` (dual schema), `271fefef-6868-4efc-bc7c-d96c23b69c1d` (lock cost → one call per session, batch mutations), `b56c71cb-87e1-4d4f-b13c-14e0248645ea` (`z.enum` for fixed values), `660d8039-d438-4402-b7e4-dd9578a6d576` (partial includes at column 0), `ccc4b889-597a-4b0a-b912-d04c12bcf635` (keep tool strictness, fix usage through persona guidance), `e832d2f4-7ace-4126-80c3-7f5be5ff62bd` (validations in `scripts/lib/`), `53454e24-4329-4946-ab9f-3b94cd682f17` (regenerate `.context/` after manifest edits). None is overtaken by this milestone.
