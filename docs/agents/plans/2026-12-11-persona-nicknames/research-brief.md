
# Research Brief

## Scope Sketch

- Persona metadata and shared rules — `personas/*/src/meta/*.yaml`, new `shared/persona-nickname-rules.json` — new field + new file
- Persona build layer — `personas/plugins/` (new `nicknames/` plugin), `personas/persona-build.config.js`, `personas/plugins/ledger/frontmatter-templates.js`, new partial text under `personas/shared/partials/` — new code + modification
- Build wrapper and root scripts — `scripts/build-personas.js`, `scripts/lib/` (new validation + resolver glue), `scripts/lib/name-mapping.js`, `scripts/lib/agents-overview.js`, `scripts/package-personas.js`, `scripts/lib/launch-agent-core.js`, `.gitignore` — modification + new code
- MCP server GUI backend — `mcp-server/gui/api-models.ts` (pattern), new `mcp-server/src/gui/persona-nicknames.ts` + `mcp-server/gui/api-persona-nicknames.ts`, `mcp-server/gui/server.ts` route table — new code + integration
- GUI frontend — `mcp-server/gui/public/api-client.js`, `views/config.js` (`CONFIG_TABS`), new `views/config-persona-nicknames.js`, `views/config-persona-models.js`, ledger project views — new code + modification
- Documentation and manifests — root hub, personas, GUI and MCP-server manifests, changelogs — modification

## Area: Persona metadata and rendering (personas module)

### Verified References
- `personas/node_modules/@mistralys/persona-builder/dist/index.js` (L1000–L1040, `buildPersona`): the per-persona pipeline is `buildContext` → `runBuildContext` (plugins) → `runPersonaPartials` → `renderFrontmatter(template, context)` → body = `resolvePartials` → `resolveConditionals` → `resolveVariables` → output = `frontmatter + "\n\n" + body + "\n"` → `runPostRender(plugins, output, persona, target)`. A plugin therefore receives the **complete** rendered file (frontmatter included) in `onPostRender`, with `persona` metadata and `target`, but **no context**. `onBuildContext(context, persona, suite, target)` does receive `target` (4th argument).
- `personas/node_modules/@mistralys/persona-builder/dist/index.d.ts` (L2143): the library exports `resolveVariables`, `resolveConditionals`, `resolvePartials`, `stripComments`, `loadPartials`. `personas/plugins/ledger/index.js` already `require`s `js-yaml`, so a CJS plugin can use both.
- `personas/plugins/ledger/index.js` (L240–L420): `ledgerPlugin()` is the precedent for a build plugin — `onBuildContext` injects computed variables (`roster_rendered`, `cc_description`, model fields, `agent_<slug>` display-name rewrite), `onPostRender` caches output keyed `${persona.name}:${target}`, and the plugin sets `frontmatterTemplates` only for the numbered suite via `onSuiteInit`.
- `personas/persona-build.config.js` (whole file): config-level frontmatter templates `FRONTMATTER_STANDALONE_VSCODE` (`description: '{{description}}'`), `FRONTMATTER_STANDALONE_CC` (`description: '{{description}}'`, `role: {{name}}`), `FRONTMATTER_DA` (`description: '{{cc_description}}'`). `plugins: [ledgerPlugin(...)]` is the plugin list; every output directory is computed from `ROOT` in this one file.
- `personas/plugins/ledger/frontmatter-templates.js`: `FRONTMATTER_LEDGER_VSCODE` has the fixed `description: 'Step {{number}}/{{total}} in the agent workflow.'`; `FRONTMATTER_LEDGER_CC` uses `description: '{{cc_description}}'` and a `role: {{role}}` line (the line `scripts/lib/launch-agent-core.js` reads as the picker label).
- Rendered output (`personas/standalone/claude-code/manifest-curator.md`, `…/vs-code/manifest-curator.agent.md`, `…/deep-agents/manifest-curator.md`): frontmatter `description` is a single-quoted scalar on all three targets; the body starts `# {Title}` then `## Mission`. No `AUTO-GENERATED` header is present in the generated files (contradicts `personas/docs/agents/project-manifest/constraints.md` C1, which says generated files carry one).
- `personas/standalone/src/meta/manifest-curator.yaml`: persona YAML carries `slug`, `name`, `description`, `vs_file_name`, `id`, `cc_file_name`, `changelog`, `tools`, `subagents`. Fourteen of the 48 persona YAML files declare `subagents` (ledger 2-PM, 7, 8, 9; ledger-support `ledger-claude-coordinator`; standalone `agents-md-curator`, `developer`, `documentation-curator`, `manifest-curator`, `plan-architect-reviewer`, `plan-refiner`, `readme-curator`, `web-gui-specialist`, `workspace-architect`). The ledger Planner (`1-planner`) declares none by documented exception (C15a).
- Library `buildContext` (`dist/index.js` L765–L766): `agent_<slug_underscored>` = `"{name} v{version}"` (the VS Code `agentName`), `agent_slug_<slug_underscored>` = the persona slug (the `subagent_type` for Claude Code and Deep Agents). The ledger plugin rewrites the ledger entries of `agent_<slug>` to the `{number} - {role} v{version}` frontmatter form.
- `scripts/lib/subagent-reference-validation.js` (header L1–L45): the rendered-output check fails a declared sub-agent that is never referenced "as that target's identifier, quoted (`"x"`), in backticks or bold". A roster that printed identifiers in those forms would mask a missing dispatch reference; plain text does not match. Selector patterns only match `` `agentName` `` / `subagent_type` literals.
- `scripts/lib/build-checks.js` + `scripts/build-personas.js` (checks array, L165–L260): every wrapper-side check is a descriptor `{ id, label, severity, run }` run through `runBuildChecks()`; `resolveExitCode()` combines the library status with error-severity counts. A `severity: 'warn'` check never fails the build. The wrapper runs in `--check` for the pre-commit hook (`.githooks/pre-commit`).
- `scripts/tests/ledger-plugin.test.js`: the Vitest precedent for testing a CJS plugin via `createRequire(import.meta.url)` (personas has no test framework; root `vitest.config.ts` includes `scripts/tests/**/*.test.{js,ts}`).

