
# Plan

## Plan Audit Cycles
- Audits: none — Plan Auditor v1.15.0
- Architectural Reviews: none — Plan Architect Reviewer v2.7.0

## Prior Project Context
The repository vision asks for low-friction daily use and a "Personas First" long-term direction; recognisable agent names serve the first without touching persona behaviour. Two stored insights shape the plan: `e832d2f4-7ace-4126-80c3-7f5be5ff62bd` (build-time validations are pure modules under `scripts/lib/` with fixture tests, registered as a descriptor in `scripts/build-personas.js`) and `53454e24-4329-4946-ab9f-3b94cd682f17` (regenerate `.context/` with `node scripts/cli.js ctx-generate` after any manifest edit). The model registry (`personas/model-registry/`, `scripts/lib/persona-model-resolution.js`, `mcp-server/src/gui/model-registry.ts`) is the precedent for a tracked default plus a gitignored per-user layer resolved at build time into `personas/name-mapping.json`.

## Summary
Persona nicknames give agents an optional, human-friendly name (for example a persona nicknamed "Quillon", an invented illustrative name that is not a shipped default) so the owner can say "ask Quillon to audit the manifests". A nickname is purely additive display metadata: it never replaces an `id`, `role`, slug, filename, ledger value or routing key. Tracked defaults live in an optional `nickname:` key of persona YAML (all three suites); one gitignored local override file lets each user change or clear a default. The persona build resolves the effective nickname into `personas/name-mapping.json`, prefixes every generated agent `description` with it, adds one self-describing line to each nicknamed persona and a small roster of nicknamed sub-agents to personas that declare `subagents` — all injected by a new build plugin, never written into persona content files. The GUI shows the nickname as the primary label, with the real role in a tooltip, and edits the override file. Tracked generated documents and the release ZIPs always use defaults only (default nicknames, and the shipped model registry instead of the packager's local model files); to make that true, `package-personas` stops running the workspace build and builds into an isolated directory, and its `--skip-build` option is removed. Nicknames are Unicode letters (accented letters allowed), NFC-normalised. The shipped default names are written only in the owner's `nickname-defaults.md` in this folder; this plan never restates them. Every nickname appearing in this plan (such as "Quillon") is an invented illustration or test fixture, not a shipped default.

## Architectural Context
- **Persona sources** — `personas/{ledger,standalone,ledger-support}/src/meta/*.yaml` carry identity and rendering metadata; `src/content/*.md` carry persona bodies; `personas/shared/partials/` holds shared fragments. `personas/standalone/src/content/persona-curator.md` and `personas/docs/persona-design-guide.md` are published artefacts consumed by unrelated downstream projects (`personas/docs/agents/project-manifest/constraints.md` C5d), so nickname text cannot live in content files.
- **Build** — `scripts/build-personas.js` is a wrapper around `@mistralys/persona-builder` (`personas/node_modules/…/dist/index.js`). Per persona the library renders frontmatter and body, then calls plugin `onPostRender(output, persona, target)` with the complete file. `personas/persona-build.config.js` defines the three standalone/DA frontmatter templates and the plugin list; `personas/plugins/ledger/` is the existing plugin (`onBuildContext`, `onPostRender`, ledger frontmatter templates). The wrapper then writes `personas/name-mapping.json` (`scripts/lib/name-mapping.js`) and `docs/references/agents-overview.md` (`scripts/lib/agents-overview.js`) and runs checks through `scripts/lib/build-checks.js`.
- **Generated output is untracked** — verified with `git ls-files`: only `.gitkeep` files are tracked under any suite's `vs-code/`, `claude-code/`, `deep-agents/`, and `.gitignore` L22–L35 ignore the nine globs plus `/personas/name-mapping.json`. Per-user nicknames in persona output therefore never reach a commit.
- **Consumers of the effective name** — `scripts/sync-personas.js` (builds, then deploys rendered files), `scripts/launch-agent.js` / `scripts/lib/launch-agent-core.js` (picker label = frontmatter `role`), `mcp-server/gui` (`GET /api/personas` returns `name-mapping.json` verbatim; `mcp-server/src/utils/name-mapping.ts` `getAgentNames()` is a tolerant lazy loader keyed by ledger role), the orchestrator (reads persona YAML and the generated `deep-agents/{slug}.md` body; does not read `name-mapping.json`).
- **Tracked generated docs** — `docs/references/agents-overview.md` and `personas/docs/audits/status.md` are derived from persona YAML only (never from `name-mapping.json` or the model registry), so they are default-only by construction; the plan keeps it that way and pins it with tests.

## Approach / Architecture

**1. Data model.**
- *Default*: optional `nickname:` scalar in persona YAML (all suites).
- *Override*: one gitignored file `personas/persona-nicknames.local.json` (new), shape `{ "nicknames": { "<persona id>": "Name" | null } }`. Key = persona `id` (the stable key `assignments.json` already uses). A string replaces the default; `null` or `""` clears it; an absent key keeps the default. Missing or malformed file is treated as empty with a warning.
- *Rules*: new `shared/persona-nickname-rules.json` — `{ "pattern": "^\\p{L}+$", "pattern_flags": "u", "normalization": "NFC", "compare_form": "NFKC-lowercase", "min_length": 2, "max_length": 16, "length_unit": "characters", "reserved": ["claude", "explore", "plan"] }`. Read by the build resolver and by the server (same sharing precedent as `shared/workflow-manifest.json`, read via `_require` in `mcp-server/src/schema/workflow-manifest-schema.ts`); delivered to the browser through the API.
- *Character rule (owner decision, Q2)*: Unicode letters only. A candidate is processed in a fixed order, identical in the resolver and the server: (1) must be a string; (2) `normalize('NFC')` — the NFC form is what is stored, validated and rendered, so a decomposed `e` + U+0301 and a precomposed `é` are the same nickname; (3) the NFC form must match `new RegExp(pattern, pattern_flags)` (both Node's CommonJS resolver and the TypeScript server compile the same source string with the `u` flag, so `\p{L}` means the same thing in both; the browser client compiles it in a try/catch and treats the server as authoritative); (4) length is counted in Unicode code points, `[...value].length`, within 2–16. Because the pattern admits only `\p{L}`, the length in code points equals the length in characters: combining marks (`\p{M}`), digits, punctuation, whitespace and format/control characters (zero-width joiners, bidi overrides) are all rejected, which is the property that matters for a value rendered into system prompts and single-quoted YAML scalars. A letter that exists only as base-plus-combining-mark (no precomposed form) is therefore rejected; that is accepted as the price of the minimal rule.
- *Comparison form*: every uniqueness and collision check (against other nicknames, persona `id`, `role`, `slug`, `name`, file stems and reserved words) compares `value.normalize('NFKC').toLowerCase()` of both sides. NFKC folds compatibility variants (fullwidth `Ｑｕｉｌｌｏｎ` equals `Quillon` (illustrative names)), `toLowerCase()` (locale-independent, not `toLocaleLowerCase()`) folds case. Neither side is accent-folded: `Quillon` and `Quíllon` are different nicknames.
- *Stance on mixed scripts and homoglyphs*: not rejected. A Cyrillic `а` inside an otherwise Latin name is a valid letter and is not detected as a look-alike. Reasons: the value is display text chosen by the owner or by a user editing their own gitignored file (the same trust level as persona YAML); letters-only plus NFC already remove the invisible and structural characters that make prompt injection possible; and a script-mixing rule needs a per-script table that the JSON rules file could not express identically for both runtimes. The stance is recorded in the rules file's `description` and in the constraints manifest, so a future tightening is a deliberate change. A default shipped in YAML that mixes scripts would be caught in review of the tracked file.
- *Non-string YAML values*: a `nickname:` that YAML parses as a boolean, number or null (`nickname: Null`) is a violation, not a nickname; the resolver reports it with a hint to quote the value. Rendered Claude Code frontmatter always quotes the value (`nickname: '{{nickname}}'`), because plain `Yes`, `No`, `On`, `Off`, `True` and `Null` are all valid 2–16 letter nicknames that a YAML 1.1 reader would otherwise turn into booleans.

**2. Resolver (new, CommonJS) — `personas/plugins/nicknames/resolver.js`.** One pure module that reads every persona's identity (`id`, `role`, `slug`, `name`, file stems, `suite`, default nickname) from the YAML of all three suites with `js-yaml`, reads the override file tolerantly, and returns, per persona, `{ default, effective, source: 'default' | 'override' | 'cleared' | 'none', rejectedOverride? }` plus `errors` (violations in shipped YAML) and `warnings` (problems in the override file). Rules applied to every source (the processing order and comparison form defined under Rules): string type, NFC normalisation, pattern, length in characters, reserved words, no collision (compared in the NFKC-lowercase form) with any persona `id`, `role`, `slug`, `name`, `cc`/`da`/`vs` file stem, and unique in that form across the effective list. `effective` and `default` are returned in NFC form.
- *Defaults* colliding is an **error** (build fails).
- *Overrides* are validated individually; an invalid, unknown-id or colliding override is reported as a **warning** and that entry falls back to its default. Collisions among overrides are resolved by iterating: compute the candidate set, find duplicate groups, revert the non-default entries of each group to their defaults, repeat until stable (each pass reverts at least one entry, so it terminates). Checking against the final effective list, not the defaults, lets a user swap two defaults.
- `defaultsOnly: true` ignores the override file entirely.

**3. Injection by a build plugin — `personas/plugins/nicknames/index.js` (new, CommonJS), registered after `ledgerPlugin` in `personas/persona-build.config.js`.**
- `onPartials` captures two new shared partials (the wording lives in Markdown, editable by the Persona Curator, not in JS): `personas/shared/partials/persona-nickname-line.md` and `personas/shared/partials/persona-nickname-roster.md`.
- `onBuildContext(context, persona, suite, target)` sets `nickname` (effective, `''` when none), `nickname_prefix` (for example `"Quillon — "`, an illustrative value, or `''`), and for a persona declaring `subagents` the roster lines for its declared subagents that have an effective nickname. Each roster entry maps `nickname → agent identifier` using the identifiers the dispatch mechanism already uses per target: `agent_<slug>` on VS Code, `agent_slug_<slug>` on Claude Code and Deep Agents (so the ledger plugin's display-name rewrite is picked up; registration order matters). The result is stashed per `persona.id:target`.
- Frontmatter: the five description templates (`FRONTMATTER_LEDGER_VSCODE`, `FRONTMATTER_LEDGER_CC`, `FRONTMATTER_STANDALONE_VSCODE`, `FRONTMATTER_STANDALONE_CC`, `FRONTMATTER_DA`) become `description: '{{nickname_prefix}}…'`; the two Claude Code templates also gain `{{#if nickname}}nickname: {{nickname}}{{/if}}` so the launcher can read it.
- `onPostRender(output, persona, target)` renders the two partials with the library's `resolveVariables`/`resolveConditionals` and inserts the block directly after the first `# Title` line (fallback: directly after the frontmatter). Nothing is inserted for a persona with neither a nickname nor roster entries, so such personas render byte-identically to today.
- The plugin owns no `frontmatterTemplates` (that would override the config-level ones) and emits no `onValidate` results (override problems must not turn into `--strict` failures).

**4. Build wrapper and generated documents.**
- `scripts/lib/nickname-validation.js` (new, ESM, pure) wraps the resolver for the wrapper: `validateNicknameDefaults()` → error findings; `reportNicknameOverrideProblems()` → warning findings. Registered in `scripts/build-personas.js` as two descriptors (`nickname-defaults`, severity `error`; `nickname-overrides`, severity `warn`), so a bad local file can never fail `--check` or the pre-commit hook.
- `scripts/lib/name-mapping.js` adds `nickname` (effective or `null`), `default_nickname`, `nickname_source` and, when an override was ignored, `nickname_override_rejected` (reason). All existing fields and `agent_name`s are unchanged.
- `scripts/lib/agents-overview.js` reads the default via `parseYamlScalars` and renders a `- **Nickname:** …` bullet per persona plus a "Nickname Directory" table (nickname, persona, suite), omitted when no persona has a default. No override reaches it.

**5. Release path — isolated, defaults-only builds.** `scripts/build-personas.js` gains `--release-out <dir>`. The option sets two environment variables read by `persona-build.config.js`: `AI_INSIGHTS_PERSONA_OUT_ROOT` (output root for all suites and targets) and `AI_INSIGHTS_DEFAULTS_ONLY=1`, which the config turns into a `defaultsOnly` option for both the nickname plugin (ignore the override file) and `ledgerPlugin` (load the model registry from the tracked `personas/model-registry/default.json` only: `local.json` and `assignments.json` are not read, so every `cc_model` / `model` value is the shipped default, exactly what a clean checkout such as the release workflow produces). The option also skips the post-build writes (`personas/package.json` version sync, `name-mapping.json`, `agents-overview.md`) and still runs every check. `scripts/package-personas.js` creates a temporary directory outside the repository, builds into it with `--strict --release-out`, zips from it, and removes it in a `finally`. `--skip-build` is removed; passing it is rejected with a message saying so.

**6. Server and GUI.**
- `mcp-server/src/gui/persona-nicknames.ts` (new): Zod schema (built from the shared rules), `getPersonaNicknamesPath()`, tolerant `readOverrides()`, `writeOverrides()` via `atomicWriteJson` (pattern: `src/gui/model-registry.ts`).
- `mcp-server/gui/api-persona-nicknames.ts` (new handler file; routes registered in `gui/server.ts`): `GET /api/persona-nicknames` returns `{ rules, overrides, personas[], stale, file_problem? }` (personas from `name-mapping.json`: `id`, `role`, `suite`, `number`, `default_nickname`, `nickname`, `nickname_source`, `nickname_override_rejected`); `PUT /api/persona-nicknames` validates (batch-mode errors, like `PUT /api/model-assignments`) and writes. Saving does not rebuild; the client chains the existing `POST /api/personas/rebuild`.
- `mcp-server/gui/public/views/config-persona-nicknames.js` (new Config tab, prefix `pn*`, registered in `CONFIG_TABS`): persona list grouped by suite (reusing `PM_SUITE_LABELS`/`PM_SUITE_ORDER` from `config-persona-models.js`), per-persona edit, "Clear nickname" (stores `null`), "Reset to default" (removes the key), default shown beside the field, ignored-override warning, and "Save & rebuild".
- `mcp-server/gui/public/js/persona-labels.js` (new): `PersonaLabels.load()` / `.label(name)` / `.html(name)` turn a ledger role string into the nickname with the role in a tooltip; applied at the persona-naming sites (Persona Models tab, project-detail stage tooltips / assigned-to / comment agent cells, work-package "Assigned to", run-log role). Stored data and API payloads keep real names.

**7. Sequencing.** Baseline capture → rules/resolver/validation → plugin and templates → wrapper wiring, name-mapping, overview, release mode → packaging → launcher → persona defaults (needs the owner's list) → server → GUI → documentation → closing verification. Persona metadata and build precede every GUI package.

## Rationale
- A **plugin** is the smallest change that injects body text without touching content files: the library already hands `onPostRender` the whole file and exports its template engine, so no library change is needed. Wording sits in two shared partials, so persona-text review (Persona Curator, Philosophy and Prose passes) edits Markdown, not JavaScript.
- A **single CommonJS resolver** is consumed by the plugin (child process of the library CLI), by `scripts/lib/` ESM code (via `createRequire`) and by tests, avoiding a fourth drifting copy of the registry-reader pattern (see Structural Improvements). The TypeScript server cannot import it, so it re-implements only the format/duplicate rules from the same `shared/persona-nickname-rules.json`, pinned by a parity test; the build stays the authority on collisions.
- A **separate local file** keeps the model registry's semantics clean ("models") while following its convention (tracked default in YAML, gitignored local file, explicit `.gitignore` line).
- The **isolated release build** removes the packaging side effect at its cause: the ZIP no longer shares output directories or `name-mapping.json` with the user's workspace, so no rebuild is needed afterwards and nothing depends on the user's local state. It is also why `--skip-build` can go: the build is the only way to produce the release input.
- **Unicode letters, not an ASCII list or a script allowlist.** The owner wants accented names. `\p{L}` plus NFC is the smallest rule that allows them while still excluding everything structural; both runtimes compile the same regex source with the `u` flag, so the rules file remains the single definition. NFKC-lowercase comparison is cheap and closes the compatibility-form look-alike (fullwidth letters); true cross-script homoglyphs are an accepted, documented gap (see the stance under Approach).
- `shared/persona-nickname-rules.json` has two consumers today (resolver, server) and a third coming in the GUI (client-side hints delivered via the API). The roster/preamble/override-reason fields are justified by named consumers: the harness agents list, the main agent resolving a typed nickname, and the GUI warning on an ignored override.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Where preamble text is injected | New build plugin using `onPostRender` + two shared partials | (a) Add `{{> nickname}}` to every content file; (b) change `@mistralys/persona-builder` to support a body preamble template; (c) hard-code strings in JS | (a) edits published `persona-curator.md` and 45 files; (b) forks an external library for one consumer; (c) hides persona wording from the Persona Curator. The plugin needs no library change and keeps wording in Markdown. |
| Where the override file lives | `personas/persona-nicknames.local.json` | Inside `personas/model-registry/` | The registry directory and its GUI "Load Defaults"/staleness code are about models; mixing in nicknames couples two stores. The `.local.json` suffix mirrors `local.json`. |
| Override key | Persona `id` | Role, slug, display name | `id` is the stable routing key `assignments.json` already uses; roles and names change. |
| Effective source for GUI/server | `name-mapping.json` gains nickname fields | GUI reads YAML and override file itself | One effective source, as the owner decided; the GUI already reads this file and the staleness rule exists. |
| Packaging side effect | Isolated defaults-only build (`--release-out`) | (a) defaults-only mode that still writes the workspace output and skips only `name-mapping.json`; (b) `package-personas` ends with a normal rebuild | (a) still overwrites the user's local persona output with default-named files until the next build; (b) leaves the workspace consistent but touches it twice and still lets a stale override leak if the first build were interrupted. The isolated build touches nothing local. Fallback if directory redirection proves infeasible: (b). |
| Nickname character set | `\p{L}` + NFC, length in characters, NFKC-lowercase comparison | (a) ASCII letters only (the earlier draft); (b) letters plus combining marks `[\p{L}\p{M}]`; (c) per-script allowlist or mixed-script rejection | (a) contradicts the owner decision; (b) admits zero-width-adjacent and stacked-mark abuse and makes length ambiguous; (c) needs a script table the shared JSON cannot express identically for two runtimes. The chosen rule is one regex source and three `String` calls on each side. |
| Release-build model source | `defaultsOnly` registry load (`default.json` only) in `ledgerPlugin`, driven by the same release switch as nicknames | (a) Point `registryDir` at a temporary copy of `default.json`; (b) leave local model files in effect | (a) works but copies files at build time and bypasses the existing option's test-only contract; (b) keeps machine-local models in the ZIP (owner decision: fix it). One `defaultsOnly` flag reads as the same concept in both plugins. |
| Override-problem reporting | Wrapper-side `warn` descriptor | Plugin `onValidate` warnings | `--strict` turns library warnings into failures; a personal file must never fail a build. |
| Roster scope | Only personas declaring `subagents`, limited to declared sub-agents with a nickname | Global roster in every persona | Owner decision; a global roster costs tokens in every prompt and goes stale. |
| Roster identifier format | Plain `nickname: identifier` lines | Backticks/bold/quotes | `scripts/lib/subagent-reference-validation.js` counts a declared sub-agent as referenced when it appears quoted, in backticks or bold; a roster in those forms would mask a missing dispatch reference. |
| Server-side validation | Re-implement format/duplicate rules in TS from the shared rules file; build is authoritative | Spawn the CJS resolver from the server; import it across modules | The server must not spawn builds for a form validation or import across module boundaries; a parity test pins the rules. |
| GUI placement | New Config tab `Persona Nicknames` | Extend the Persona Models tab | Separate stores need separate dirty tracking and save flows; the tab-module contract is built for this. |

## Pattern Alignment
- Follows the model-registry convention (tracked default, gitignored local file, build-time resolution into `name-mapping.json`; `scripts/lib/persona-model-resolution.js`, `personas/model-registry/README.md`).
- Follows the plugin pattern of `personas/plugins/ledger/index.js` (`onBuildContext` for computed variables, per-`persona:target` cache for `onPostRender`) and the CJS-plugin / `createRequire`-test convention (constraints C29–C31, `scripts/tests/ledger-plugin.test.js`).
- Follows the build-check pattern (`scripts/lib/insight-validation.js` + descriptor in `scripts/build-personas.js`; insight `e832d2f4-…`).
- Follows the GUI domain-handler pattern (`mcp-server/gui/api-models.ts`, `src/gui/model-registry.ts`) and the Config-tab contract (`views/config-persona-models.js`, `CONFIG_TABS`).
- **Departure 1:** a new top-level option on the build wrapper (`--release-out`), where constraint C3 states the wrapper takes only `--check`, `--dry-run`, `--strict`. Justified: the release build needs an isolated output root and defaults-only resolution, which cannot be expressed through the config alone. C3 is updated in the same change.
- **Departure 2:** a test-only environment seam (`AI_INSIGHTS_NICKNAME_OVERRIDES_FILE`) to point the resolver at a temporary override file. The owner asked for no path configuration; the seam exists only so tests never touch a developer's real file (insight `d6f8fa4d-…`) and is documented in `scripts/tests/README.md`, not in user docs.
- **Departure 3:** `onPostRender` text insertion, where existing plugin use of that hook only caches output. Bounded: one insertion point, covered by tests.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `scripts/package-personas.js` | Build and zip are coupled; the build rewrites the user's ignored output and `name-mapping.json` | Promoted to WP-05 | The nickname feature makes the coupling a correctness problem (personal names in the ZIP). |
| `mcp-server/gui/api-models.ts` `computeStale()` | Private, hard-wired to two registry files; a nickname file needs the same comparison | Promoted to WP-08 | Extract an exported helper (`isStaleAgainstNameMapping(paths)`) and rewire `computeStale()` to it. |
| GUI persona-name strings in `views/project-detail.js`, `project-detail-helpers.js`, `work-package.js`, `run-log.js` | Names are concatenated into HTML at five sites with no shared helper | Promoted to WP-09 | The plan edits those exact lines; one `PersonaLabels` helper replaces the repeated pattern. |
| `scripts/lib/name-mapping.js` regex YAML reading vs plugin `js-yaml` | Two YAML readers coexist | Rejected | The resolver uses `js-yaml`; `name-mapping.js` only consumes the resolver's result for nickname fields, so existing parsing is not touched and has no new risk. |
| The three model-registry readers (`plugins/ledger/index.js`, `persona-model-resolution.js`, `model-registry.ts`) | Drifting copies | Rejected | Unrelated to nicknames; the plan avoids adding a fourth instead of unifying the three. |
| `personas/plugins/ledger/index.js` `loadModelRegistry()` and `personas/persona-build.config.js` | The packaging build resolves `cc_model` / `model` from the packager's local `assignments.json` / `local.json`; a locally built ZIP can carry machine-local model values (same defect class as the nickname leak) | Promoted to WP-05 (owner decision, Q4) | The isolated release build gives the fix a natural home: a `defaultsOnly` option makes `loadModelRegistry` read `default.json` only. It changes what locally built ZIPs contain (CI ZIPs already match, as a clean checkout has no local files), so WP-10 states it in the changelog. |
| Root `AGENTS.md` "Generated Artefacts" intro lists persona build output among tracked files; `personas/docs/agents/project-manifest/constraints.md` C1 claims an `AUTO-GENERATED` header that generated files do not carry | Stale-looking sentences | Rejected here; flagged | Per the owner, left for the AGENTS.md Curator and Manifest Curator (Human Actions row 3). |

## Detailed Steps

Each package is labelled with its owner area: **[personas]** persona sources (Persona Curator persona, including Philosophy and Prose passes where persona text is touched), **[build]** build scripts and plugin, **[server/GUI]** `mcp-server/`, **[docs]** documentation and manifests.

### WP-01 — Capture the baseline oracle [build] (no dependencies)
1. Run `node scripts/build-personas.js`, then copy every `*.md` under `personas/{ledger,standalone,ledger-support}/{vs-code,claude-code,deep-agents}/` (preserving the relative paths), `personas/name-mapping.json`, `docs/references/agents-overview.md` and `personas/docs/audits/status.md` into `build/nickname-baseline/`. `/build/` is gitignored (`.gitignore`) and no persona script cleans it, so the snapshot survives the run.
2. Record the capture date and the personas version in `build/nickname-baseline/CAPTURED.txt`.

Verification: `build/nickname-baseline/` contains every generated persona file per suite and target plus the three single files; `git status` shows no tracked change. Every later package that diffs against the baseline depends on WP-01.

### WP-02 — Shared rules, resolver and validation [build] (depends on WP-01)
1. Create `shared/persona-nickname-rules.json` (content and processing order under Approach, including the `description` field recording the mixed-script stance).
2. Create `personas/plugins/nicknames/resolver.js` (CommonJS; exports `loadNicknameRules`, `readPersonaIdentities`, `validateNicknameValue`, `nicknameCompareKey`, `readNicknameOverrides`, `resolveNicknames`). `validateNicknameValue` returns the NFC form on success; `nicknameCompareKey` is `normalize('NFKC').toLowerCase()`; the rules regex is compiled once from `pattern` + `pattern_flags`; a non-string YAML `nickname` is reported as a violation with a quoting hint. Honour `defaultsOnly` and the test seam `AI_INSIGHTS_NICKNAME_OVERRIDES_FILE`.
3. Create `scripts/lib/nickname-validation.js` (ESM): `validateNicknameDefaults(personasDir)` and `reportNicknameOverrideProblems(personasDir)`, each returning an array of finding strings in the shape `runBuildChecks()` expects.
4. Add `/personas/persona-nicknames.local.json` to `.gitignore` next to the model-registry lines.
5. Create `scripts/tests/nickname-resolver.test.js` and `scripts/tests/nickname-validation.test.js` (fixtures under a temporary directory).

Acceptance: AC-01, AC-02, AC-03, AC-13. Verification: `npm test` at the workspace root; `git check-ignore personas/persona-nicknames.local.json` succeeds.

### WP-03 — Plugin, templates and partials [build + personas wording] (depends on WP-02)
1. Create `personas/plugins/nicknames/index.js` (`nicknamePlugin({ personasDir, overridesPath, defaultsOnly })`) with `onPartials`, `onBuildContext`, `onPostRender` as described.
2. Create `personas/shared/partials/persona-nickname-line.md` and `persona-nickname-roster.md` (descriptive wording; the line states the nickname, it does not instruct). Persona Curator reviews the wording against the design guide's mood rule and runs its Philosophy/Prose passes on the two partials; the philosophy-tone check scans `personas/shared/partials/` (`scripts/lib/philosophy-tone.js`).
3. Edit `personas/persona-build.config.js`: register the plugin after `ledgerPlugin`; apply `{{nickname_prefix}}` to `FRONTMATTER_STANDALONE_VSCODE`, `FRONTMATTER_STANDALONE_CC`, `FRONTMATTER_DA`; add the `nickname:` line to `FRONTMATTER_STANDALONE_CC`; read `AI_INSIGHTS_PERSONA_OUT_ROOT` for every output directory (default behaviour unchanged) and `AI_INSIGHTS_DEFAULTS_ONLY=1` for `defaultsOnly`, passed to both `nicknamePlugin` and `ledgerPlugin` (the `ledgerPlugin` side is implemented in WP-05); quote the `nickname:` value in `FRONTMATTER_STANDALONE_CC` (`nickname: '{{nickname}}'`).
4. Edit `personas/plugins/ledger/frontmatter-templates.js`: same prefix on `FRONTMATTER_LEDGER_VSCODE` (`'{{nickname_prefix}}Step …'`) and `FRONTMATTER_LEDGER_CC`, plus the quoted `nickname: '{{nickname}}'` line in the CC template.
5. Create `scripts/tests/nickname-plugin.test.js`: injection point, prefix on all five templates, roster limited to declared sub-agents with a nickname, identifiers per target, byte-identical output for personas without nicknames, and that a roster does not satisfy `validateSubagentReferences()`'s "referenced" test (add a case to `scripts/tests/subagent-reference-validation.test.js`).

Acceptance: AC-04, AC-05, AC-11, AC-14. Verification: with a temporary defaults fixture, render a standalone persona, a ledger persona and a persona declaring `subagents` for all three targets; with no defaults, `diff -r` of the rebuilt persona output against `build/nickname-baseline/` is empty; `npm test`.

### WP-04 — Wrapper wiring, name-mapping, overview, release mode [build] (depends on WP-03)
1. `scripts/build-personas.js`: register the `nickname-defaults` (error) and `nickname-overrides` (warn) descriptors; add `--release-out <dir>` (sets `AI_INSIGHTS_PERSONA_OUT_ROOT` and `AI_INSIGHTS_DEFAULTS_ONLY=1` for the library child and the in-process config load; skips the `personas/package.json` sync, `name-mapping.json` and overview writes; rejects `--check` together with `--release-out` and a missing or non-empty-conflicting directory argument with a clear message).
2. `scripts/lib/name-mapping.js`: add `nickname`, `default_nickname`, `nickname_source`, `nickname_override_rejected` from `resolveNicknames()`.
3. `scripts/lib/agents-overview.js` and `scripts/templates/agents-overview-header.md` (only if a heading or legend is needed): nickname bullet and Nickname Directory table, default-only.
4. Extend `scripts/tests/name-mapping.test.js`, `scripts/tests/agents-overview.test.js`, `scripts/tests/generate-agents-overview.test.js`, `scripts/tests/build-checks.test.js`; add `scripts/tests/build-personas-release-out.test.js` (spawns the wrapper with `--release-out <tmp>` and a temp override file; asserts defaults-only output in `<tmp>` and that the workspace `name-mapping.json`, overview and output directories are untouched) and a status-document case (override never reaches `personas/docs/audits/status.md`).

Acceptance: AC-02, AC-03, AC-06, AC-07, AC-11. Verification: `node scripts/build-personas.js`, then `--check`, with a deliberately broken local override file (exit 0 plus warnings), then with a deliberately broken shipped default in a fixture (exit 1); `node scripts/build-personas.js --release-out <tmp>` leaves `personas/name-mapping.json`'s mtime and hash unchanged; `npm test`.

### WP-05 — Packaging [build] (depends on WP-04)
1. `scripts/package-personas.js`: remove `SKIP_BUILD`; reject unknown flags and say `--skip-build` was removed; build into `fs.mkdtempSync(path.join(os.tmpdir(), 'ai-insights-release-'))` with `node scripts/build-personas.js --strict --release-out <tmp>`; zip `<tmp>/standalone/vs-code` and `<tmp>/standalone/claude-code`; clean up in `finally`.
2. Models from shipped defaults only (owner decision, Q4): add a `defaultsOnly` option to `personas/plugins/ledger/index.js` (`loadModelRegistry(registryDir, { defaultsOnly })` reads `default.json` and skips `local.json` and `assignments.json`; `ledgerPlugin({ defaultsOnly })` uses it instead of the module-level `_defaultRegistry`), and have `personas/persona-build.config.js` pass it when `AI_INSIGHTS_DEFAULTS_ONLY=1`. Extend `scripts/tests/ledger-plugin.test.js` (`defaultsOnly` ignores a `local.json` and an `assignments.json` placed in a temporary `registryDir`; default behaviour unchanged) and the release-out test (with a local `assignments.json` present in a fixture registry, the release output's `model`/`cc_model` equal the default-registry result).
3. Confirm `.github/workflows/release-personas.yml` needs no edit (it passes only `--version`; a clean checkout has no override file). Record that conclusion in the work package notes.
4. Add `scripts/tests/package-personas.test.js` for the pure parts that can be exercised without a full build (argument handling, `--skip-build` rejection) and extend the release-out test of WP-04 to unzip-equivalent content checks (collected file list and default nicknames).

This is a CLI change (`--skip-build` removed, a breaking-XS change) and a content change (locally built ZIPs now carry shipped-default models and nicknames); both are announced in WP-10.

Acceptance: AC-07, AC-15. Verification: `node scripts/package-personas.js` writes both ZIPs while an override file naming a different nickname and a local `assignments.json` / `local.json` exist, and the ZIP persona files carry the default nickname and the model values a clean checkout produces (compare the `model:` / `cc_model` lines with those of a second run made after temporarily moving the local model files aside in a throwaway copy of the workspace; no file in the real workspace is moved or deleted); before/after hashes of `personas/**/vs-code/*.md` and `personas/name-mapping.json` are identical around the run; `node scripts/package-personas.js --skip-build` exits non-zero with the removal message; `npm test`.

### WP-06 — Launcher label [build] (depends on WP-03)
1. `scripts/lib/launch-agent-core.js` `discoverAgents()`: label = `Nickname (Role)` when frontmatter `nickname` is present, otherwise unchanged; id stays `name`; the existing filter already matches the nickname through `description`.
2. Extend `scripts/tests/launch-agent.test.js` and `scripts/tests/frontmatter.test.js`.
3. `scripts/sync-personas.js`: no code change expected (it builds first and tolerates extra frontmatter fields via `parseFrontmatter`); verify with `--dry-run` and add a regression case to the existing sync tests if one exists, otherwise record the verification.

Acceptance: AC-08, AC-11. Verification: `npm test`; `node scripts/sync-personas.js --dry-run`.

### WP-07 — Default nicknames in persona YAML [personas] (depends on WP-04, WP-06)
1. Consume `docs/agents/plans/2026-12-11-persona-nicknames/nickname-defaults.md` directly, as the only source of default nicknames (do not invent, alter, copy or restate names anywhere else). Its table maps each persona id to a nickname; each id is the `id:` value inside the YAML file named below, and the set of rows is whatever the file holds when WP-07 runs. Each persona's nickname comes from `nickname-defaults.md`:

   | Persona id | YAML file |
   |---|---|
   | `standalone-changelog-curator` | `personas/standalone/src/meta/changelog-curator.yaml` |
   | `developer-standalone` | `personas/standalone/src/meta/developer.yaml` |
   | `standalone-git-committer` | `personas/standalone/src/meta/git-committer.yaml` |
   | `standalone-readme-curator` | `personas/standalone/src/meta/readme-curator.yaml` |
   | `standalone-persona-curator` | `personas/standalone/src/meta/persona-curator.yaml` |
   | `ledger-1-planner` | `personas/ledger/src/meta/1-planner.yaml` |
   | `standalone-plan-refiner` | `personas/standalone/src/meta/plan-refiner.yaml` |
   | `standalone-web-gui-specialist` | `personas/standalone/src/meta/web-gui-specialist.yaml` |
   | `standalone-manifest-curator` | `personas/standalone/src/meta/manifest-curator.yaml` |
   | `standalone-researcher` | `personas/standalone/src/meta/researcher.yaml` |

   This table only locates each id's YAML file. Where the owner's file gains or drops a row, the implementer maps the id to its YAML file by searching `personas/*/src/meta/*.yaml` for the `id:` value; the file, not this table, decides which personas get a nickname. `developer-standalone` is the real id (no `standalone-` prefix; the file is `developer.yaml`). The file's Notes section governs the standalone Planner (`standalone-planner`) versus the ledger Planner; any persona not listed in the file stays without a nickname. The names were checked against the rules and the uniqueness rule by WP-07's first action: run the build, which proves it for the file as it stands.
2. For each listed persona add `nickname:` to its YAML and prepend a minor-version `changelog:` entry (`X.Y.0 (2026-12-11): Gained a default nickname; rendered description and body carry it.`) per constraint C25; the suite-wide `default_version` fallback does not apply because every persona carries its own changelog.
3. The Persona Curator checks the rendered preamble of two sample personas (one with a roster) against the design guide and records the result in `personas/docs/audits/notes.md` only if its audit workflow requires it; no `audit_guide_version` field is changed.
4. Add the `personas/changelog.md` summary bullet(s) to the existing WIP `v3.42.0` entry (never a second WIP entry).
5. Run the build and `--check`; diff the output against the baseline: the only differences are the nicknamed personas' (those listed in `nickname-defaults.md`) `description`, `nickname:` frontmatter line, preamble and roster, and the `version`/`last_updated` fields.

Acceptance: AC-01, AC-04, AC-05, AC-06. Verification: `node scripts/build-personas.js` then `--check`; a check (script or test) parses the table in `nickname-defaults.md` and confirms every row appears as `nickname:` with the same value in the persona YAML whose `id:` matches, and that no other persona YAML carries a `nickname:`; the resolver's default set equals the file's rows; `node scripts/check-version-sync.js`; `docs/references/agents-overview.md` regenerated with the directory table; `npm test`.

### WP-08 — Server: override store, API, staleness [server/GUI] (depends on WP-04)
1. Create `mcp-server/src/gui/persona-nicknames.ts` (Zod schema built from the shared rules: `normalize('NFC')` transform, `new RegExp(pattern, pattern_flags)`, code-point length, reserved words, the compare key for duplicates) and `mcp-server/gui/api-persona-nicknames.ts` as described; extract the exported staleness helper from `mcp-server/gui/api-models.ts` and rewire `computeStale()` to it.
2. Register `GET`/`PUT /api/persona-nicknames` in `mcp-server/gui/server.ts` (route table next to `buildModelRoutes`); extend `PersonaEntry` and `NameMappingEntry` (`mcp-server/src/utils/name-mapping.ts`) with the optional nickname fields.
3. Add `getPersonaNicknames` / `updatePersonaNicknames` to `mcp-server/gui/public/api-client.js`.
4. Tests in `mcp-server/tests/gui/`: `api-persona-nicknames.test.ts` (validation, `null` clearing, batch errors, unknown id 400, atomic write, tolerant read of a malformed file, staleness), a parity test `persona-nickname-rules-parity.test.ts` (shared rules JSON versus the Zod schema and the build resolver's `validateNicknameValue` and `nicknameCompareKey` over one fixture list, the pattern of `tasks-parity.test.ts`; the list is invented fixtures that do not depend on the shipped defaults: `Quillon`, `Quíllon`, a decomposed `e` + U+0301 that normalises to `é`, fullwidth `Ｑｕｉｌｌｏｎ` colliding with `Quillon`, a bare combining mark, digits, hyphen, a zero-width-joiner name, a 17-character name, a 16-character accented name and a 1-character name). `PUT` stores the NFC form, updates to `api-models.test.ts` (rewired staleness) and `api-client.test.ts`.

Acceptance: AC-09, AC-11, AC-13. Verification: `npm run build`, `npx tsc --noEmit`, `npm test` in `mcp-server/`. Live-workspace note: this package replaces `mcp-server/dist/`; run it in a DEV workspace (see Constraints).

### WP-09 — GUI tab and labels [server/GUI] (depends on WP-08)
1. Create `views/config-persona-nicknames.js` and register it in `CONFIG_TABS` in `views/config.js`; bump the `?v=` tokens in `mcp-server/gui/public/index.html` for every edited or added script and add the script tags (`js/persona-labels.js`, `views/config-persona-nicknames.js` before `views/config.js`).
2. Create `mcp-server/gui/public/js/persona-labels.js`; load it in the app start-up (`app.js`) tolerantly (a failed fetch leaves real names); reload after a nickname save or rebuild; apply it at the sites listed in Structural Improvements, and in `views/config-persona-models.js` (nickname primary, `title` carries role and id).
3. Add the styles to `mcp-server/gui/public/styles.css` (tooltip/label classes reusing existing tokens).
4. Tests: new `mcp-server/tests/gui/config-persona-nicknames-view.test.ts` and `persona-labels.test.ts` (loading pattern of `config-helpers.test.ts` / `config-error-codes-view.test.ts`), updates to `config-tabs.test.ts` and `client-rendering.test.ts`.
5. Manual check from the DEV workspace: `node scripts/run-gui.js -- --port 3460`; edit, clear and reset a nickname, save, observe the stale prompt then the rebuild, and confirm ledger project views show nicknames with role tooltips while the raw API payloads keep roles.

Acceptance: AC-10, AC-11. Verification: `npm test` in `mcp-server/`, the manual GUI pass above (the GUI is not type-checked by `tsc`).

### WP-10 — Documentation, manifests, changelogs [docs] (depends on WP-07, WP-09)
Dispatch the Manifest Curator for the manifest rows and the Documentation Curator / Changelog Curator for the rest, per the root `AGENTS.md` maintenance rules; then regenerate context with `node scripts/cli.js ctx-generate`. The full list is under Documentation Updates.

Acceptance: AC-12. Verification: `node scripts/check-version-sync.js`; `node scripts/cli.js ctx-generate --check`; `npm test`.

### WP-11 — Closing verification [build + server/GUI] (depends on all)
1. Run the checks `development-commands.md` → Verification by Change Type lists for a persona source, root script / shared library, MCP server code and GUI change: `node scripts/build-personas.js`, `node scripts/build-personas.js --check`, root `npm test`, `npm run build` + `npx tsc --noEmit` + `npm test` in `mcp-server/`, `node scripts/check-version-sync.js`.
2. Run the end-to-end oracle: with an override file that changes one nickname, clears another and contains one invalid entry, confirm (a) the effective names in `name-mapping.json`, rendered output and the GUI, (b) `--check` exit code 0 with a warning, (c) `docs/references/agents-overview.md` and `personas/docs/audits/status.md` unchanged by the override (`git diff` shows none), (d) a packaged ZIP carries default nicknames and shipped-default models (a local `assignments.json` does not leak), (e) ledger data, handoff prompts and the `agent_name` fields are byte-identical to the baseline.

## Dependencies
- WP-01 → WP-02 → WP-03 → WP-04 → {WP-05, WP-06, WP-08}; WP-07 needs WP-04 and WP-06 (its input, `nickname-defaults.md`, already exists); WP-09 needs WP-08; WP-10 needs WP-07 and WP-09; WP-11 needs all.
- `@mistralys/persona-builder` 3.0.1 hooks and exports (`onPartials`, `onBuildContext`, `onPostRender`, `resolveVariables`, `resolveConditionals`) — verified in `personas/node_modules/@mistralys/persona-builder/dist/index.d.ts`; no new npm dependency.
- `docs/agents/plans/2026-12-11-persona-nicknames/nickname-defaults.md` (the owner's list, delivered) for WP-07 only.

## Required Components
New:
- `shared/persona-nickname-rules.json`
- `personas/plugins/nicknames/resolver.js`, `personas/plugins/nicknames/index.js`
- `personas/shared/partials/persona-nickname-line.md`, `personas/shared/partials/persona-nickname-roster.md`
- `scripts/lib/nickname-validation.js`
- `mcp-server/src/gui/persona-nicknames.ts`, `mcp-server/gui/api-persona-nicknames.ts`
- `mcp-server/gui/public/views/config-persona-nicknames.js`, `mcp-server/gui/public/js/persona-labels.js`
- `personas/persona-nicknames.local.json` (per-user, gitignored, created by the GUI on first save; never committed)
- Tests listed in the Test Plan

Modified: `personas/persona-build.config.js`, `personas/plugins/ledger/frontmatter-templates.js`, `scripts/build-personas.js`, `scripts/lib/name-mapping.js`, `scripts/lib/agents-overview.js`, `scripts/lib/launch-agent-core.js`, `scripts/package-personas.js`, `personas/plugins/ledger/index.js` (defaultsOnly), `.gitignore`, persona YAML files (WP-07), `mcp-server/gui/api-models.ts`, `mcp-server/gui/server.ts`, `mcp-server/src/utils/name-mapping.ts`, `mcp-server/gui/public/api-client.js`, `app.js`, `index.html`, `styles.css`, `views/config.js`, `views/config-persona-models.js`, `views/project-detail.js`, `views/project-detail-helpers.js`, `views/work-package.js`, `views/run-log.js`.

## Assumptions
- **Execution workspace.** The change spans personas, root scripts, the MCP server and the GUI, and WP-08 replaces `mcp-server/dist/` — what the live server runs. Per the Live Workspace constraint, it is executed in a dedicated DEV workspace, not the workspace hosting the live server. It touches what the running server reads only through `personas/name-mapping.json` (extra fields; the tolerant `getAgentNames()` loader ignores them) and the new GUI-only handler; no startup read changes. `sync-personas.js` is not part of any package, so the live agent files are untouched until the owner deploys.
- The nickname is display metadata only. Real names remain in stored data, handoff prompts, `name-mapping.json` `agent_name` fields, dispatch selectors and file names.
- Node >= 26 is available, so a CommonJS plugin may be `require`d from ESM scripts via `createRequire` and ESM scripts may import CommonJS directly.
- Nicknames are Unicode letters (`\p{L}`), NFC-normalised, 2–16 characters counted as code points, with reserved words `claude`, `explore`, `plan` (owner decision, Q2). Rationale for the narrow character class: they land in system prompts and in YAML scalars.
- Settled by the owner (2026-12-11): the override file is `personas/persona-nicknames.local.json` beside `model-registry/`; the agents overview gets a nickname bullet plus a "Nickname Directory" table; the orchestrator keeps the local machine's effective nicknames; the description separator is an em dash (`"Nickname — Description"`); the ledger Planner declares no `subagents` and so gets its own nickname line but no roster; the `ai-insights agent` picker shows `Nickname (Role)`; execution happens in a dedicated DEV workspace (the live-server rule above is satisfied by the owner's confirmation, not by an agent step).
- Output files are UTF-8 (the em dash prefix already requires it), so accented letters need no new encoding handling.
- The orchestrator's headless runs read the locally rendered `deep-agents/*.md` bodies, so they carry the effective (possibly overridden) nicknames of the machine they run on; this is harmless display text.
- Every repository change stays inside this workspace; no sibling repository is changed, so no dependency symlink step applies.

### Conflicts between the request and the code
1. **`--skip-build` references.** The request lists `scripts/cli.js`, `docs/references/development.md` and `docs/references/menu-guide.md` as mentioning `--skip-build`. A case-insensitive grep for `skip.?build` finds it only in `scripts/package-personas.js`, `docs/agents/project-manifest/generated-artefacts.md`, `docs/agents/project-manifest/root-tooling.md`, the dated history entry `personas/docs/agents/project-manifest/curation-log.md` L95 (left unedited: it records the past) and an unrelated Yarn flag in `personas/standalone/src/content/dependency-curator.md`. `scripts/cli.js` `cmdPackagePersonas()` forwards `...args` unchanged, so the flag worked only by pass-through; no edit there is needed. `development.md` and `menu-guide.md` describe the command without the flag; WP-10 adjusts the menu-guide wording only.
2. **"Orchestrator reads persona YAML / name-mapping."** The orchestrator reads persona YAML and the generated `deep-agents/*.md` files; `orchestrator/src` contains no reference to `name-mapping`. It needs no change for nicknames.
3. **"Add the default nickname as a column in the agents overview."** The overview has no per-persona table (one `###` section per persona and a suite summary table). The plan adds a `- **Nickname:**` bullet per persona and a "Nickname Directory" table instead.
4. **Generated-output claim confirmed.** Verified (`git ls-files`, `.gitignore` L22–L35): no generated persona output is tracked. The `AGENTS.md` intro sentence is stale-looking as stated; also, constraints C1 claims an `AUTO-GENERATED` header that the generated files do not carry. Both are flagged, not edited.
5. **A related pre-existing leak.** The packaging build already resolves `cc_model` from the packager's local model registry files; the owner put the fix in scope (Q4), see Structural Improvements and WP-05.

## Constraints
- No nickname text in persona content files, `persona-curator.md` or `persona-design-guide.md` (C5d); the published-artefact heading anchors are not touched.
- Tracked generated files (`docs/references/agents-overview.md`, `personas/docs/audits/status.md`) are default-only; `--check` and the pre-commit hook must never fail or change because of the local override file.
- Nickname validation is identical in the build resolver and the server: NFC, `\p{L}` regex compiled with the `u` flag from the shared rules file, length in code points, NFKC-lowercase comparison. Neither side may hard-code the rule; browser code only hints.
- The plugin must be CommonJS (C29); new scripts and tests must run on Windows, macOS and Linux (use `path.join`; no shell-specific commands).
- No git write operations by any agent; the owner hands the result to the Git Committer. The local override file is never staged.
- Persona source changes carry the C25 version/changelog entries; `personas/changelog.md` stays summary-only and the existing WIP entry is extended, never duplicated (Changelog Convention rules 8 and 9).
- Default nicknames are written only in `nickname-defaults.md`; everything else (plan, code, tests, docs) references that file, and tests use invented fixtures that survive any change to it.
- The GUI is ES5 and not type-checked; browser code cannot import the shared rules file, so the API delivers them.

## Out of Scope
- A team/shared nickname layer, store-based sharing, a URL source, or an override-path setting — the owner decided teams share by copying the file.
- Changing `id`, `role`, slug, filenames, ledger data, handoff payloads or any sync point — nicknames are display only.
- Per-persona nickname text inside the Persona Curator or the design guide — they are published artefacts shared with downstream projects.
- Editing the stale-looking sentences in root `AGENTS.md` and constraints C1 — flagged for the AGENTS.md Curator and Manifest Curator.
- Mixed-script and cross-script homoglyph detection, accent-insensitive collision checks, and nicknames that need combining marks — the minimal Unicode rule excludes them on purpose (stance under Approach); revisit only if a real spoofing case appears.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Done — `docs/agents/plans/2026-12-11-persona-nicknames/nickname-defaults.md` exists with the default names keyed by persona id; WP-07 consumes it as is. Run the plan in a dedicated DEV workspace (confirmed). | Before the run | The names are the owner's creative choice; the execution workspace is the owner's to provide. |
| 2 | Review the rendered nickname line and roster for two sample personas, deploy with `node scripts/sync-personas.js` when satisfied, and hand the changes to the Git Committer. | After the run | Deployment overwrites the live agent files and commits are owner-controlled. |
| 3 | Ask the AGENTS.md Curator to correct the "Generated Artefacts" intro in root `AGENTS.md` (persona build output is untracked) and the Manifest Curator to correct constraint C1's `AUTO-GENERATED` header sentence. | After the run | The owner asked for these to be flagged rather than edited in this plan. |
| 4 | After deploying with `node scripts/sync-personas.js`, test in a plain Claude Code session that a request such as "ask <nickname> to …" dispatches to the right agent from the description prefix alone (Deferred Items row 1 depends on the result). | After the run | It needs a live Claude Code session against the deployed agent files, and the judgement of whether dispatch is reliable enough is the owner's. |

## Acceptance Criteria

- AC-01: `nickname` is an optional persona-YAML key in all three suites; a shipped default that breaks the rules (not Unicode letters only after NFC normalisation, a non-string YAML value, outside 2–16 characters, a reserved word, a duplicate in the NFKC-lowercase form, or equal in that form to any persona `id`, `role`, `slug`, `name` or file stem) fails `node scripts/build-personas.js` and `--check` with a message naming the persona file.
- AC-02: The override file `personas/persona-nicknames.local.json` is gitignored; an override replaces the default, `null` or `""` clears it, an absent key keeps the default; an invalid, unknown-id or colliding override entry produces a warning and falls back to the default for that entry only; `--check` and the pre-commit hook exit status are unaffected by any content of the file, including malformed JSON.
- AC-03: Every `personas/name-mapping.json` entry carries `nickname` (effective or `null`), `default_nickname`, `nickname_source` and, where applicable, `nickname_override_rejected`; effective = override when valid, else default.
- AC-04: For every nicknamed persona, all three targets render the `description` prefixed with `"{Nickname} — "` (all five frontmatter templates), the Claude Code files carry `nickname:` frontmatter, and the body carries one descriptive line stating the nickname directly under the title; no persona content file, `persona-curator.md` or `persona-design-guide.md` is modified; personas without a nickname render byte-identically to the baseline.
- AC-05: Only personas declaring `subagents` receive a roster, limited to their declared sub-agents that have an effective nickname, listing nickname → the identifier the target's dispatch uses (VS Code `agent_<slug>`, Claude Code and Deep Agents `agent_slug_<slug>`); a roster never causes a declared-but-undispatched sub-agent to pass `validateSubagentReferences()`.
- AC-06: `docs/references/agents-overview.md` shows each persona's default nickname (bullet plus Nickname Directory table, omitted when empty) and `personas/docs/audits/status.md` is unaffected; neither changes when an override file is present, and `--check` stays green.
- AC-07: `package-personas` no longer accepts `--skip-build` (rejected with a message), builds into an isolated temporary directory with defaults only, and leaves the workspace's persona output, `personas/name-mapping.json`, `docs/references/agents-overview.md` and `personas/package.json` untouched; ZIPs contain default nicknames even when an override file exists; the release workflow works unchanged on a clean checkout.
- AC-08: The `ai-insights agent` picker labels a nicknamed persona `Nickname (Role)` and still finds it by role, id or nickname.
- AC-09: `GET /api/persona-nicknames` and `PUT /api/persona-nicknames` return and persist overrides with the rules applied, batch validation errors, atomic writes, a `stale` flag (override file newer than `name-mapping.json`) and a tolerant read of a missing or malformed file.
- AC-10: The GUI shows the nickname as the primary persona label (Persona Models tab, ledger project views, work package, run log) with the role in a tooltip, offers a Persona Nicknames tab (list, edit, clear, reset to default, default shown, ignored-override warning) and a save that triggers the persona rebuild.
- AC-11: Nicknames are additive: `id`, `role`, slug, filenames, all `vscode`/`claude_code`/`deep_agents` `agent_name` values, ledger data, handoff prompts and API payload fields other than the new nickname fields are unchanged versus the baseline.
- AC-12: Manifests, cross-system dependency rows, generated-artefact and tooling docs, persona and root changelogs and `.context/` are updated per the Documentation Updates list; `node scripts/check-version-sync.js` and `node scripts/cli.js ctx-generate --check` pass.
- AC-13: The shared rules file, the Zod schema in `mcp-server/src/gui/persona-nicknames.ts` and the build resolver agree on a fixture list of valid and invalid values, including accented letters, decomposed versus precomposed input (stored as NFC), compatibility-form collisions (fullwidth versus ASCII), combining marks, digits, zero-width characters and the length bounds counted in characters.
- AC-14: Before any work mutates persona output, `build/nickname-baseline/` captures the pre-change persona output, `name-mapping.json`, overview and status documents; with no defaults and no overrides, the rebuilt persona `.md` output is byte-identical to it.
- AC-15: A packaging build resolves every `model` / `cc_model` value from the tracked `personas/model-registry/default.json` only: with a local `assignments.json` or `local.json` present, the ZIP persona files are identical to those built from a clean checkout; the workspace build (without `--release-out`) still honours the local files.

## Testing Strategy
Pure logic (resolver, validation, plugin, name-mapping, overview, launcher, package argument handling) is tested with Vitest in `scripts/tests/` using temporary directories and inline fixtures; the personas module has no test framework of its own, so its CommonJS plugin is exercised through `createRequire`. The release path gets one end-to-end test that spawns the wrapper with `--release-out` against a temporary directory and a temporary override file (the test seam), asserting the workspace is untouched. Server handlers and the shared-rules parity are tested in `mcp-server/tests/gui/`. The browser modules follow the existing client-test loading pattern; because the GUI is not type-checked, a manual pass on port 3460 from the DEV workspace closes the loop (WP-09, WP-11).

## Test Plan

- `scripts/tests/nickname-resolver.test.js` — default parsing across suites; valid values (invented fixtures `Quillon`, `Quíllon`, `Zoë`, a 16-character accented name); invalid values (digits, hyphen, space, bare combining mark, zero-width joiner, length 1 and 17 counted in characters, reserved word, non-string YAML such as `Null`/`true`); NFC normalisation of decomposed input; uniqueness and collision in the NFKC-lowercase form (fullwidth versus ASCII, `quillon` versus `Quillon`, `Quíllon` not colliding with `Quillon`); collision with `id`, `role`, `slug`, file stem; override replaces default; `null`/`""` clears; unknown-id, invalid and colliding overrides fall back with a warning; swap of two defaults works (default values supplied by a fixture file inside the test, never read from `nickname-defaults.md`); iterative collision reversion terminates; `defaultsOnly` ignores the file; missing and malformed file — AC-01, AC-02, AC-03, AC-13.
- `scripts/tests/nickname-validation.test.js` — defaults yield error findings, override problems yield warning findings in the `runBuildChecks()` shape — AC-01, AC-02.
- `scripts/tests/nickname-plugin.test.js` — block inserted after the title; fallback after frontmatter; prefix in all five frontmatter templates on all three targets; `nickname:` line only on Claude Code; roster only for personas with `subagents`, limited to nicknamed declared sub-agents, per-target identifiers, ledger display-name rewrite honoured; personas without nickname byte-identical; no `onValidate` output — AC-04, AC-05, AC-11, AC-14.
- `scripts/tests/subagent-reference-validation.test.js` (extended) — a plain-text roster line does not satisfy "declared sub-agent referenced" — AC-05.
- `scripts/tests/name-mapping.test.js` (extended) — new fields, `nickname_source` values, unchanged `agent_name` fields — AC-03, AC-11.
- `scripts/tests/agents-overview.test.js` and `scripts/tests/generate-agents-overview.test.js` (extended) — bullet, directory table, omitted when empty, unaffected by an override file; source-order guard unchanged; a status-document case — AC-06.
- `scripts/tests/build-checks.test.js` (extended) — warn descriptor does not change the exit code; error descriptor does — AC-01, AC-02.
- `scripts/tests/build-personas-release-out.test.js` — `--release-out` output is defaults-only and isolated; workspace `name-mapping.json`, overview, `personas/package.json` and output directories untouched; invalid option combinations rejected; with a local fixture `assignments.json` the release output's `model`/`cc_model` equal the defaults-only result — AC-07, AC-15.
- `scripts/tests/ledger-plugin.test.js` (extended) — `defaultsOnly` ignores `local.json` and `assignments.json` in a temporary `registryDir`, default behaviour unchanged — AC-15.
- `scripts/tests/package-personas.test.js` — `--skip-build` rejected with the removal message; `--version` still honoured; temporary directory removed — AC-07.
- `scripts/tests/launch-agent.test.js` and `scripts/tests/frontmatter.test.js` (extended) — `Nickname (Role)` label, fallback label, filter by nickname — AC-08.
- `mcp-server/tests/gui/api-persona-nicknames.test.ts` — GET shape, PUT validation (accented accepted and stored NFC) and batch errors, `null` clearing, unknown id 400, atomic write, malformed-file tolerance, `stale` — AC-09.
- `mcp-server/tests/gui/persona-nickname-rules-parity.test.ts` — one fixture (accented, decomposed, fullwidth, combining-mark, zero-width, length bounds) over the shared rules, Zod schema, resolver `validateNicknameValue` and `nicknameCompareKey`; asserts the stored value is NFC — AC-13.
- `mcp-server/tests/gui/api-models.test.ts` (extended) — `computeStale()` behaviour unchanged after the helper extraction — AC-09.
- `mcp-server/tests/gui/api-client.test.ts`, `config-tabs.test.ts`, `config-persona-nicknames-view.test.ts`, `persona-labels.test.ts`, `client-rendering.test.ts` (extended/new) — client methods, tab registration, edit/clear/reset flows, save-then-rebuild chaining, label helper (nickname primary, role tooltip, unknown names unchanged, HTML escaping) — AC-10, AC-11.
- Manual: GUI pass from the DEV workspace on port 3460; end-to-end oracle of WP-11 — AC-10, AC-11, AC-14.

## Documentation Updates

Root hub (`docs/agents/project-manifest/`):
- `cross-system-dependencies.md` — extend the "Agent name mapping" row (nickname fields, new inputs), the "Agents overview document" row (default nickname, default-only), the "Published artifacts" row (nickname text is plugin-injected, never in these files), the "Model Registry" row (cross-reference only); add a row "Persona nicknames" (sources: YAML `nickname`, `personas/persona-nicknames.local.json`, `shared/persona-nickname-rules.json`; counterparts: resolver, plugin, `name-mapping.js`, `agents-overview.js`, `mcp-server/src/gui/persona-nicknames.ts`, GUI tab and labels, parity test).
- `generated-artefacts.md` — `package-personas` row (no `--skip-build`; isolated defaults-only build for nicknames and models; no workspace side effects), `build-personas` row (`--release-out`), ignored-artefacts table (the override file as user data, not generated), `name-mapping.json` row (new fields).
- `root-tooling.md` — `scripts/package-personas.js`, `scripts/build-personas.js`, new `scripts/lib/nickname-validation.js`, `scripts/lib/launch-agent-core.js` rows.
- `development-commands.md` — Verification by Change Type: persona-source row gains the nickname checks and the override-file note; `package-personas` mention if present.
- `live-workspace.md` — one line: the override file is read by the GUI handler and the persona build only, not by the MCP server at startup.
- `constraints.md` (hub) — only if a binding rule is added; otherwise untouched.
- Root `README.md`, `docs/references/development.md`, `docs/references/menu-guide.md` — `package-personas` description (isolated defaults-only build); verify no `--skip-build` wording remains.
- Root `AGENTS.md` — not edited (Human Action 3).

Personas module (`personas/docs/agents/project-manifest/`):
- `api-surface.md` — `nickname` in the three metadata schemas; `name-mapping.json` field table; CLI interface (`--release-out`); frontmatter templates and the Metadata → Frontmatter map; Partials Inventory (two new shared partials); plugin list.
- `variables.md` — `nickname`, `nickname_prefix`, roster variable.
- `constraints.md` — C3 (wrapper options); C5e table row "Metadata fields for a new persona" (optional `nickname`); a new numbered constraint (nickname text is injected by the nicknames plugin, never into content files or published artefacts; rules, Unicode normalisation and the recorded mixed-script stance, override semantics; release builds read shipped model defaults only); `Generated Artefacts` section (override file); C1 left for Human Action 3.
- `constraints-build-system.md`, `constraints-cross-system.md` (item 3), `data-flows.md`, `file-tree.md` — new plugin, resolver, partials, checks, release mode, flow.
- `curation-log.md` — written by the Manifest Curator for its pass.
- `personas/docs/persona-build-system.md` and `personas/README.md` — nickname field and override file for persona authors; `personas/model-registry/README.md` — one-line pointer to the override file, and a note that release builds read `default.json` only.
- `personas/changelog.md` — summary bullets in the existing WIP `v3.42.0` entry (including the release-build model change); each nicknamed persona's YAML `changelog:` (WP-07).

MCP server and GUI manifests (`mcp-server/docs/agents/project-manifest/` per the `mcp-server/AGENTS.md` Manifest Maintenance Rules; `mcp-server/gui/docs/agents/project-manifest/`):
- GUI `api-surface.md` (§1.6 Personas: the two routes, extended `PersonaEntry`, client methods, `PersonaLabels`, the new tab module functions), `file-tree.md`, `constraints.md` (CONFIG_TABS section), `ui-components.md` (new classes), `data-flows.md` if the label-load step enters the start-up flow, `curation-log.md`.
- MCP server manifest — `name-mapping.ts` entry fields where documented.

Other:
- `scripts/tests/README.md` — the `AI_INSIGHTS_NICKNAME_OVERRIDES_FILE` test seam.
- `changelog.md` (root): breaking-XS entry for the removed `--skip-build`, referencing `> mcp vX · personas vY`, plus a line stating that locally built persona ZIPs change content: they now carry the shipped default models (not the packager's local model registry files) and default nicknames; `mcp-server/changelog.md`: new WIP entry (nickname API, GUI tab, labels). Versions synchronise through the existing scripts (`check-version-sync.js`), never by hand.
- `.context/` — `node scripts/cli.js ctx-generate` after the manifest edits (insight `53454e24-…`).
- `docs/references/agents-overview.md` — regenerated by the build, never hand-edited.

## Deferred Items

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | A main-session nickname directory for Claude Code (a generated skill, or a generated file imported by `~/.claude/CLAUDE.md`) mapping each effective nickname to its `subagent_type` | Planner discussion with the owner, 2026-12-28 | The description prefix already puts the nickname in the agent list the harness shows the main session; a second artefact would duplicate it and add sync and staleness work. Owner decision: wait for the test first. | Reconsider if Human Action 4 shows unreliable dispatch. Preferred shape is a skill (body loads only on demand; an always-loaded import costs tokens in every session). It must not live in `~/.claude/agents/`, where every `.md` is parsed as an agent. It would be built from effective nicknames and stay out of release ZIPs and tracked docs. |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **A nickname preamble or roster breaks the rendered sub-agent reference check or masks a missing dispatch reference** | Roster uses plain `nickname: identifier` lines; the check's own tests gain a case pinning this (WP-03). |
| **Insertion point is wrong for a persona whose body does not start with `# Title`** | Fallback insertion after the frontmatter; plugin tests cover both; baseline diff in WP-07 reviews every nicknamed persona. |
| **A local override problem fails `--check`, the pre-commit hook or `--strict`** | Problems are reported only by a `warn` descriptor, never by plugin `onValidate`; tests with malformed and colliding files (WP-04). |
| **Personal nicknames leak into tracked docs or the ZIP** | Overview and status derive from YAML only (regression tests); release builds run isolated with `defaultsOnly` (WP-04/05). |
| **Build wrapper change breaks the pre-commit hook or the CI release build** | `--release-out` is additive and rejects `--check`; the release workflow still calls `package-personas.js --version …`; WP-11 re-runs `--check` and a packaging run. |
| **Output-root redirection in `persona-build.config.js` misses a directory (e.g. Deep Agents) and writes into the workspace** | One helper computes every output directory; the release-out test hashes the workspace directories before and after. Fallback: package-personas ends with a normal rebuild (alternative (b)). |
| **GUI shows real names for a moment before labels load** | Start-up awaits `PersonaLabels.load()` tolerantly; a failure leaves real names, never an error. |
| **Server-side and build-side rules drift** | Both read `shared/persona-nickname-rules.json` (one regex source with the `u` flag, NFC and NFKC-lowercase calls); the parity test fails on divergence. |
| **A homoglyph or look-alike nickname slips through** | Accepted, documented stance (Approach): letters-only plus NFC remove invisible and structural characters; compatibility look-alikes collide through NFKC; the value is display text under the owner's own control. |
| **`defaultsOnly` model resolution changes what a locally built ZIP contains** | Intended (owner decision); CI ZIPs already match; stated in the root changelog and tested (AC-15). |
| **Executing in the live workspace disturbs the running server** | The plan is assigned to a DEV workspace (Assumptions); no persona sync is part of any package. |
| **Persona version bumps (WP-07) ripple into version-sync checks** | `check-version-sync.js` and the build run in WP-07 and WP-10. |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** Cross-cutting change across personas, build scripts, the MCP server and the GUI with eleven distinct work packages that benefit from QA, review and documentation stages.

## Open Questions
1. **Unverified** — whether the library's frontmatter renderer tolerates an empty `{{nickname_prefix}}` inside a quoted scalar without a warning (expected: yes, same as other empty variables); WP-03's first test proves it, and the plan's fallback is to emit the prefix through a conditional. All other earlier questions were answered by the owner (see Owner Decisions) and are folded into Assumptions.

## Owner Decisions (2026-12-11)

Recorded after the plan was first written. These decisions are now integrated into the plan body (revision of 2026-12-11); the table stays as the record. The "Effect on the plan body" column describes the change that was made.

| Open Question | Decision | Effect on the plan body |
|---|---|---|
| 1. Override file location | `personas/persona-nicknames.local.json`, beside `model-registry/`, as assumed. | None. |
| 2. Character set | **Accented letters are allowed.** Unicode letters only, Unicode-normalised (NFC), same length cap, reserved words kept. | **Integrated.** `shared/persona-nickname-rules.json` now holds a `\p{L}` pattern with the `u` flag, NFC normalisation, an NFKC-lowercase comparison form and a character-counted cap; the resolver, validation module, server validator, parity test, AC-01, AC-13, WP-02, WP-08, Assumptions and Constraints were updated. |
| 3. Agents overview shape | Nickname bullet plus "Nickname Directory" table, as assumed. | None. |
| 4. ZIP `cc_model` leak | **In scope.** Point the isolated release build's model registry directory at the shipped defaults. | **Integrated.** Structural Improvements row promoted; WP-05 step 2 adds `defaultsOnly` to `ledgerPlugin`; AC-15, tests and a changelog line (locally built ZIPs change content) added. |
| 5. Orchestrator | Keeps the effective nicknames of the local machine. | None. |
| 6. Description separator | `"Nickname — Description"` with an em dash, as assumed. | None. |
| 7. Ledger Planner | No roster (it declares no `subagents`); own-nickname line only, as assumed. | None. |
| 8. Picker label | `ai-insights agent` shows `Nickname (Role)`, as assumed. | None. |
| 9. Execution workspace | Confirmed: a dedicated DEV workspace. | None. |
| 10. Empty prefix rendering | Unchanged: WP-03's first test settles it. | None. |

**Defaults list:** `nickname-defaults.md` in this folder, keyed by persona id. The ledger Planner (`ledger-1-planner`) is the Planner that gets a nickname; the standalone Planner gets none for now. This satisfies Human Action 1; WP-07 consumes the file directly.
