# Research Brief — AX Feedback MS05: GUI

Finalizes the stub `ax-feedback-ms05-gui`. Input: the stub's `## Scope` and `## Dependencies`, plus the actionable items of the MS04 synthesis (`ax-feedback-ms04-ax-adoption`, `docs/agents/implementation-history/2026-12/2026-12-17-ax-feedback-ms04-ax-adoption/synthesis.md`). MS01–MS04 are archived and implemented. The branch is `feature-ax-feedback-launch`.

## Scope Sketch

- AX query logic extraction — `mcp-server/src/tools/ax-feedback.ts` → new `mcp-server/src/storage/` modules — modification (MS04 Deferred Item 1)
- GUI backend AX domain — `mcp-server/gui/` (`server.ts`, new handler module) — new code + integration
- GUI frontend AX view — `mcp-server/gui/public/` (router, nav, new view files, API client, styles) — new code + modification
- Project detail entry point — `mcp-server/gui/public/views/project-detail.js` — modification
- Shared `.meta.json` test helper — `mcp-server/tests/helpers/` and three test files — modification (MS04 Deferred Item 8)
- AX guide persona-table drift check — `scripts/tests/ax-adoption.test.js`, `docs/references/ax-feedback-guide.md` — modification (MS04 Deferred Item 9)
- Documentation — GUI manifest, MCP server manifest, hub `cross-system-dependencies.md`, user guides, `mcp-server/changelog.md` — modification

## Area: AX query logic (MCP server)

### Verified References
- `mcp-server/src/tools/ax-feedback.ts`: the five AX tools. `resolveAxTarget(args, testOverride?)` (exported, precedence `repository_name` > `project_path` > `cwd_path`; multi-store uses `getStoreRouter().resolveStoreForWrite(repoName)`, which throws `StoreNotRegisteredError` for a repository no store owns) and `resolveAxProject(args)` (exported, best effort, never throws). `AxListedEntry` and `AxFlatEntry` interfaces (exported). Local constant `AX_FILTER_MAX = 50`. `listAxFeedback` (L250–L380 area) does, inline: parse, resolve target, optional project scope, `readAxFeedbackFile`, `groupDuplicates` over the unfiltered store, report filters (project, agent), entry filters (status, entry_ids, category, severity, resolved_by), recurrence decoration (`duplicate_count`, `duplicate_ids`, `distinct_agents`), dropping reports emptied by an entry filter, aggregates (`total_reports`, `reports_without_friction`, `total_entries`, `by_category`/`by_severity`/`by_status` zero-filled from the enums, `by_agent` with `reports`/`entries`/`without_friction`), paging after aggregates (`returned`, `next_offset` null on the last page), flat `entries` view, and the sink probe when `cwd_path` is given. `updateAxFeedback` enforces inline: `resolution` and `resolved_by` only with a closing status, `duplicate_of` only with `dismissed`. `_internal` exports handlers, schemas and both resolvers for tests.
- `mcp-server/src/schema/ax-feedback.ts`: `AX_CATEGORIES`, `AX_STATUSES`, `AX_MAX_BATCH_IDS = 50`, field-bound constants (`AX_RESOLUTION_MAX = 1000`, `AX_RESOLVED_BY_MAX = 200`, `AX_AGENT_MAX = 100`), `AxStatusUpdateInputSchema` (strict; `resolved_by` must match `SLUG_REGEX`), permissive storage schemas (`category`, `severity`, `status` are plain strings on read).
- `mcp-server/src/storage/ax-feedback-store.ts`: `readAxFeedbackFile` (lock-free; missing file reads empty), `groupDuplicates(reports)` (pure), `updateAxEntryStatus(storePath, repoName, ids, update)` and `deleteAxEntries(storePath, repoName, ids)` (both under `withLock(axFeedbackDir(storePath))`, atomic write, `AxBatchResult`). `AxFeedbackFileInvalidError` carries the absolute path in its message. `AX_FEEDBACK_DIR_NAME = '.ax-feedback'`, `axFeedbackDir`, `axFeedbackPath` (rejects `unknown` and unsafe segments). `updateAxEntryStatus` with `open` clears `resolution`, `resolved_at`, `resolved_by`, `duplicate_of`.
- `mcp-server/src/storage/ax-sink-file.ts`: `probeAxSink(repoRoot)` (lstat only; throws when `repoRoot` is not an absolute existing directory), `AxSinkStatus { root, pending, set_aside }`.
- `mcp-server/src/utils/ledger-root.ts`: `inferProjectRootFromPlanPath(planPath)` (pure, `null` without a `docs/agents` anchor), `deriveRepoName(projectPath)` (lowercased storage key), `projectSlugFromPath`.
- `mcp-server/tests/tools/ax-feedback.test.ts` (484 lines): imports `resolveAxTarget`, `resolveAxProject`, `listAxFeedback` etc. from `_internal`; writes a `.meta.json` inline (L136).