### Established Patterns
- Optional persona-metadata fields are plain YAML keys that the library merges into the template context; computed variables come from plugin `onBuildContext` — `personas/plugins/ledger/index.js`.
- Build-time validations live in `scripts/lib/*.js` as pure functions with fixture-based tests, registered as a descriptor in `scripts/build-personas.js` — `scripts/lib/insight-validation.js`, `scripts/tests/insight-validation.test.js`; knowledge-base insight `e832d2f4-7ace-4126-80c3-7f5be5ff62bd` states the same convention.
- Plugins are CommonJS (`personas/docs/agents/project-manifest/constraints.md` C29–C31); ESM scripts consume CJS via `createRequire` (`scripts/tests/ledger-plugin.test.js`) or plain `import`.
- Per-persona changelog entry plus a `personas/changelog.md` summary line is mandatory for any persona source change (C25); `personas/changelog.md` is summary-only (Changelog Rule 8).

### Structural Observations
- `personas/plugins/ledger/index.js` `loadModelRegistry()` (CJS) and `scripts/lib/persona-model-resolution.js` `loadModelRegistry()` (ESM) and `mcp-server/src/gui/model-registry.ts` are three independent readers of the same registry files; the plugin copy deliberately stays silent on errors while the ESM copy warns. A nickname reader must not add a fourth drifting copy.
- `scripts/lib/name-mapping.js` parses YAML with the regex-based `parseYamlScalars()` while the plugin parses with `js-yaml`; the two paths already coexist.
- Frontmatter `description` is built five different ways (two ledger templates, two standalone templates, one deep-agents template) — a prefix has to be applied in all five.
- `personas/docs/agents/project-manifest/constraints.md` C1 claims an `AUTO-GENERATED` header that the generated files do not carry (stale manifest sentence; for the Manifest Curator).

### Constraints
- `personas/standalone/src/content/persona-curator.md` and `personas/docs/persona-design-guide.md` are published artefacts (constraints C5d, cross-system row "Published artifacts"); no nickname text may be written into persona content files. Both files stay untouched by this plan.
- The `{{> partial}}`-at-column-0 rule (insight `660d8039-…`) applies to any content file that includes a partial; this plan includes none because injection happens in the plugin.
- C3: the build wrapper currently "takes only `--check`, `--dry-run` and `--strict`"; a new wrapper option changes that documented contract.