- [added by: Plan Auditor, verified by Planner 2026-12-18] `mcp-server/src/utils/path-validator.ts` L27: `planFolderPattern = /^\d{4}-\d{2}-\d{2}-.+$/` is a module-private `const`, not exported; the module exports `planFolderBasename`, `assertSafeSegment`, `validatePlanPath`, `validateSlugSafety`, `MAX_SEGMENT_LENGTH`.
- [added by: Plan Auditor, verified by Planner 2026-12-18] `mcp-server/src/utils/ledger-root.ts` L113–L128: `deriveRepoName` returns `'unknown'` for an empty path, a `null` inferred root, or a basename failing `assertSafeSegment`. `mcp-server/src/storage/ax-feedback-store.ts` L38/L71: `axFeedbackPath` throws for `unknown` ("AX feedback needs a resolved repository name"); `resolveAxTarget` (`src/tools/ax-feedback.ts` L104) rejects it too.
- [verified by Planner 2026-12-18, audit Minor 2] `mcp-server/src/storage/ledger-store.ts` L120–L121: a project's storage directory is `{ledgerRoot}/{deriveRepoName(plan_path)}/{slug}`, so a project whose `plan_path` has no anchor is stored under the `unknown` namespace. `LedgerStore.listAllProjectDirs` (L912ff) also returns old flat-layout projects (`.meta.json` at depth 1, `{ledgerRoot}/{slug}`), and `listAllProjects` returns their metadata without the directory.
- [verified by Planner 2026-12-18, audit Minor 2] `mcp-server/src/utils/ledger-root.ts` L195ff `resolveProjectDir("{repo}/{slug}", root)` joins `{root}/{repo}/{slug}` without a flat-layout fallback, and `mcp-server/gui/api.ts` `resolveProjectStore` / `mcp-server/gui/server.ts` `resolveRepoName` (L379–L412) both require `{store}/{repo}/{slug}/.meta.json`. A flat-layout project therefore cannot be opened through `#/projects/{repo}/{slug}`.
- [added by: Plan Auditor, unverified] `mcp-server/src/storage/store-router.ts` L14: `StoreNotRegisteredError` is defined here.

### Established Patterns
- Stateless storage helpers are plain-function modules — `mcp-server/src/storage/repository-registry.ts` (insight f389f9ce).
- Pure helpers live beside storage: `groupDuplicates` in `ax-feedback-store.ts`.
- `_internal` export for unit tests — `mcp-server/src/tools/ax-feedback.ts`.

### Structural Observations
- `mcp-server/src/tools/ax-feedback.ts`: `listAxFeedback` holds filter, recurrence, aggregate and paging logic inline in one ~130-line handler; the GUI cannot reuse it without importing the tool layer, which no GUI module does. The MS03 and MS04 syntheses deferred the extraction until a second consumer appeared (MS04 Deferred Item 1).
- `mcp-server/src/tools/ax-feedback.ts`: `resolveAxTarget`/`resolveAxProject` are storage-routing concerns living in the tool module.
- `mcp-server/src/tools/ax-feedback.ts`: the status-update rules (resolution/resolved_by/duplicate_of) live in the tool handler; a second writer would duplicate them.
- `AX_FILTER_MAX` is a tool-local constant while every other AX bound lives in `src/schema/ax-feedback.ts`.

### Constraints
- The tool response shape of `ledger_list_ax_feedback` is a cross-system sync point (`docs/agents/project-manifest/cross-system-dependencies.md`, "AX list response" row): personas read it. It must not change.
- Help content and tool descriptions are pinned by `tests/tools/help-content-coverage.test.ts`; tool contracts are unchanged, so no help change.

## Area: GUI backend

### Verified References
- `mcp-server/gui/server.ts`: `Route { method, path, handler(body, groups, query), statusCode?, noBody?, guards? }`, `RouteGuard`; sub-builders `buildRepoRoutes`, `buildKnowledgeRoutes`, `buildTaskRoutes` (mutations guarded by `requireLoopbackRequest` + `requireJsonContentType`, `GET` unguarded), `buildErrorCodeRoutes` (all guarded), composed by `buildRoutes()` with the Section A/B/C ordering invariant. `resolveRepoName(ledgerRoot, repo, slug)` (L400) reads `.meta.json` across stores. A private `assertSafeSlug` with `SAFE_SLUG_REGEX` throws `NOT_FOUND`.
- `mcp-server/gui/route-guards.ts`: `requireLoopbackRequest`, `requireJsonContentType`.
- `mcp-server/gui/api-tasks.ts`: reference thin layer over a storage module: `.strict()` body schemas, `parseBody`, UUID id guard, collection errors translated to `ApiError` (`VALIDATION_ERROR` 400, `NOT_FOUND` 404, `CONFLICT` 409 for an unreadable file with a fixed path-free message).
- `mcp-server/gui/api-knowledge.ts`: thin layer over `KnowledgeStoreManager`; multi-store iteration via `isStoreContextInitialized()`/`getStoreRouter().getAllStores()`.
- `mcp-server/gui/api-repos.ts`: `RepoListItem { id, label, folder_names, …, declared, store_id? }`; merged registry via `getMultiStoreManager().getMergedRegistry()`, legacy via `loadRegistry`.
- `mcp-server/gui/api.ts`: `handleListProjects` lists all projects (`getMultiStoreManager().listAllProjects()` or `LedgerStore.listAllProjects(ledgerRoot)`); multi-store metas carry `store_path`; project roots come from `inferProjectRootFromPlanPath(meta.plan_path)`.
- `mcp-server/src/schema/project-meta.ts`: `ProjectMetaSchema` has `slug`, `plan_path` (original absolute path), `repository_name?`.
- `mcp-server/src/gui/errors.ts`: `ApiError`, `describeZodIssues`, `validationError`.

### Established Patterns
- One handler module per API domain, imported by `server.ts` — GUI constraints §21.
- Path segment guards first, `NOT_FOUND` on rejection — GUI constraints §22.
- Mutation guards on user data — GUI constraints §7 ("Task routes").
- Error responses never carry internal paths — GUI constraints §7 "Information Hiding"; the documented exception is `GET /api/error-codes/providers`, justified by `requireLoopbackRequest`.
- Handler files never write to stdout — GUI constraints §8.

### Structural Observations
- No AX domain exists in the GUI. New code only, except the route table in `server.ts` (one new sub-builder, the established extension point).

### Constraints
- The AX repository key is the lowercase repository folder name (`deriveRepoName`); ledger projects are namespaced under the same key, so the project URL's `repo` segment equals the AX repository name.
- STABLE, DEV and MERGING clones share one AX store per repository name but each clone has its own sink file, so a sink hint must name the clone root.
- The GUI binds every interface without authentication (GUI constraints §24).

## Area: GUI frontend

### Verified References
- `mcp-server/gui/public/index.html`: nav links (Projects, Knowledge, Tasks, Orchestrator, Strategy, Configuration); script order with `?v=N` cache busting; Tasks is loaded as `views/tasks-model.js`, `views/tasks-render.js`, `views/tasks.js`.
- `mcp-server/gui/public/router.js`: `dispatch()` strips the hash query string before matching, named singleton routes (`/knowledge`, `/tasks`, …), `updateNavActive(path)` compares the link path to the query-free path.
- `mcp-server/gui/public/views/project-list.js`: reads `?repo=` from the hash directly (L18).
- `mcp-server/gui/public/utils.js`: `breadcrumb()` builder (`repo()` links to `#/?repo=`), `escapeHtml`, `showLoading`, `showError`, `ProjectNameCache`.
- `mcp-server/gui/public/components.js`: `UI.badge`, `UI.banner`, `UI.emptyState`, `UI.filterBar`.
- `mcp-server/gui/public/modal.js`: `openModal(html, triggerEl)`, `closeModal(overlay)`, `wireModalEvents(overlay, opts)`.
- `mcp-server/gui/public/api-client.js`: `API` namespace with `@throws` JSDoc per method; `getTasks()`, `createTask(body)`, `listRepos(includeUndeclared)`, `getProject(repo, slug)`.
- `mcp-server/gui/public/safe-markdown.js`: `SafeMarkdown.render` / `renderInline`.
- `mcp-server/gui/public/styles.css`: badge variants `.badge-error`, `.badge-warning`, `.badge-neutral`, `.badge-info`, `.badge-success` with theme tokens.
- `mcp-server/gui/public/views/project-detail.js`: `renderProjectDetail(app, repo, slug)` (L523), synthesis link row, project comments section, `ProjectNameCache.set`.