## Area: Build wrapper, name-mapping, overview, packaging, launcher

### Verified References
- `scripts/build-personas.js` (L33–L60, L100–L145): real builds first delete every `*.md` in all output directories (read from `persona-build.config.js` via `_require(CONFIG)`), run the library CLI through `execFileSync(process.execPath, [CLI, …], { stdio: 'inherit' })` (child inherits `process.env`), then sync `personas/package.json`, write `personas/name-mapping.json` via `generateNameMapping()` / `writeNameMapping()`, and write `docs/references/agents-overview.md` via `writeAgentsOverview()` **before** `runBuildChecks()` (an ordering dependency guarded by a source-order test in `scripts/tests/agents-overview.test.js`).
- `scripts/lib/name-mapping.js` (L1–L330): `generateNameMapping({ personasDir, warn, info })` reads all three suites' YAML with `parseYamlScalars` (`SCALAR_FIELDS` / `STANDALONE_SCALAR_FIELDS`) and the model registry; entry shape `{ number, id, role, version, suite, model, model_slug, cc_model, vscode, claude_code, deep_agents }`; ledger suffix/role derivation via `deriveRole()`.
- `scripts/lib/agents-overview.js` (L40–L280): reads persona **YAML directly** (`loadPersona`, `LEDGER_SCALARS` / `STANDALONE_SCALARS`), never `name-mapping.json` and never the model registry; renders one `###` section per persona plus a suite summary table; `normalize()` blanks only the `> **Generated:**` date. It is therefore default-only by construction. There is no per-persona table, so the owner's "column" has no existing table to extend (see plan, Conflicts).
- `scripts/generate-persona-audit.js` (L1–L60): reads YAML only (`personas/*/src/meta`), writes `personas/docs/audits/status.md`; nicknames play no part in it, so it is default-only by construction and needs no change beyond a regression test.
- `scripts/package-personas.js` (whole file): `--skip-build` is parsed at L12 and used at L189/L202; without it the script runs `node scripts/build-personas.js --strict` in the workspace (a real build of all suites, rewriting the local ignored output and `name-mapping.json`), then zips `personas/standalone/vs-code` and `personas/standalone/claude-code` (`TARGETS`). `.github/workflows/release-personas.yml` runs `node scripts/package-personas.js --version …` after `npm ci` on a clean checkout (no local override file there).
- `--skip-build` mentions (grep, case-insensitive `skip.?build`, excluding `node_modules`, `.git`, `implementation-history`): `scripts/package-personas.js`, `docs/agents/project-manifest/generated-artefacts.md` (L97), `docs/agents/project-manifest/root-tooling.md` (L23), `personas/docs/agents/project-manifest/curation-log.md` (L95, a dated historical entry), and an unrelated Yarn flag in `personas/standalone/src/content/dependency-curator.md`. **`scripts/cli.js`, `docs/references/development.md` and `docs/references/menu-guide.md` do not contain `--skip-build`**: `cmdPackagePersonas` in `scripts/cli.js` (L519–L522) forwards `...args` unchanged, so the flag worked only through that pass-through; the other two files mention `package-personas` without the flag.
- `scripts/lib/launch-agent-core.js` (L58–L90): `discoverAgents()` scans `~/.claude/agents/*.md`, `id` = frontmatter `name`, `label` = frontmatter `role` (basename fallback), `description` = frontmatter `description`; the filter matches label, id and description case-insensitively (L143–L160).
- `scripts/sync-personas.js` (header + L1–L80): runs the full build first, then copies output to the VS Code agents dir and `~/.claude/agents/`; `parseFrontmatter()` (`scripts/lib/frontmatter.js`) reads arbitrary frontmatter fields, so an added `nickname:` line is tolerated.
- `orchestrator/src` contains no reference to `name-mapping`; `load_subagents()` reads persona YAML (`description`) and the generated `deep-agents/{slug}.md` body as `system_prompt` (cross-system row "Orchestrator subagent files"). The orchestrator therefore consumes the rendered body (including a nickname preamble) but never `name-mapping.json`.
- `.gitignore` L22–L35: the nine generated output globs, `/personas/model-registry/local.json`, `/personas/model-registry/assignments.json`, `/personas/name-mapping.json` are ignored; `/build/` is ignored. `git ls-files personas/*/vs-code personas/*/claude-code personas/*/deep-agents personas/name-mapping.json` lists only `.gitkeep` files (verified).