### Established Patterns
- Model / render / controller split for a complex view — `views/tasks-model.js`, `views/tasks-render.js`, `views/tasks.js`.
- ES5 IIFE namespaces, string HTML with `escapeHtml`, listeners after `innerHTML` — GUI constraints §2, §3, §13.
- Hash routes in `router.js` plus the view file — GUI constraints §4; view naming `render{PascalCase}(app)` — §5.
- CSS classes derived from API values only for Zod-enum-validated fields — GUI constraints §18; stored AX `severity`/`status`/`category` are permissive strings.
- User-authored Markdown through `SafeMarkdown` — GUI constraints §26.
- Version busting on every changed frontend file — GUI constraints §14.

### Structural Observations
- `mcp-server/gui/public/views/project-detail.js`: the header area already links Plan and Synthesis; a further link is a one-line addition, no reshaping needed.
- `mcp-server/gui/public/index.html` nav is a hand-maintained list of links; adding one link is the existing pattern and the list is short.

### Constraints
- No build step, ES5 only, no new dependencies (GUI tech-stack).
- Frontend is not type-checked; jsdom view tests load scripts through `node:vm` (`mcp-server/tests/gui/README.md`).

## Area: Shared `.meta.json` test helper

### Verified References
- `mcp-server/tests/tools/ax-feedback.test.ts` (L131–L140): inline `.meta.json` write.
- `mcp-server/tests/utils/project-resolver.test.ts` (L170): `writeMetaForResolver(storePath, repoName, slug, planPath, status)`.
- `mcp-server/tests/tools/project-lifecycle-multi-store.test.ts` (L38): `writeMeta(...)`.
- `mcp-server/tests/helpers/`: `create-temp-store.ts`, `fixtures.ts`, `test-utils.ts`.

### Established Patterns
- Shared test fixtures under `mcp-server/tests/helpers/` and `mcp-server/tests/gui/helpers/`.
- Fixture `plan_path` values need a `YYYY-MM-DD-name` basename (insight ab304b5b).

### Structural Observations
- Three copies of the same writer (MS04 Deferred Item 8); the new GUI AX tests need a fourth.

## Area: AX guide persona-table drift check

### Verified References
- `docs/references/ax-feedback-guide.md`: "Which Personas Carry AX" table with two rows (Ledger pipeline: 7 names; Standalone: 10 names), comma-separated in the Personas column. Version 1.0, Last Updated 2026-12-17.
- `scripts/lib/ax-validation.js`: exported `discoverAxIncluders(suites, options)` returning `{ yamlFile, metaPath, contentPath, yamlText, contentText }[]`; `parseYamlScalars` used internally for `ax_ledger`.
- `scripts/tests/ax-adoption.test.js` (L142–L160): includer-count drift guard against `api-surface.md`, derived from `discoverAxIncluders()` over the `ledger`, `standalone`, `ledger-support` suites.

### Established Patterns
- Count-based, name-independent drift guards derived from the build's own data (MS04 strategic recommendation).

### Structural Observations
- The guide's table is hand-maintained with no check (flagged four times in MS04).

## Area: Documentation

### Verified References
- `mcp-server/gui/docs/agents/project-manifest/` — `file-tree.md`, `api-surface.md`, `data-flows.md`, `constraints.md`, `ui-components.md`.
- `mcp-server/AGENTS.md` → Manifest Maintenance Rules: anything under `gui/` updates the GUI manifest; a new file updates `file-tree.md`; a new service updates `api-surface.md`; a test convention goes to `constraints-testing.md`.
- `mcp-server/docs/agents/project-manifest/file-tree.md` (L139, L162, L314) and `api-surface.md` (L577–L660) describe the AX modules.
- `docs/agents/project-manifest/cross-system-dependencies.md` rows "AX feedback tools", "AX mutation ownership", "AX list response"; Validation Scripts table.
- `docs/agents/project-manifest/development-commands.md` → Verification by Change Type (GUI: the `mcp-server/` test suite plus a DEV GUI run on port 3460).
- `mcp-server/changelog.md`: `v2.15.0 - WIP; UNRELEASED` holds the AX tool entries.
- `mcp-server/README.md` L81 (GUI capabilities sentence); `docs/references/multi-store-guide.md` L196 (AX store sentence); `docs/references/ax-feedback-guide.md`.

## Area: User workflows, accessibility and layout (revision 2026-12-18)

Added for the workflow review of 2026-12-18 (first-time import, history, `resolved_by`, partial results, error states, accessibility, responsive layout).

### Verified References
- `mcp-server/src/schema/repository-registry.ts` (L39–L47): `RepositoryEntrySchema` is `{ id, label, folder_names, vision, created_at, last_modified }`. The registry stores no clone path, so a clone is only known to the server through a project's `plan_path`.
- `mcp-server/src/storage/ax-sink-file.ts` (L90–L116): `probeAxSink(repoRoot)` only `lstat`s, returns `{ root, pending, set_aside }`, and throws when `repoRoot` is not an absolute existing directory.
- `mcp-server/src/tools/ax-feedback.ts` (L360–L385): `ledger_list_ax_feedback` probes the sink at its `cwd_path` and returns `sink` (or `sink_error`), so an agent session in any clone can report that clone's sink without a ledger project.
- `mcp-server/gui/api.ts`: `handleListProjects` enumerates every project across stores; the same source serves a repository-wide project scan.
- `mcp-server/gui/public/api-client.js`: `getProjects(params)` (L125), `getTasks()` (L994, returns `{ tasks, stores, settings, store_errors }`), `createTask(body)` (L1005).
- `mcp-server/gui/public/modal.js` (L1–L90): `openModal(html, triggerEl)` stores the trigger and `closeModal` restores focus to it; `wireModalEvents` closes on Escape and traps Tab within the modal's focusable elements.
- `mcp-server/gui/public/components.js` (L64–L67): `UI.banner(type, message)` returns `<p class="{type}-banner">` with no ARIA role.
- `mcp-server/gui/public/views/tasks-render.js` (L167): a list status line with `role="status" aria-live="polite"`. `views/tasks.js` (L230): store errors rendered with `role="alert"`. `setup-notices.js` (L72): `aria-live="polite"` container.
- `mcp-server/gui/public/styles.css`: breakpoints `@media (max-width: 900px)` (L1533, L4384) and `@media (max-width: 640px)` (L4710); a universal `@media (prefers-reduced-motion: reduce)` block at L4420 whose comment says "Tasks animations and transitions" although its selector is `*, *::before, *::after`.
- `mcp-server/tests/gui/styles-tokens.test.ts`: the established pattern for asserting CSS rules by reading `styles.css` as text (focus-visible rule, narrow-breakpoint nav).
- `mcp-server/src/utils/path-validator.ts` (L27): `planFolderPattern = /^\d{4}-\d{2}-\d{2}-.+$/`, the plan-folder date-prefix shape.
- `mcp-server/package.json`: no Playwright or Puppeteer dependency; GUI tests are jsdom only, so no automated rendered-layout check exists.

### Established Patterns
- Status lines use `role="status"` with `aria-live="polite"`, failures use `role="alert"` — `views/tasks-render.js`, `views/tasks.js`.
- Dialog focus trap and focus return are provided by `modal.js`; a view passes its trigger element to `openModal`.
- CSS structure is asserted by text-matching `styles.css` — `tests/gui/styles-tokens.test.ts`.

### Structural Observations
- `mcp-server/gui/public/components.js` `UI.banner`: no way to give a banner a live-region role, so every view that needs one writes its own markup.
- `mcp-server/gui/public/styles.css` L4420: the reduced-motion comment names Tasks only, while the rule is global; a new view relying on it reads as unintended.

### Constraints
- A clone with no ledger project cannot be found by the server; only an agent session in that clone (or the user) sees its sink.
- Rendered layout (viewport width, zoom, contrast) cannot be verified by the jsdom suite.

## Area: Review findings integration (revision 2026-12-18, second pass)

Added while integrating `design-review.md`, `gui-review.md` and `interface-review.md`.