### Established Patterns
- Gitignored per-user file next to a tracked default, resolved at build time into `name-mapping.json` — `personas/model-registry/` + `scripts/lib/persona-model-resolution.js`.
- Tolerant loaders that warn and degrade instead of throwing — `scripts/lib/persona-model-resolution.js` `loadModelRegistry()`, `mcp-server/src/utils/name-mapping.ts` `getAgentNames()`.
- A generated tracked doc is checked by recomputing in memory and comparing after normalising — `scripts/lib/agents-overview.js` `checkAgentsOverview()`.

### Structural Observations
- `scripts/package-personas.js` mixes "build" and "zip"; its build is the full workspace build with side effects on the user's ignored output and `name-mapping.json` (documented in `generated-artefacts.md` L97).
- The existing packaging build also resolves `cc_model` from the packager's local `assignments.json` / `local.json` (plugin `loadModelRegistry`, `persona-build.config.js` CC template `model: {{cc_model}}`), so a ZIP built locally can already carry machine-local model values. Same defect class as the nickname leak. The owner put the fix in scope: `ledgerPlugin` already takes a `registryDir` option (L207–L223, test-only) and `personas/model-registry/default.json` is the only tracked registry file (`git ls-files` verified), so a `defaultsOnly` load of `default.json` reproduces what a clean checkout (the release workflow) builds. The plugin's registry loader is module-level cached at L188 (`_defaultRegistry`), so `defaultsOnly` must bypass that cache.
- Nickname values are rendered into single-quoted YAML scalars (descriptions) and, planned, plain Claude Code frontmatter; letters-only values such as `Yes`, `No`, `Null` are valid 2–16 letter nicknames that a YAML 1.1 reader parses as booleans/null, so the planned frontmatter quotes the value. Verified at research time: every persona id listed in the owner's `nickname-defaults.md` exists in `personas/*/src/meta/*.yaml` (`developer-standalone` is `standalone/src/meta/developer.yaml`; `ledger-1-planner` is `ledger/src/meta/1-planner.yaml`).
- `personas/docs/agents/project-manifest/constraints.md` C3 states the wrapper "takes only `--check`, `--dry-run` and `--strict`".

### Constraints
- `--check` and the pre-commit hook must not fail on a problem in the user's local override file (owner decision 8); `--strict` fails on library warning-severity validation results, so override-file problems must not be reported through plugin `onValidate`.
- `docs/references/agents-overview.md` and `personas/docs/audits/status.md` are tracked; no personal data may reach them.

## Area: MCP server and GUI