### Verified References
- `mcp-server/src/tools/ax-feedback.ts` (L250–L260, L332–L333): the tool applies its own list defaults inline — `status ?? 'all'`, `view ?? 'reports'`, `scope ?? 'repository'`, `offset ?? 0` — and pages without an end when `limit` is absent. The schema fields (L207–L223) are all `.optional()`.
- `mcp-server/src/storage/ax-feedback-store.ts` (L249–L300): `updateAxEntryStatus` semantics per transition. Any closing status (`resolved`, `dismissed`) sets `resolved_at` to now on every matched entry, including one already closed, and replaces `resolution` and `resolved_by` (each cleared when absent from the update). `resolved` also clears `duplicate_of`. `open` clears `resolution`, `resolved_at`, `resolved_by`, `duplicate_of`, so reopening an open entry is a no-op apart from being reported as updated. The store itself throws plain `Error`s for the `duplicate_of` rules. Exports also include `appendAxReport` (L194) and `importAxReports` (L388).
- `mcp-server/gui/public/api-client.js` (L7–L22): `request()` throws `{ code, message }` on an HTTP error; callers branch on `code`, never on an HTTP status. `createTask(body)` (L1005) accepts `reference?: string|null`; the task schema documents `reference` as a ticket reference (`mcp-server/src/schema/task.ts` L107–L115, max 64 chars, normalised by `ticket-reference.ts`), and `TaskView` derives a `ticket_url` from it.
- `mcp-server/gui/route-guards.ts` (L93–L127): `requireLoopbackRequest` throws `ApiError('FORBIDDEN', …)` (HTTP 403); `requireJsonContentType` throws `ApiError('UNSUPPORTED_MEDIA_TYPE', …)` (L144).
- `mcp-server/gui/public/components.js` (L161–L211): `UI.filterBar(containerId, filters)` supports only `select` and `text` controls; its `bind(fn)` reads `.value` of each control by id on `change`/`input`. `UI.emptyState(message)` (L76–L78) returns `<p class="text-muted mt-16">{escaped message}</p>` with no action slot.
- `mcp-server/gui/public/styles.css` (L4462–L4465): the only visually-hidden rule is `.tasks-view .visually-hidden`, scoped to the Tasks view; no global `.visually-hidden` or `.sr-only` utility exists.
- `mcp-server/gui/server.ts` (L1–L11, L1576–L1590): the GUI accepts `--port <n>` and `--ledger-dir <path>` (`resolveLedgerRoot`, `mcp-server/src/utils/ledger-root.ts` L32–L45), and loads multi-store configuration from `join(homedir(), '.ai-insights', 'stores.json')` (`resolveStoresConfigPath`, `mcp-server/src/storage/store-registry.ts` L39–L41). With `HOME` (POSIX) or `USERPROFILE` (Windows) pointed at an empty directory, no `stores.json` is found and the GUI runs single-store on the `--ledger-dir` root alone.
- `scripts/run-gui.js` (L30–L58): forwards the arguments after `--` to `npx tsx gui/server.ts` inside `mcp-server/`, and opens the default browser once the server is ready.
- `docs/agents/project-manifest/root-tooling.md` (L19–L20): the `ai-insights-browser` command (Playwright CLI shim, `tools/browser/`, session-scoped, output under the system temp directory), installed by `ai-insights setup --components browser`. `personas/shared/partials/browser-tool.md` documents `open`, `resize`, `screenshot --filename`, `click`, `eval`, `close`. The ledger Developer persona carries the `browser` feature (`personas/ledger/src/meta/3-developer.yaml`).

### Established Patterns
- Client error branching on `code` from `{ code, message }` — `mcp-server/gui/public/api-client.js` `@throws` JSDoc.
- Screen-reader-only text through a visually-hidden class — `.tasks-view .visually-hidden` in `styles.css`.

### Structural Observations
- `mcp-server/gui/public/styles.css` L4462: the visually-hidden utility is scoped to `.tasks-view`, so a second view that needs screen-reader-only text must duplicate it.

## Strategic Context

- Vision: low-friction daily use (short term), better end-user documentation (mid term), "Personas First" with tools in support of personas (long term). A GUI for AX serves the feedback loop that improves personas and lowers the friction of curating it.
- Relevant insights: f389f9ce (plain-function storage modules), ab304b5b (fixture plan paths), 8f882784 (display casing vs storage key for repository names), 0469a30b (AX schema changes touch the key-list test; not triggered, no schema field change), e4977f5a (guide persona table has no build check; overtaken by this plan), 8ed43d06 (hand-maintained `vi.mock` export lists; relevant only if `store-registry.ts` changes, which this plan does not do).