### Verified References
- `mcp-server/src/utils/name-mapping.ts` (whole file): `getAgentNames()` is a tolerant, mtime-reloading loader keyed by ledger `role` (non-ledger entries filtered out); `NameMappingEntry` lists the entry fields; unknown extra fields in the JSON are ignored. Not read at server start (lazy, per call) — `docs/agents/project-manifest/live-workspace.md`.
- `mcp-server/gui/api-models.ts` (L1–L130, L235–L300, L490–L640): domain handler file for models/assignments/personas. `handleGetPersonas()` returns the raw `name-mapping.json` array typed `PersonaEntry { id, role, suite, model?, model_slug?, cc_model?, number? }`; `handleRebuildPersonas()` spawns `node scripts/build-personas.js` with a module-level `buildInProgress` guard (409 on concurrent run); `computeStale()` compares `max(mtime(assignments.json), mtime(local.json))` with `mtime(name-mapping.json)` and is private to the assignments handler.
- `mcp-server/src/gui/model-registry.ts` (L1–L80): file-I/O module for the registry — Zod schemas, `getModelRegistryPath()`, `atomicWriteJson` from `../storage/atomic-writer.js`, `ApiError` from `./errors.js`. Precedent for the new override store.
- `mcp-server/gui/server.ts` (L698–L741, L1322): route tables (`buildModelRoutes`) declare `{ method, path, noBody?, handler }`; the `/api/personas` and `/api/personas/rebuild` routes live there.
- `mcp-server/gui/public/api-client.js` (L1081–L1146): `getPersonas`, `getAssignments`, `rebuildPersonas` (`POST /personas/rebuild`).
- `mcp-server/gui/public/views/config.js` (`CONFIG_TABS`) and `views/config-persona-models.js` (729 lines): tab-module contract `{ key, label, render, leave, reset }`, visit-token guarding of async callbacks, `configDirty.<key>`, persona rows labelled `p.number + '. ' + (p.role || p.id)` (L316–L317), suite grouping `PM_SUITE_LABELS` / `PM_SUITE_ORDER`, a `pmDoRebuild()` rebuild action that refreshes `window.SetupNotices`.
- Places that name ledger personas by role string in the GUI: `views/project-detail-helpers.js` (L65 stage tooltip `stage.agent`), `views/project-detail.js` (L643 `wp.assigned_to` cell, L668 comment `c.agent`, `_patchWpRow` live patching L482–L488), `views/work-package.js` (L151 "Assigned to"), `views/run-log.js` (L161, L189 `entry.agent_role`).
- `mcp-server/src/schema/workflow-manifest-schema.ts` (L94): the server reads `shared/workflow-manifest.json` through `_require('../../../shared/workflow-manifest.json')` — precedent for a shared JSON consumed by both the personas module and the server.
- GUI manifest (`mcp-server/gui/docs/agents/project-manifest/`): `api-surface.md` §1.6 Personas, tab-module rules in `constraints.md` (CONFIG_TABS section, L530–L550), `file-tree.md`, `ui-components.md`. Root manifest `docs/agents/project-manifest/cross-system-dependencies.md` rows "Agent name mapping", "Agents overview document", "Published artifacts (external consumers)", "Model Registry".
- `mcp-server/tests/gui/` precedent suites: `api-models.test.ts`, `config-tabs.test.ts`, `config-helpers.test.ts`, `api-client.test.ts`, `tasks-parity.test.ts` (client/server parity over one fixture).

### Established Patterns
- One handler file per API domain, registered in `gui/server.ts`; errors via `ApiError` (`VALIDATION_ERROR` 400, `NOT_FOUND` 404, `CONFLICT` 409).
- Browser code is ES5 IIFE/global-function style with no bundler, so a rules file shared with the server is delivered through the API, not imported.
- Staleness flag = user file mtime newer than `name-mapping.json` mtime, with a "Rebuild personas" prompt — `handleGetAssignments()`.

### Structural Observations
- `computeStale()` in `mcp-server/gui/api-models.ts` is a private function hard-wired to the two registry files; a second consumer (nickname file) needs the same comparison.
- Persona names in the ledger views are plain strings concatenated into HTML in at least five places; there is no shared "agent label" helper.

### Constraints
- GUI is not type-checked by `tsc`; verification requires running it from a DEV workspace on port 3460 (`development-commands.md` → Verification by Change Type; GUI Port Convention).
- This workspace is the live-server workspace (`docs/agents/project-manifest/live-workspace.md`): `mcp-server/src/` changes replace `dist/`, and `scripts/sync-personas.js` overwrites the live agent files; large multi-module changes belong in a DEV workspace (`constraints.md` → Live Workspace).

## Strategic Context

- Repository vision (short term: low-friction onboarding and daily use; long term: "Personas First", orchestrator reliability): a recognisable nickname layer supports daily-use familiarity and touches personas, build and GUI only additively.
- Knowledge base: `e832d2f4-7ace-4126-80c3-7f5be5ff62bd` (extract build-time validations into `scripts/lib/` with fixture tests) shapes the validation work package; `53454e24-4329-4946-ab9f-3b94cd682f17` (regenerate `.context/` with `node scripts/cli.js ctx-generate` after any manifest edit) shapes the documentation work package. No stored insight is overtaken by this plan.
